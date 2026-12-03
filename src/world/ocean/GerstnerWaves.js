// Analytic Gerstner wave set: the WebGL2 fallback surface, and an exact CPU
// mirror for buoyancy queries when the FFT ocean is unavailable.
//
// The same wave table drives the TSL vertex/fragment code and the JS sampler,
// so ships float on exactly the surface that is drawn.

import { Vector4 } from 'three/webgpu';
import { cos, float, sin, uniform, vec2, vec3 } from 'three/tsl';

const G = 9.81;
export const WAVE_COUNT = 8;
const LENGTH_RATIOS = [ 1, 0.71, 0.53, 0.39, 0.27, 0.19, 0.13, 0.085 ];
const ANGLES = [ 0, 0.42, - 0.36, 0.78, - 0.7, 1.1, - 1.2, 0.25 ]; // radians off the wind
const PHASES = [ 0, 1.7, 4.1, 2.6, 5.3, 0.9, 3.4, 6.0 ];

/** Build the wave table from wind speed (m/s), direction (deg) and choppiness. */
export function buildWaves( { windSpeed = 8.5, windDirection = 30, choppiness = 1, waveScale = 1 } = {} ) {

	const U = Math.max( windSpeed, 0.5 );
	const omegaP = ( 0.877 * G ) / U; // Pierson–Moskowitz peak frequency
	const kP = ( omegaP * omegaP ) / G;
	const lambdaP = Math.min( ( 2 * Math.PI ) / kP, 220 );
	const hs = Math.min( ( 0.21 * U * U ) / G, 9 ) * waveScale; // significant wave height
	const base = ( windDirection * Math.PI ) / 180;
	let energy = 0;
	for ( let i = 0; i < WAVE_COUNT; i ++ ) energy += LENGTH_RATIOS[ i ] ** 1.5;
	const waves = [];
	for ( let i = 0; i < WAVE_COUNT; i ++ ) {

		const lambda = lambdaP * LENGTH_RATIOS[ i ];
		const k = ( 2 * Math.PI ) / lambda;
		const share = LENGTH_RATIOS[ i ] ** 1.5 / energy;
		const amp = Math.min( ( hs / 2 ) * Math.sqrt( share ) * 1.15, 0.14 / k ); // cap steepness
		const a = base + ANGLES[ i ];
		const q = Math.min( choppiness * 0.9, 1 / ( k * amp * WAVE_COUNT + 1e-6 ) ); // never loop over
		waves.push( { dx: Math.cos( a ), dz: Math.sin( a ), k, omega: Math.sqrt( G * k ), amp, q, phase: PHASES[ i ] } );

	}

	return waves;

}

/** CPU sampler matching the shader exactly. */
export class GerstnerSampler {

	constructor( params ) {

		this.waves = buildWaves( params );

	}

	setParams( p ) {

		this.waves = buildWaves( p );

	}

	/** Displacement of the particle resting at (x0, z0) at time t → [dx, dy, dz]. */
	displacement( x0, z0, t, out = [ 0, 0, 0 ] ) {

		let dx = 0, dy = 0, dz = 0;
		for ( const w of this.waves ) {

			const th = w.k * ( w.dx * x0 + w.dz * z0 ) - w.omega * t + w.phase;
			const c = Math.cos( th ), s = Math.sin( th );
			dx += w.q * w.amp * w.dx * c;
			dz += w.q * w.amp * w.dz * c;
			dy += w.amp * s;

		}

		out[ 0 ] = dx;
		out[ 1 ] = dy;
		out[ 2 ] = dz;
		return out;

	}

}

/**
 * TSL side. Wave i lives in two vec4 uniforms:
 *   a = (dir.x, dir.z, k, amp)   b = (omega, q, phase, 0)
 */
export class GerstnerNodes {

	constructor() {

		this.time = uniform( 0 );
		this.a = [];
		this.b = [];
		for ( let i = 0; i < WAVE_COUNT; i ++ ) {

			this.a.push( uniform( new Vector4( 1, 0, 0.1, 0 ) ) );
			this.b.push( uniform( new Vector4() ) );

		}

	}

	setWaves( waves ) {

		waves.forEach( ( w, i ) => {

			this.a[ i ].value.set( w.dx, w.dz, w.k, w.amp );
			this.b[ i ].value.set( w.omega, w.q, w.phase, 0 );

		} );

	}

	/** Displacement (vec3) of the rest position xz (vec2 node). */
	displacement( xz ) {

		let d = vec3( 0, 0, 0 );
		for ( let i = 0; i < WAVE_COUNT; i ++ ) {

			const a = this.a[ i ], b = this.b[ i ];
			const th = a.z.mul( a.x.mul( xz.x ).add( a.y.mul( xz.y ) ) ).sub( b.x.mul( this.time ) ).add( b.z );
			const c = cos( th );
			d = d.add( vec3( b.y.mul( a.w ).mul( a.x ).mul( c ), a.w.mul( sin( th ) ), b.y.mul( a.w ).mul( a.y ).mul( c ) ) );

		}

		return d;

	}

	/**
	 * Slopes and horizontal-stretch terms at rest position xz, in the same layout as
	 * the FFT derivative texture: (dh/dx, dh/dz, dDx/dx, dDz/dz), plus a crest term for foam.
	 */
	derivatives( xz ) {

		let s = vec2( 0, 0 );
		let j = vec2( 0, 0 );
		let crest = float( 0 );
		for ( let i = 0; i < WAVE_COUNT; i ++ ) {

			const a = this.a[ i ], b = this.b[ i ];
			const th = a.z.mul( a.x.mul( xz.x ).add( a.y.mul( xz.y ) ) ).sub( b.x.mul( this.time ) ).add( b.z );
			const c = cos( th ), sn = sin( th );
			const ka = a.z.mul( a.w );
			s = s.add( vec2( a.x, a.y ).mul( ka.mul( c ) ) );
			j = j.add( vec2( a.x.mul( a.x ), a.y.mul( a.y ) ).mul( b.y.mul( ka ).mul( sn ).negate() ) );
			crest = crest.add( b.y.mul( ka ).mul( sn ) );

		}

		return { slope: s, stretch: j, crest };

	}

}
