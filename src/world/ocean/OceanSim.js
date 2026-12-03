// GPU FFT ocean (WebGPU compute, TSL).
//
// Adapted from iodiot/webgpu-ocean (MIT, https://github.com/iodiot/webgpu-ocean):
// JONSWAP spectrum, three cascades, packed complex IFFT, Jacobian foam.
// STORMWAKE additions: per-instance uniforms (no module globals), smooth sea-state
// blending for the weather system, and a low-resolution displacement buffer
// read back to the CPU for buoyancy (see WaterQuery).

import {
	Fn, If, cos, exp, float, instanceIndex, length, max, mix, pow, saturate, select, sin, sqrt, textureStore,
	uniform, uint, uvec2, vec2, vec3, vec4, instancedArray,
} from 'three/tsl';
import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, StorageTexture, Vector2 } from 'three/webgpu';
import { cmul, createFFTPass, gaussianPairs } from './fft.js';
import { CASCADES, CASCADE_SIZES, FFT_SIZE, cascadeBands, SPECTRUM_KEYS } from './OceanParams.js';

const N = FFT_SIZE;
const NN = N * N;
const G = 9.81;
/** CPU readback grid of cascade 0 (every READ_STEP-th texel): 64×64, ~3.9 m spacing. */
export const READ_STEP = 4;
export const READ_N = N / READ_STEP;

const pack = ( a, b ) => vec2( a.x.sub( b.y ), a.y.add( b.x ) );
const waveVector = ( x, y, L ) => vec2( float( x ), float( y ) ).sub( N / 2 ).mul( ( 2 * Math.PI ) / L );

export class OceanSim {

	constructor( renderer ) {

		this.renderer = renderer;
		this.u = {
			windDir: uniform( new Vector2( 1, 0 ) ),
			windSpeed: uniform( 9 ),
			fetchMeters: uniform( 120_000 ),
			waveScale: uniform( 1 ),
			spread: uniform( 0.2 ),
			time: uniform( 0 ),
			dt: uniform( 0 ),
			choppiness: uniform( 1 ),
			foamAmount: uniform( 0.5 ),
			foamDecay: uniform( 1 ),
		};
		this.displacement = [];
		this.derivatives = [];
		this.initPasses = [];
		this.framePasses = [];
		this.spectrumDirty = true;
		this.params = {};

		// low-res copy of cascade 0 displacement for the CPU (xyz = displacement, w unused)
		this.readBuffer = instancedArray( READ_N * READ_N, 'vec4' );
		this.readPending = false;
		this.readData = null; // Float32Array, READ_N² × 4
		this.readTime = - 1;

		const bands = cascadeBands();
		for ( let c = 0; c < CASCADES; c ++ ) {

			const L = CASCADE_SIZES[ c ];
			const [ kMin, kMax ] = bands[ c ];
			const disp = makeTexture();
			const deriv = makeTexture();
			this.displacement.push( disp );
			this.derivatives.push( deriv );

			const noise = instancedArray( gaussianPairs( NN, 1337 + c * 7919 ), 'vec2' );
			const h0 = instancedArray( NN, 'vec4' );
			const spectrum = instancedArray( 2 * NN, 'vec4' );
			const foam = instancedArray( NN, 'float' );
			this.initPasses.push( this._initPass( L, kMin, kMax, noise, h0 ) );
			this.framePasses.push(
				this._evolvePass( L, h0, spectrum ),
				createFFTPass( spectrum, 2, false ),
				createFFTPass( spectrum, 2, true ),
				this._assemblePass( spectrum, foam, disp, deriv, c === 0 ? this.readBuffer : null ),
			);

		}

	}

