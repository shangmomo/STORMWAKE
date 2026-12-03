// Ocean system: owns the wave provider, the surface mesh, the CPU water query
// and the underwater post stage. Sea state changes (from the weather system)
// blend smoothly over a few seconds instead of popping.

import * as THREE from 'three/webgpu';
import { exp, float, mix, uniform, vec3, vec4 } from 'three/tsl';
import { createOceanMaterial } from './OceanMaterial.js';
import { createPolarGrid } from './PolarGrid.js';
import { FFTProvider, GerstnerProvider } from './WaveProviders.js';
import { WaterQuery } from './WaterQuery.js';
import { SEA_STATES, defaultOceanParams, WATER_OPTICS } from './OceanParams.js';
import { atmosphere } from '../sky/Atmosphere.js';

const BLEND_KEYS = [ 'windSpeed', 'fetch', 'waveScale', 'spread', 'choppiness', 'foamAmount', 'foamDecay', 'windDirection' ];
const READBACK_INTERVAL = 0.1;

export class Ocean {

	constructor() {

		this.params = defaultOceanParams();
		this.target = { ...this.params };
		this.blendRate = 0.25; // fraction per second toward the target sea state
		this.gridOrigin = uniform( new THREE.Vector2() );
		this.underwater = uniform( 0 );
		this._readTimer = 0;
		this._lastApplied = {};

	}

	init( game ) {

		const { render, scene } = game;
		this.game = game;
		const sky = game.systems.get( 'sky' );
		const webgpu = render.backend === 'webgpu' && ! game.qs.has( 'gerstner' );
		this.provider = webgpu ? new FFTProvider( render.renderer, this.params ) : new GerstnerProvider( this.params );
		this.query = new WaterQuery( this );
		game.water = this.query;

		const q = render.quality;
		this.radius = Math.min( 9000, q.drawDistance * 3 );
		const { geometry, spacing } = createPolarGrid( this.radius, q.oceanResolution >= 256 ? 384 : 256 );
		this.material = createOceanMaterial( {
			provider: this.provider,
			envTexture: sky.envTexture,
			gridOrigin: this.gridOrigin,
			gridSpacing: spacing,
			gridRadius: this.radius,
			refraction: true,
		} );
		this.mesh = new THREE.Mesh( geometry, this.material );
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 1;
		this.mesh.receiveShadow = false;
		scene.add( this.mesh );

		this._installUnderwaterStage( render );
		game.bus.on( 'weather:sea', ( name, seconds ) => this.setSeaState( name, seconds ) );

	}

	/** Blend toward a named sea state (calm / breeze / rough / storm) or explicit params. */
	setSeaState( stateOrParams, seconds = 8 ) {

		const p = typeof stateOrParams === 'string' ? SEA_STATES[ stateOrParams ] : stateOrParams;
		if ( ! p ) return;
		Object.assign( this.target, p );
		this.blendRate = 1 / Math.max( 0.1, seconds );

	}

	setWindDirection( deg ) {

		this.target.windDirection = deg;

	}

	_installUnderwaterStage( render ) {

		const amount = this.underwater;
		const absorb = vec3( ...WATER_OPTICS.absorption );
		const deep = vec3( ...WATER_OPTICS.deep );
		render.post.addStage( 'underwater', ( color, { scenePass } ) => {

			// view-space distance through the water, Beer–Lambert toward the deep-water colour
			const dist = scenePass.getViewZNode().negate().min( 400 );
			const trans = exp( absorb.mul( dist ).mul( 0.6 ).negate() );
			const light = atmosphere.sunIntensity.mul( 0.9 ).add( 0.15 );
			const fogCol = deep.mul( light ).add( vec3( 0.0, 0.03, 0.04 ).mul( atmosphere.sunIntensity ) );
			const under = color.rgb.mul( trans ).add( fogCol.mul( float( 1 ).sub( trans ) ) );
			return mix( color, vec4( under, color.a ), amount );

		} );

	}

	update( dt, game ) {

		// smooth sea-state blending
		const k = 1 - Math.exp( - this.blendRate * 4 * dt );
		let changed = false;
		for ( const key of BLEND_KEYS ) {

			const a = this.params[ key ], b = this.target[ key ];
			if ( b === undefined || Math.abs( a - b ) < 1e-4 ) continue;
			this.params[ key ] = a + ( b - a ) * k;
			changed = true;

		}

		// spectrum re-bakes are cheap but not free: push changes at most ~4×/s
		this._applyTimer = ( this._applyTimer || 0 ) + dt;
		if ( changed && this._applyTimer > 0.25 ) {

			this._applyTimer = 0;
			this.provider.setParams( this.params );

		}

		const t = game.time;
		this.provider.update( t, dt );
		this._readTimer += dt;
		if ( this._readTimer > READBACK_INTERVAL ) {

			this._readTimer = 0;
			this.provider.requestReadback( t );

		}

		// keep the LOD grid centred under the camera; snapping avoids vertex swimming
		const cam = game.camera.position;
		this.gridOrigin.value.set( Math.round( cam.x * 4 ) / 4, Math.round( cam.z * 4 ) / 4 );

		const depth = this.query.depthAt( cam.x, cam.y, cam.z );
		this.underwater.value = depth > 0.05 ? 1 : 0;
		game.cameraUnderwater = depth > 0.05;

	}

}
