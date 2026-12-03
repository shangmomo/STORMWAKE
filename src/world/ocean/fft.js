// Radix-2 Stockham inverse FFT as a TSL compute kernel.
// Adapted from iodiot/webgpu-ocean (MIT, https://github.com/iodiot/webgpu-ocean).

import { Fn, cos, float, localId, sin, vec2, vec4, workgroupArray, workgroupBarrier, workgroupId } from 'three/tsl';
import { FFT_LOG2, FFT_SIZE } from './OceanParams.js';

const N = FFT_SIZE;
const HALF = N / 2;

/** Complex multiply of two vec2 nodes (re, im). */
export const cmul = ( a, b ) => vec2( a.x.mul( b.x ).sub( a.y.mul( b.y ) ), a.x.mul( b.y ).add( a.y.mul( b.x ) ) );

/**
 * In-place inverse 1-D FFT of every row (or column) of a stack of N×N complex grids.
 * `data` holds `groups` grids of N×N vec4s; each vec4 is two complex numbers (xy, zw)
 * transformed together. One workgroup owns one line: load into workgroup memory, run
 * log2(N) Stockham stages (natural-order output, no bit reversal), write back.
 * Dispatch: [N lines, groups, 1] workgroups of N/2 threads.
 */
export function createFFTPass( data, groups, vertical ) {

	const shared = workgroupArray( 'vec4', 2 * N );

	const pass = Fn( () => {

		const t = localId.x;
		const line = workgroupId.x;
		const base = workgroupId.y.mul( N * N );
		const addr = ( i ) => ( vertical ? base.add( i.mul( N ) ).add( line ) : base.add( line.mul( N ) ).add( i ) );
		const at = ( i ) => shared.element( i );

		at( t ).assign( data.element( addr( t ) ) );
		at( t.add( HALF ) ).assign( data.element( addr( t.add( HALF ) ) ) );
		workgroupBarrier();

		let src = 0;
		for ( let s = 0; s < FFT_LOG2; s ++ ) {

			const p = 1 << s;
			const dst = N - src;
			const k = t.bitAnd( p - 1 );
			const u0 = at( t.add( src ) ).toVar();
			const u1 = at( t.add( src + HALF ) ).toVar();
			const angle = float( k ).mul( Math.PI / p ); // inverse transform: e^{+iπk/p}
			const w = vec2( cos( angle ), sin( angle ) ).toVar();
			const v = vec4( cmul( u1.xy, w ), cmul( u1.zw, w ) ).toVar();
			const j = t.mul( 2 ).sub( k );
			at( j.add( dst ) ).assign( u0.add( v ) );
			at( j.add( dst + p ) ).assign( u0.sub( v ) );
			workgroupBarrier();
			src = dst;

		}

		data.element( addr( t ) ).assign( at( t.add( src ) ) );
		data.element( addr( t.add( HALF ) ) ).assign( at( t.add( src + HALF ) ) );

	} )().computeKernel( [ HALF ] );
	pass.dispatchSize = [ N, groups, 1 ];
	return pass;

}

/** Deterministic Gaussian pairs (Box–Muller over a seeded LCG) for the initial spectrum. */
export function gaussianPairs( count, seed ) {

	const out = new Float32Array( count * 2 );
	let s = seed >>> 0;
	const rand = () => {

		s = ( Math.imul( s, 1664525 ) + 1013904223 ) >>> 0;
		return ( s + 0.5 ) / 4294967296;

	};

	for ( let i = 0; i < count; i ++ ) {

		const r = Math.sqrt( - 2 * Math.log( rand() ) );
		const a = 2 * Math.PI * rand();
		out[ i * 2 ] = r * Math.cos( a );
		out[ i * 2 + 1 ] = r * Math.sin( a );

	}

	return out;

}