	/** Apply ocean params (see OceanParams.SEA_STATES). Spectrum keys re-bake h0 on the GPU. */
	setParams( p ) {

		const u = this.u;
		let spectrumChanged = false;
		for ( const k of SPECTRUM_KEYS ) if ( p[ k ] !== undefined && Math.abs( ( this.params[ k ] ?? NaN ) - p[ k ] ) > 1e-3 ) spectrumChanged = true;
		this.params = { ...this.params, ...p };
		const a = ( ( this.params.windDirection ?? 0 ) * Math.PI ) / 180;
		u.windDir.value.set( Math.cos( a ), Math.sin( a ) );
		u.windSpeed.value = this.params.windSpeed;
		u.fetchMeters.value = this.params.fetch * 1000;
		u.waveScale.value = this.params.waveScale;
		u.spread.value = this.params.spread;
		u.choppiness.value = this.params.choppiness;
		u.foamAmount.value = this.params.foamAmount;
		u.foamDecay.value = this.params.foamDecay;
		if ( spectrumChanged ) this.spectrumDirty = true;

	}

	update( time, dt ) {

		this.u.time.value = time;
		this.u.dt.value = dt;
		const passes = this.spectrumDirty ? [ ...this.initPasses, ...this.framePasses ] : this.framePasses;
		this.spectrumDirty = false;
		this.renderer.compute( passes );

	}

	/** Kick off an async GPU→CPU copy of the low-res displacement (non-blocking). */
	requestReadback( time ) {

		if ( this.readPending ) return;
		this.readPending = true;
		this.renderer.getArrayBufferAsync( this.readBuffer.value ).then( ( buf ) => {

			this.readData = new Float32Array( buf );
			this.readTime = time;

		} ).catch( () => {} ).finally( () => {

			this.readPending = false;

		} );

	}

	_spectrumDensity( k ) {

		const u = this.u;
		const kl = max( length( k ), 1e-4 );
		const omega = sqrt( kl.mul( G ) );
		const dOmegaDk = float( G / 2 ).div( omega );
		const U = max( u.windSpeed, 0.5 );
		// JONSWAP (Hasselmann et al. 1973): fetch-limited wind sea, γ = 3.3
		const alpha = pow( U.mul( U ).div( u.fetchMeters.mul( G ) ), 0.22 ).mul( 0.076 );
		const omegaP = pow( float( G * G ).div( U.mul( u.fetchMeters ) ), 1 / 3 ).mul( 22 );
		const sigma = select( omega.lessThanEqual( omegaP ), float( 0.07 ), float( 0.09 ) );
		const r = exp( omega.sub( omegaP ).pow( 2 ).div( sigma.mul( sigma ).mul( omegaP ).mul( omegaP ).mul( 2 ) ).negate() );
		const S = alpha.mul( G * G ).div( omega.pow( 5 ) ).mul( exp( omegaP.div( omega ).pow( 4 ).mul( - 1.25 ) ) ).mul( pow( 3.3, r ) ).mul( dOmegaDk ).div( kl );
		// directional spreading: cos² downwind, blended toward isotropic
		const c = k.div( kl ).dot( u.windDir );
		const downwind = select( c.greaterThan( 0 ), c.mul( c ).mul( 2 / Math.PI ), float( 0 ) );
		return S.mul( mix( downwind, float( 1 / ( 2 * Math.PI ) ), u.spread ) );

	}

	_initPass( L, kMin, kMax, noise, h0 ) {

		const u = this.u;
		return Fn( () => {

			const i = instanceIndex;
			const x = i.bitAnd( N - 1 );
			const y = i.shiftRight( 8 );
			const xm = uint( N ).sub( x ).bitAnd( N - 1 );
			const ym = uint( N ).sub( y ).bitAnd( N - 1 );
			const iNeg = ym.mul( N ).add( xm );
			const dk = ( 2 * Math.PI ) / L;
			const amplitude = ( k ) => {

				const kl = length( k );
				const inBand = kl.greaterThanEqual( kMin ).and( kl.lessThan( kMax ) ).and( kl.greaterThan( 1e-4 ) );
				return select( inBand, sqrt( this._spectrumDensity( k ).mul( dk * dk ) ).mul( 0.5 ).mul( u.waveScale ), float( 0 ) );

			};

			const k = waveVector( x, y, L );
			const hk = noise.element( i ).mul( amplitude( k ) );
			const hmk = noise.element( iNeg ).mul( amplitude( k.negate() ) );
			const keep = select( x.equal( 0 ).or( y.equal( 0 ) ), float( 0 ), float( 1 ) ); // Nyquist row/column
			h0.element( i ).assign( vec4( hk.x, hk.y, hmk.x, hmk.y.negate() ).mul( keep ) );

		} )().compute( NN );

	}

