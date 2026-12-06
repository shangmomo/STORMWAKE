// TSL PBR materials for the procedural harbour & village (wood + lantern glass,
// hard/iron/rope, corrugated roof metal, thatch, stone, wind-fluttering fabric
// and fishing nets). Uses the vertex attributes built by GeoBuilder:
//   tint  (vec3): linear base colour
//   vdata (vec4): x = seed, y = wear/emissive, z = pattern/flag, w = paint/metal

import * as THREE from 'three/webgpu';
import {
	Fn, abs, attribute, float, fract, max, mix, mx_fractal_noise_float, positionLocal,
	positionWorld, saturate, select, sin, smoothstep, time, uv, vec2, vec3,
} from 'three/tsl';
import { atmosphere } from '../sky/Atmosphere.js';

export function createVillageMaterials() {

	const tint = attribute( 'tint', 'vec3' );
	const vdata = attribute( 'vdata', 'vec4' );
	const uvAttr = uv();
	// GeoBuilder offsets u by 1000 (end grain) or 2000 (cylinder caps); wrap safely
	const localUV = vec2( uvAttr.x.mod( 500 ), uvAttr.y );

	// ---- 1. Wood + painted timber + lantern glass (vdata.z == 9) ----
	// GeoBuilder / Props.WOOD convention:
	//   vdata = [ seed, paint (0 or <0 raw; >0 painted), pattern, weather (0 fresh .. 1 silvered) ]
	//   tint  = wood tone multiplier when raw, paint colour when painted
	const wood = new THREE.MeshStandardNodeMaterial( { roughness: 0.82, metalness: 0 } );
	wood.name = 'village-wood';
	wood.colorNode = Fn( () => {

		const isGlass = vdata.z.greaterThan( 8.5 );
		const seed = vdata.x.mul( 37.1 );
		const paintAmt = smoothstep( 0.04, 0.25, vdata.y );
		const wear = saturate( vdata.w );
		// elongated wood grain along u (metre-scaled along planks/piles)
		const g1 = mx_fractal_noise_float( vec2( localUV.x.mul( 1.5 ).add( seed ), localUV.y.mul( 18 ).add( seed ) ), 3, 2, 0.5 ).mul( 0.5 ).add( 0.5 );
		const gFine = mx_fractal_noise_float( vec2( localUV.x.mul( 6 ).add( seed ), localUV.y.mul( 42 ) ), 2, 2, 0.5 ).mul( 0.5 ).add( 0.5 );
		const plankSeam = smoothstep( 0.0, 0.05, fract( localUV.y.mul( 4.5 ) ) ).mul( smoothstep( 0.95, 1.0, fract( localUV.y.mul( 4.5 ) ) ).oneMinus() );
		// raw timber = rich weathered cedar/teak tinted by per-board variation; sun-bleached grey with high wear
		const rawBase = mix( vec3( 0.24, 0.145, 0.075 ), vec3( 0.18, 0.145, 0.105 ), wear.mul( 0.72 ) ).mul( tint );
		const painted = mix( tint, vec3( 0.24, 0.19, 0.14 ), wear.mul( 0.25 ) );
		const baseTimber = mix( rawBase, painted, paintAmt );
		const grainCol = baseTimber.mul( mix( 0.7, 1.18, g1.mul( 0.7 ).add( gFine.mul( 0.3 ) ) ) ).mul( mix( 0.62, 1.0, plankSeam ) );
		// dark wet tide/barnacle line near sea level on pier pilings
		const tide = smoothstep( - 0.5, 0.9, positionWorld.y ).oneMinus();
		const woodCol = grainCol.mul( mix( 1.0, 0.38, tide ) );
		return select( isGlass, vec3( 0.85, 0.78, 0.62 ), woodCol );

	} )();
	wood.roughnessNode = Fn( () => {

		const isGlass = vdata.z.greaterThan( 8.5 );
		const tide = smoothstep( - 0.5, 0.95, positionWorld.y ).oneMinus();
		return select( isGlass, float( 0.15 ), mix( float( 0.78 ).add( saturate( vdata.w ).mul( 0.14 ) ), float( 0.25 ), tide ) );

	} )();
	wood.emissiveNode = Fn( () => {

		const isGlass = vdata.z.greaterThan( 8.5 );
		// lanterns turn on warmly at dusk/night with a gentle flame flicker
		const glow = smoothstep( 0.08, 0.45, atmosphere.night ).add( atmosphere.twilight.mul( 0.75 ) ).clamp( 0, 1 );
		const flicker = sin( time.mul( 5.3 ).add( vdata.x.mul( 31 ) ) ).mul( 0.08 ).add( 0.92 );
		const lit = vec3( 1.0, 0.62, 0.22 ).mul( glow ).mul( flicker ).mul( 5.5 );
		return select( isGlass, lit, vec3( 0 ) );

	} )();

	// ---- 2. Hard props (iron, painted metal, rubber, rope when vdata.w >= 1.5) ----
	const hard = new THREE.MeshStandardNodeMaterial( { roughness: 0.55, metalness: 0.3 } );
	hard.name = 'village-hard';
	hard.colorNode = Fn( () => {

		const isRope = vdata.w.greaterThan( 1.5 );
		const twist = sin( localUV.x.mul( 38 ).add( localUV.y.mul( 14 ) ) ).mul( 0.12 ).add( 0.92 );
		const grime = mx_fractal_noise_float( positionWorld.xz.mul( 3.2 ).add( vdata.x.mul( 17 ) ), 2, 2, 0.5 ).mul( 0.14 ).add( 0.92 );
		return select( isRope, tint.mul( twist ), tint.mul( grime ) );

	} )();
	hard.metalnessNode = Fn( () => select( vdata.w.greaterThan( 1.5 ), float( 0 ), saturate( vdata.z ) ) )();
	hard.roughnessNode = Fn( () => select( vdata.w.greaterThan( 1.5 ), float( 0.92 ), saturate( vdata.w.max( 0.25 ) ) ) )();

	// ---- 3. Corrugated roof metal ----
	const roofMetal = new THREE.MeshStandardNodeMaterial( { roughness: 0.48, metalness: 0.45 } );
	roofMetal.name = 'village-roof-metal';
	roofMetal.colorNode = Fn( () => {

		const rib = sin( localUV.x.mul( 46 ) ).mul( 0.11 ).add( 0.95 );
		const rustNoise = mx_fractal_noise_float( localUV.mul( 2.8 ).add( vdata.x.mul( 19 ) ), 3, 2, 0.5 ).mul( 0.5 ).add( 0.5 );
		const rust = smoothstep( 0.55, 0.85, rustNoise.mul( vdata.y.add( 0.35 ) ) );
		return mix( tint.mul( rib ), vec3( 0.28, 0.12, 0.06 ), rust.mul( 0.65 ) );

	} )();
	roofMetal.roughnessNode = Fn( () => float( 0.42 ).add( vdata.y.mul( 0.35 ) ) )();

	// ---- 4. Woven palm thatch ----
	const thatch = new THREE.MeshStandardNodeMaterial( { roughness: 0.94, metalness: 0 } );
	thatch.name = 'village-thatch';
	thatch.colorNode = Fn( () => {

		const strands = mx_fractal_noise_float( vec2( localUV.x.mul( 28 ), localUV.y.mul( 6 ) ).add( vdata.x.mul( 13 ) ), 3, 2, 0.5 ).mul( 0.5 ).add( 0.5 );
		const tier = smoothstep( 0.0, 0.25, fract( localUV.y.mul( 2.2 ) ) );
		return tint.mul( mix( 0.68, 1.15, strands ) ).mul( mix( 0.72, 1.0, tier ) );

	} )();

	// ---- 5. Coastal stone foundations & quay walls ----
	const stone = new THREE.MeshStandardNodeMaterial( { roughness: 0.9, metalness: 0 } );
	stone.name = 'village-stone';
	stone.colorNode = Fn( () => {

		const n = mx_fractal_noise_float( positionWorld.xz.mul( 1.9 ).add( positionWorld.y.mul( 2.4 ) ), 3, 2, 0.5 ).mul( 0.5 ).add( 0.5 );
		const tide = smoothstep( - 0.4, 0.8, positionWorld.y ).oneMinus();
		return tint.mul( mix( 0.75, 1.15, n ) ).mul( mix( 1.0, 0.5, tide ) );

	} )();

	// ---- 6. Fabric (curtains, awnings, laundry, pirate flags — gently swaying) ----
	const fabric = new THREE.MeshStandardNodeMaterial( { roughness: 0.86, metalness: 0, side: THREE.DoubleSide } );
	fabric.name = 'village-fabric';
	fabric.positionNode = Fn( () => {

		const sway = sin( time.mul( 3.2 ).add( positionWorld.x.mul( 1.7 ) ).add( positionWorld.z.mul( 1.3 ) ).add( vdata.x.mul( 12 ) ) )
			.mul( saturate( vdata.y ).mul( 0.09 ) );
		return positionLocal.add( vec3( sway, 0, sway.mul( 0.6 ) ) );

	} )();
	fabric.colorNode = Fn( () => {

		const weave = sin( localUV.x.mul( 40 ) ).mul( sin( localUV.y.mul( 40 ) ) ).mul( 0.04 ).add( 0.98 );
		return tint.mul( weave );

	} )();

	// ---- 7. Fishing nets (alpha-tested diamond mesh) ----
	const net = new THREE.MeshStandardNodeMaterial( { roughness: 0.92, metalness: 0, side: THREE.DoubleSide, transparent: true, depthWrite: false } );
	net.name = 'village-net';
	net.colorNode = tint;
	net.opacityNode = Fn( () => {

		const a = abs( fract( localUV.x.mul( 11 ).add( localUV.y.mul( 11 ) ) ).sub( 0.5 ) );
		const b = abs( fract( localUV.x.mul( 11 ).sub( localUV.y.mul( 11 ) ) ).sub( 0.5 ) );
		const cord = smoothstep( 0.06, 0.14, max( a.oneMinus().sub( 0.5 ).abs(), b.oneMinus().sub( 0.5 ).abs() ) );
		return mix( float( 0.85 ), float( 0.18 ), cord );

	} )();

	return { wood, hard, roofMetal, thatch, stone, fabric, net };

}
