// Wave providers: the same interface for the GPU FFT ocean (WebGPU) and the
// analytic Gerstner fallback (WebGL2). OceanMaterial calls, inside its TSL Fn:
//   provider.displacement( restXZ, vertexSpacing ) -> vec3
//   provider.surface( restXZ ) -> { slope: vec2, stretch: vec2, foam: float }
// and WaterQuery calls provider.sampleDisplacement( x0, z0, out ) on the CPU.

import { float, log2, max, saturate, texture, uniform, vec2, vec3 } from 'three/tsl';
import { OceanSim, READ_N } from './OceanSim.js';
import { GerstnerNodes, GerstnerSampler } from './GerstnerWaves.js';
import { CASCADE_SIZES, FFT_SIZE } from './OceanParams.js';

const FOAM_WEIGHTS = [ 1.0, 0.35, 0.1 ];

export class FFTProvider {

	constructor( renderer, params ) {

		this.kind = 'fft';
		this.sim = new OceanSim( renderer );
		this.sim.setParams( params );
		this.patch = CASCADE_SIZES[ 0 ];

	}

	setParams( p ) {

		this.sim.setParams( p );

	}

	update( time, dt ) {

		this.sim.update( time, dt );

	}

	requestReadback( time ) {

		this.sim.requestReadback( time );

	}

	displacement( xz, spacing ) {

		const d = vec3( 0 ).toVar();
		CASCADE_SIZES.forEach( ( L, c ) => {

			const lod = log2( max( spacing.div( L / FFT_SIZE ), 1 ) );
			d.addAssign( texture( this.sim.displacement[ c ], xz.div( L ) ).level( lod ).xyz );

		} );
		return d;

	}

	surface( xz ) {

		const slope = vec2( 0 ).toVar();
		const stretch = vec2( 0 ).toVar();
		const foam = float( 0 ).toVar();
		CASCADE_SIZES.forEach( ( L, c ) => {

			const uv = xz.div( L );
			const s = texture( this.sim.derivatives[ c ], uv );
			slope.addAssign( s.xy );
			stretch.addAssign( s.zw );
			foam.addAssign( texture( this.sim.displacement[ c ], uv ).w.mul( FOAM_WEIGHTS[ c ] ) );

		} );
		return { slope, stretch, foam };

	}

	/** Bilinear CPU sample of the read-back cascade-0 displacement at rest position (x0, z0). */
	sampleDisplacement( x0, z0, out ) {

		const data = this.sim.readData;
		if ( ! data ) {

			out[ 0 ] = out[ 1 ] = out[ 2 ] = 0;
			return out;

		}

		const n = READ_N;
		const fx = ( ( ( x0 / this.patch ) % 1 ) + 1 ) % 1 * n;
		const fz = ( ( ( z0 / this.patch ) % 1 ) + 1 ) % 1 * n;
		const ix = Math.floor( fx ), iz = Math.floor( fz );
		const tx = fx - ix, tz = fz - iz;
		const i00 = ( ( iz % n ) * n + ( ix % n ) ) * 4;
		const i10 = ( ( iz % n ) * n + ( ( ix + 1 ) % n ) ) * 4;
		const i01 = ( ( ( iz + 1 ) % n ) * n + ( ix % n ) ) * 4;
		const i11 = ( ( ( iz + 1 ) % n ) * n + ( ( ix + 1 ) % n ) ) * 4;
		for ( let k = 0; k < 3; k ++ ) {

			const a = data[ i00 + k ] + ( data[ i10 + k ] - data[ i00 + k ] ) * tx;
			const b = data[ i01 + k ] + ( data[ i11 + k ] - data[ i01 + k ] ) * tx;
			out[ k ] = a + ( b - a ) * tz;

		}

		return out;

	}

}

export class GerstnerProvider {

	constructor( params ) {

		this.kind = 'gerstner';
		this.nodes = new GerstnerNodes();
		this.sampler = new GerstnerSampler( params );
		this.foamAmount = uniform( params.foamAmount ?? 0.4 );
		this.time = 0;
		this.setParams( params );

	}

	setParams( p ) {

		this.sampler.setParams( p );
		this.nodes.setWaves( this.sampler.waves );
		if ( p.foamAmount !== undefined ) this.foamAmount.value = p.foamAmount;

	}

	update( time ) {

		this.time = time;
		this.nodes.time.value = time;

	}

	requestReadback() {}

	displacement( xz ) {

		return this.nodes.displacement( xz );

	}

	surface( xz ) {

		const d = this.nodes.derivatives( xz );
		const foam = saturate( d.crest.sub( float( 0.95 ).sub( this.foamAmount.mul( 0.6 ) ) ).mul( 4 ) );
		return { slope: d.slope, stretch: d.stretch, foam };

	}

	sampleDisplacement( x0, z0, out ) {

		return this.sampler.displacement( x0, z0, this.time, out );

	}

}