	_evolvePass( L, h0, spectrum ) {

		const u = this.u;
		return Fn( () => {

			const i = instanceIndex;
			const k = waveVector( i.bitAnd( N - 1 ), i.shiftRight( 8 ), L ).toVar();
			const kl = max( length( k ), 1e-4 ).toVar();
			const phase = sqrt( kl.mul( G ) ).mul( u.time );
			const e = vec2( cos( phase ), sin( phase ) ).toVar();
			const h0v = h0.element( i ).toVar();
			const h = cmul( h0v.xy, vec2( e.x, e.y.negate() ) ).add( cmul( h0v.zw, e ) ).toVar();
			const ih = vec2( h.y.negate(), h.x ).toVar();
			const dx = ih.mul( k.x.div( kl ) );
			const dz = ih.mul( k.y.div( kl ) );
			const sx = ih.mul( k.x );
			const sz = ih.mul( k.y );
			const dxx = h.mul( k.x.mul( k.x ).div( kl ).negate() );
			const dzz = h.mul( k.y.mul( k.y ).div( kl ).negate() );
			const dxz = h.mul( k.x.mul( k.y ).div( kl ).negate() );
			spectrum.element( i ).assign( vec4( pack( dx, h ), pack( dz, dxz ) ) );
			spectrum.element( i.add( NN ) ).assign( vec4( pack( sx, sz ), pack( dxx, dzz ) ) );

		} )().compute( NN );

	}

	_assemblePass( spectrum, foam, disp, deriv, readBuffer ) {

		const u = this.u;
		return Fn( () => {

			const i = instanceIndex;
			const x = i.bitAnd( N - 1 );
			const y = i.shiftRight( 8 );
			const sign = select( x.add( y ).bitAnd( 1 ).equal( 0 ), float( 1 ), float( - 1 ) );
			const a = spectrum.element( i ).mul( sign ).toVar();
			const b = spectrum.element( i.add( NN ) ).mul( sign ).toVar();
			const lambda = u.choppiness;
			const jxx = b.z.mul( lambda );
			const jzz = b.w.mul( lambda );
			const jxz = a.w.mul( lambda );
			const jacobian = jxx.add( 1 ).mul( jzz.add( 1 ) ).sub( jxz.mul( jxz ) );
			const threshold = u.foamAmount.mul( 0.8 ).add( 0.1 );
			const inject = saturate( threshold.sub( jacobian ).div( 0.4 ) );
			const f = max( foam.element( i ).mul( exp( u.foamDecay.mul( u.dt ).negate() ) ), inject ).toVar();
			foam.element( i ).assign( f );
			const d = vec3( a.x.mul( lambda ), a.y, a.z.mul( lambda ) ).toVar();
			const texel = uvec2( x, y );
			textureStore( disp, texel, vec4( d, f ) );
			textureStore( deriv, texel, vec4( b.x, b.y, jxx, jzz ) );
			if ( readBuffer ) {

				const onGrid = x.bitAnd( READ_STEP - 1 ).equal( 0 ).and( y.bitAnd( READ_STEP - 1 ).equal( 0 ) );
				If( onGrid, () => {

					readBuffer.element( y.div( READ_STEP ).mul( READ_N ).add( x.div( READ_STEP ) ) ).assign( vec4( d, 1 ) );

				} );

			}

		} )().compute( NN );

	}

}

function makeTexture() {

	const t = new StorageTexture( N, N );
	t.type = HalfFloatType; // rgba16float: storage-writable and filterable in core WebGPU
	t.format = RGBAFormat;
	t.wrapS = t.wrapT = RepeatWrapping;
	t.magFilter = LinearFilter;
	t.minFilter = LinearMipmapLinearFilter;
	t.generateMipmaps = true;
	t.anisotropy = 8;
	return t;

}
