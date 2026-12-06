// Ocean surface material (TSL, custom shading on MeshBasicNodeMaterial).
//
// Shading model adapted from iodiot/webgpu-ocean (MIT): Fresnel sky reflection,
// GGX sun glint, crest subsurface scattering, Jacobian whitecaps, horizon fog.
// STORMWAKE additions:
//   - reflections sample the PMREM environment baked from the real sky dome
//   - screen-space refraction with Beer–Lambert absorption, so shallow water over
//     sand and reef turns turquoise and the shoreline fades in naturally
//   - underside shading for the underwater view
//   - works with either wave provider (GPU FFT or analytic Gerstner)

import {
	Fn, abs, attribute, cameraPosition, cameraNear, cameraFar, dot, exp, float, frontFacing, length, max, min, mix,
	normalize, positionView, pow, reflect, saturate, screenUV, smoothstep, varying, vec2, vec3, viewportSharedTexture,
	viewportDepthTexture, perspectiveDepthToViewZ, pmremTexture, select, uniform,
} from 'three/tsl';
import { DoubleSide, MeshBasicNodeMaterial } from 'three/webgpu';
import { atmosphere } from '../sky/Atmosphere.js';
import { WATER_OPTICS } from './OceanParams.js';

const v3 = ( a ) => vec3( a[ 0 ], a[ 1 ], a[ 2 ] );

