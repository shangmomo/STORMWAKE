// Weather: drives sky overcast and clouds, fog, wind, sea state, rain and
// lightning from a small set of presets with smooth transitions.
//
//   game.weather.set( 'storm', 30 )   // blend to a storm over 30 s (quests, storm beacons)
//   game.weather.wind                 // { dir (deg), speed (m/s), vector } for sails and rain
//
// Weather wanders on its own (weighted Markov chain) unless a quest pins it.

import * as THREE from 'three/webgpu';
import { Rain } from './Rain.js';
import { atmosphere } from '../sky/Atmosphere.js';

export const WEATHER_PRESETS = {
	clear: { overcast: 0.04, clouds: 0.22, sea: 'calm', wind: 5, rain: 0, lightning: 0 },
	fair: { overcast: 0.14, clouds: 0.42, sea: 'breeze', wind: 8.5, rain: 0, lightning: 0 },
	cloudy: { overcast: 0.45, clouds: 0.75, sea: 'rough', wind: 12, rain: 0, lightning: 0 },
	rain: { overcast: 0.72, clouds: 0.92, sea: 'rough', wind: 14, rain: 0.75, lightning: 0.15 },
	storm: { overcast: 0.93, clouds: 1, sea: 'storm', wind: 21, rain: 1, lightning: 1 },
};

const NEXT = {
	clear: [ [ 'clear', 3 ], [ 'fair', 5 ], [ 'cloudy', 1 ] ],
	fair: [ [ 'clear', 3 ], [ 'fair', 3 ], [ 'cloudy', 2 ] ],
	cloudy: [ [ 'fair', 3 ], [ 'cloudy', 1 ], [ 'rain', 2 ] ],
	rain: [ [ 'cloudy', 3 ], [ 'rain', 1 ], [ 'storm', 1 ] ],
	storm: [ [ 'rain', 3 ], [ 'storm', 1 ] ],
};

const lerp = ( a, b, t ) => a + ( b - a ) * t;

export class Weather {

	constructor() {

		this.state = 'fair';
		this.current = { ...WEATHER_PRESETS.fair };
		this.from = { ...this.current };
		this.to = { ...this.current };
		this.blend = 1;
		this.blendTime = 1;
		this.hold = 240; // seconds until the next natural change
		this.pinned = false;
		this.wind = { dir: 30, speed: 8.5, vector: new THREE.Vector2( 1, 0 ) };
		this._windDrift = 0;
		this._flashT = 3;
		this._pulses = [];
		this.flash = 0;

	}

	init( game ) {

		this.game = game;
		this.sky = game.systems.get( 'sky' );
		this.ocean = game.systems.get( 'ocean' );
		this.rain = new Rain( game );
		game.weather = this;
		const forced = game.qs.get( 'weather' );
		const saved = game.save.get( 'world.weather' );
		const start = WEATHER_PRESETS[ forced ] ? forced : ( saved?.state && WEATHER_PRESETS[ saved.state ] ? saved.state : 'fair' );
		if ( saved?.windDir !== undefined ) this.wind.dir = saved.windDir;
		this.set( start, 0.01 );
		if ( forced ) this.pinned = true;

	}

	/** Blend to a preset over `seconds`. `pin` stops natural wandering (quests). */
	set( name, seconds = 25, { pin = false } = {} ) {

		const p = WEATHER_PRESETS[ name ];
		if ( ! p ) return;
		this.state = name;
		this.from = { ...this.current };
		this.to = { ...p };
		this.blend = 0;
		this.blendTime = Math.max( 0.01, seconds );
		if ( pin ) this.pinned = true;
		this.hold = 180 + Math.random() * 300;
		this.ocean?.setSeaState( p.sea, seconds );
		this.game.bus.emit( 'weather:change', name );
		this.game.save.set( 'world.weather', { state: name, windDir: Math.round( this.wind.dir ) } );

	}

	release() {

		this.pinned = false;

	}

	_pickNext() {

		const options = NEXT[ this.state ];
		let total = 0;
		for ( const [ , w ] of options ) total += w;
		let r = Math.random() * total;
		for ( const [ name, w ] of options ) if ( ( r -= w ) <= 0 ) return name;
		return this.state;

	}

	update( dt, game ) {

		// natural wandering
		if ( ! this.pinned && game.state.is( 'playing' ) ) {

			this.hold -= dt;
			if ( this.hold <= 0 ) {

				const next = this._pickNext();
				if ( next !== this.state ) this.set( next, 40 );
				else this.hold = 120 + Math.random() * 200;

			}

		}

		// blend presets
		if ( this.blend < 1 ) {

			this.blend = Math.min( 1, this.blend + dt / this.blendTime );
			const t = this.blend * this.blend * ( 3 - 2 * this.blend );
			for ( const k of [ 'overcast', 'clouds', 'wind', 'rain', 'lightning' ] ) this.current[ k ] = lerp( this.from[ k ], this.to[ k ], t );

		}

		const c = this.current;
		this.sky.setOvercast( c.overcast );
		this.sky.sky.cloudCoverage.value = c.clouds;

		// wind: slow drift of direction, gusts scale with storminess
		this._windDrift += dt;
		const gust = 1 + Math.sin( this._windDrift * 0.7 ) * 0.08 * ( 1 + c.overcast ) + Math.sin( this._windDrift * 2.3 ) * 0.04;
		this.wind.dir = ( this.wind.dir + Math.sin( this._windDrift * 0.013 ) * dt * 0.4 + 360 ) % 360;
		this.wind.speed = c.wind * gust;
		const a = THREE.MathUtils.degToRad( this.wind.dir );
		this.wind.vector.set( Math.cos( a ), Math.sin( a ) );
		this.ocean?.setWindDirection( this.wind.dir );

		this.rain.update( dt, game, c.rain, this.wind );
		this._lightning( dt, game, c.lightning );

	}

	_lightning( dt, game, chance ) {

		this._flashT -= dt;
		if ( chance > 0.05 && this._flashT <= 0 ) {

			this._flashT = ( 4 + Math.random() * 10 ) / chance;
			const n = 1 + Math.floor( Math.random() * 3 );
			for ( let i = 0; i < n; i ++ ) this._pulses.push( { at: i * ( 0.07 + Math.random() * 0.12 ), len: 0.05 + Math.random() * 0.08, power: 0.6 + Math.random() * 0.8 } );
			game.bus.emit( 'weather:lightning', { distance: 400 + Math.random() * 3000 } );

		}

		let f = 0;
		for ( const p of this._pulses ) {

			p.at -= dt;
			if ( p.at <= 0 ) {

				f = Math.max( f, p.power * Math.max( 0, 1 + p.at / p.len ) );

			}

		}

		this._pulses = this._pulses.filter( ( p ) => p.at > - p.len );
		this.flash = f;
		atmosphere.flash.value = f;

	}

}