export function createOceanMaterial( { provider, envTexture, gridOrigin, gridSpacing, gridRadius, refraction = true } ) {

	const { sunDir, moonDir, sunColor, sunIntensity, overcast, fogColor, fogDensity, night } = atmosphere;
	const material = new MeshBasicNodeMaterial( { side: DoubleSide } );
	material.fog = false;
	material.transparent = refraction; // read the opaque scene behind the surface
	material.depthWrite = true;
	material.name = 'ocean';

	const DEEP = v3( WATER_OPTICS.deep );
	const SCATTER = v3( WATER_OPTICS.scatter );
	const SHALLOW = v3( WATER_OPTICS.shallow );
	const ABSORB = v3( WATER_OPTICS.absorption );
	const FOAM = v3( WATER_OPTICS.foam );
	const env = ( dir, rough ) => pmremTexture( envTexture, dir, rough );

	// ---------- vertex: displace the camera-centred polar grid ----------
	const baseXZ = attribute( 'position', 'vec3' ).xz.add( gridOrigin );
	const displaced = Fn( () => {

		const dist = length( baseXZ.sub( cameraPosition.xz ) );
		const spacing = max( dist.mul( gridSpacing ), 0.01 ); // metres between neighbouring vertices
		const d = provider.displacement( baseXZ, spacing );
		// fade displacement to zero at the grid edge so the far rim stays flat
		const edge = smoothstep( gridRadius * 0.6, gridRadius * 0.95, dist ).oneMinus();
		return vec3( baseXZ.x.add( d.x.mul( edge ) ), d.y.mul( edge ), baseXZ.y.add( d.z.mul( edge ) ) );

	} )();
	material.positionNode = displaced;

	const vBase = varying( baseXZ );
	const vWorld = varying( displaced );

	// ---------- fragment ----------
	material.colorNode = Fn( () => {

		const s = provider.surface( vBase );
		const n = normalize( vec3(
			s.slope.x.negate().div( max( s.stretch.x.add( 1 ), 0.2 ) ),
			1,
			s.slope.y.negate().div( max( s.stretch.y.add( 1 ), 0.2 ) ),
		) ).toVar();

		const toEye = cameraPosition.sub( vWorld );
		const dist = length( toEye ).toVar();
		const v = toEye.div( dist ).toVar();
		const above = frontFacing;
		const nn = select( above, n, n.negate() ).toVar();
		const l = sunDir;
		const NdotV = max( dot( nn, v ), 0.001 );
		const NdotL = saturate( dot( n, l ) );
		const sunRadiance = sunColor.mul( sunIntensity );

		// --- reflection ---
		const fresnel = float( 0.02 ).add( pow( NdotV.oneMinus(), 5 ).mul( 0.98 ) ).toVar();
		const rough = mix( 0.02, 0.25, smoothstep( 0, 3000, dist ) );
		const r = reflect( v.negate(), n );
		const reflected = env( normalize( vec3( r.x, abs( r.y ), r.z ) ), rough );

		// --- sun + moon glint (GGX) ---
		const a2 = rough.add( 0.05 ).pow( 2 );
		const ggx = ( lightDir ) => {

			const hv = normalize( lightDir.add( v ) );
			const NdotH = saturate( dot( n, hv ) );
			const denom = NdotH.mul( NdotH ).mul( a2.sub( 1 ) ).add( 1 );
			const D = a2.div( denom.mul( denom ).mul( Math.PI ) );
			const Fh = float( 0.02 ).add( pow( saturate( dot( hv, v ) ).oneMinus(), 5 ).mul( 0.98 ) );
			return D.mul( Fh ).mul( saturate( dot( n, lightDir ) ) ).div( max( NdotV, 0.15 ).mul( 4 ) );

		};

		const sunGlint = sunRadiance.mul( ggx( l ) ).mul( overcast.oneMinus().pow( 2 ) ).mul( smoothstep( - 0.02, 0.05, l.y ) );
		const moonGlint = vec3( 0.55, 0.72, 1.0 ).mul( ggx( moonDir ) ).mul( night ).mul( overcast.mul( 0.85 ).oneMinus() ).mul( 0.9 );
		const glint = sunGlint.add( moonGlint );

		// --- water body + crest subsurface scattering ---
		const ambient = env( vec3( 0, 1, 0 ), 1 ).mul( 0.9 ).add( 0.002 );
		const height = max( vWorld.y, 0 );
		const backlit = pow( saturate( dot( l, v.negate() ) ), 4 ).mul( pow( dot( l, n ).mul( - 0.5 ).add( 0.5 ), 3 ) );
		const sss = height.mul( backlit ).mul( 1.4 ).add( pow( NdotV, 2 ).mul( 0.2 ) ).add( NdotL.mul( 0.06 ) );
		const body = DEEP.mul( ambient.mul( 2.2 ) ).add( SCATTER.mul( sunRadiance ).mul( sss ).mul( 0.35 ) ).toVar();

		// --- refraction / shallow water (Beer–Lambert over the opaque scene) ---
		let water = body;
		if ( material.transparent ) {

			const sceneZ = perspectiveDepthToViewZ( viewportDepthTexture( screenUV ), cameraNear, cameraFar );
			const thick0 = max( positionView.z.sub( sceneZ ), 0 );
			const offset = n.xz.mul( 0.035 ).mul( saturate( thick0.div( 3 ) ) );
			const uv = screenUV.add( offset );
			const sceneZ2 = perspectiveDepthToViewZ( viewportDepthTexture( uv ), cameraNear, cameraFar );
			// fall back to the unrefracted sample when the offset lands on something in front
			const valid = sceneZ2.lessThan( positionView.z );
			const uvR = select( valid, uv, screenUV );
			const thick = select( valid, max( positionView.z.sub( sceneZ2 ), 0 ), thick0 );
			const behind = viewportSharedTexture( uvR ).rgb;
			const trans = exp( ABSORB.mul( thick ).negate() );
			const tint = mix( vec3( 1 ), SHALLOW.mul( 1.6 ), saturate( thick.div( 2.5 ) ) );
			water = mix( body, behind.mul( tint ), trans.mul( select( above, float( 1 ), float( 0 ) ) ) );

		}

		let color = mix( water, reflected, select( above, fresnel, float( 0 ) ) ).add( select( above, glint, vec3( 0 ) ) );

		// --- whitecaps ---
		const foamLight = sunRadiance.mul( NdotL.mul( 0.6 ).add( 0.25 ) ).add( ambient.mul( 0.8 ) );
		color = mix( color, FOAM.mul( foamLight ), saturate( s.foam ).mul( 0.9 ) );

		// --- underside: looking up through the surface (Snell window) ---
		const window_ = smoothstep( 0.55, 0.75, NdotV );
		const under = mix( DEEP.mul( ambient ).mul( 3 ), env( vec3( v.x.negate(), abs( v.y ), v.z.negate() ), 0.3 ).mul( 0.7 ), window_ );
		color = select( above, color, under );

		// --- fog toward the horizon: colour sampled from the sky itself in this view direction,
		//     so sunsets tint the haze correctly; forced at the grid rim to hide the mesh edge ---
		const horiz = length( vWorld.xz.sub( cameraPosition.xz ) );
		const fogAmt = max( exp( dist.mul( fogDensity ).negate() ).oneMinus(), smoothstep( gridRadius * 0.55, gridRadius * 0.9, horiz ) );
		const horizonCol = mix( env( normalize( vec3( v.x.negate(), 0.015, v.z.negate() ) ), 0.35 ), fogColor, overcast.mul( 0.5 ) );
		const fogged = mix( color, horizonCol, select( above, fogAmt, float( 0 ) ) );
		return min( fogged, vec3( 60000 ) );

	} )();

	return material;

}

/** Procedural caustics (two drifting interference layers); used by seabed materials. */
export const caustics = Fn( ( [ p, t ] ) => {

	const layer = ( q, speed, scale ) => {

		const a = q.mul( scale );
		const w1 = a.x.add( t.mul( speed ) ).sin().add( a.y.mul( 1.3 ).sub( t.mul( speed * 0.8 ) ).sin() );
		const w2 = a.x.mul( 0.7 ).sub( a.y.mul( 1.1 ) ).add( t.mul( speed * 1.2 ) ).sin().add( a.x.add( a.y ).mul( 0.9 ).add( t.mul( speed * 0.6 ) ).cos() );
		return pow( saturate( w1.add( w2 ).mul( 0.25 ).add( 0.5 ) ), 6 );

	};

	return layer( p, 1.1, 0.9 ).add( layer( p.add( vec2( 17.3, 9.1 ) ), 0.8, 1.7 ).mul( 0.6 ) );

} );

export const underwaterAmount = uniform( 0 );
