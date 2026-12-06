// TSL terrain material: blends wet sand, dry golden beach sand, coastal grass,
// lush volcanic hillsides, striated basalt rock, worn footpaths, damp gullies,
// shallow seabed seagrass/rubble, animated underwater caustics and shore foam.
//
// Reads two 1024×1024 RGBA splat DataTextures baked from TerrainData:
//   splatA = (rock, sand, path, gully)
//   splatB = (seagrass, rubble, scarp, 0)

import * as THREE from 'three/webgpu';
import {
	Fn, float, max, mix, mx_fractal_noise_float, normalWorld, positionWorld, saturate,
	sin, smoothstep, texture, time, vec2, vec3,
} from 'three/tsl';
import { caustics } from '../ocean/OceanMaterial.js';
import { atmosphere } from '../sky/Atmosphere.js';

function packSplatTextures( data ) {

	const src = data.res;
	const dst = 1024;
	const step = src / dst;
	const a = new Uint8Array( dst * dst * 4 );
	const b = new Uint8Array( dst * dst * 4 );
	for ( let j = 0; j < dst; j ++ ) {

		const sj = Math.min( src - 1, Math.floor( j * step ) );
		for ( let i = 0; i < dst; i ++ ) {

			const si = Math.min( src - 1, Math.floor( i * step ) );
			const k = sj * src + si;
			const o = ( j * dst + i ) * 4;
			a[ o ] = Math.round( Math.min( 1, Math.max( 0, data.rock[ k ] ) ) * 255 );
			a[ o + 1 ] = data.sand[ k ];
			a[ o + 2 ] = data.path[ k ];
			a[ o + 3 ] = data.gully[ k ];
			b[ o ] = data.seagrass[ k ];
			b[ o + 1 ] = data.rubble[ k ];
			b[ o + 2 ] = data.scarp[ k ];
			b[ o + 3 ] = 255;

		}

	}

	const make = ( buf ) => {

		const t = new THREE.DataTexture( buf, dst, dst, THREE.RGBAFormat );
		t.magFilter = THREE.LinearFilter;
		t.minFilter = THREE.LinearMipmapLinearFilter;
		t.generateMipmaps = true;
		t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
		t.needsUpdate = true;
		return t;

	};

	return { splatA: make( a ), splatB: make( b ) };

}

export function createTerrainMaterial( data ) {

	const { splatA, splatB } = packSplatTextures( data );
	const invSize = 1 / data.size;
	const halfSize = data.size * 0.5;

	const mat = new THREE.MeshStandardNodeMaterial( { roughness: 0.9, metalness: 0 } );
	mat.name = 'island-terrain';

	const terrainUV = Fn( () => positionWorld.xz.add( halfSize ).mul( invSize ).clamp( 0.0005, 0.9995 ) );

	// multi-scale procedural surface variation in world space (eliminates tiling)
	const nMacro = mx_fractal_noise_float( positionWorld.xz.mul( 0.035 ), 3, 2.0, 0.5 ).mul( 0.5 ).add( 0.5 );
	const nMid = mx_fractal_noise_float( positionWorld.xz.mul( 0.22 ), 3, 2.0, 0.5 ).mul( 0.5 ).add( 0.5 );
	const nFine = mx_fractal_noise_float( positionWorld.xz.mul( 1.6 ), 2, 2.0, 0.5 ).mul( 0.5 ).add( 0.5 );

	const sa = texture( splatA, terrainUV() );
	const sb = texture( splatB, terrainUV() );

	const rockMask = sa.r;
	const sandMask = sa.g;
	const pathMask = sa.b;
	const gullyMask = sa.a;
	const seagrassMask = sb.r;
	const rubbleMask = sb.g;
	const scarpMask = sb.b;

	const y = positionWorld.y;
	const slope = float( 1 ).sub( saturate( normalWorld.y ) );

	// ---- biome palettes (warm linear RGB tuned to tropical sunlit beach & volcanic rock) ----
	const sandRipple = sin( positionWorld.x.mul( 1.9 ).add( positionWorld.z.mul( 4.8 ) ).add( nMid.mul( 5 ) ) ).mul( 0.045 ).add( 0.97 );
	const drySand = mix( vec3( 0.52, 0.36, 0.165 ), vec3( 0.67, 0.49, 0.24 ), nMid.mul( 0.65 ).add( nFine.mul( 0.35 ) ) ).mul( sandRipple );
	const wetSand = drySand.mul( 0.42 );
	const meadow = mix( vec3( 0.065, 0.155, 0.038 ), vec3( 0.145, 0.235, 0.055 ), nMacro.mul( 0.65 ).add( nMid.mul( 0.35 ) ) );
	const jungle = mix( vec3( 0.032, 0.09, 0.024 ), vec3( 0.075, 0.145, 0.038 ), nMid );
	const grassCol = mix( meadow, jungle, smoothstep( 10, 55, y ) ).mul( mix( 0.72, 1.0, gullyMask.oneMinus() ) );

	// craggy volcanic basalt rock with heavily warped, subtle geological strata
	const strata = sin( y.mul( 0.65 ).add( nMacro.mul( 9 ) ).add( nMid.mul( 3 ) ) ).mul( 0.5 ).add( 0.5 );
	const rockCol = mix( vec3( 0.055, 0.052, 0.05 ), vec3( 0.15, 0.135, 0.12 ), strata.mul( 0.25 ).add( nMacro.mul( 0.4 ) ).add( nMid.mul( 0.35 ) ) )
		.mul( mix( 0.68, 1.15, nFine ) );
	const dirtCol = mix( vec3( 0.24, 0.16, 0.085 ), vec3( 0.32, 0.22, 0.115 ), nMid );

	// underwater seabed
	const seabedSand = mix( vec3( 0.42, 0.34, 0.2 ), vec3( 0.24, 0.22, 0.15 ), smoothstep( 2, 18, y.negate() ) );
	const seagrassCol = mix( vec3( 0.04, 0.11, 0.045 ), vec3( 0.08, 0.16, 0.065 ), nMid );
	const rubbleCol = vec3( 0.13, 0.12, 0.105 ).mul( mix( 0.72, 1.15, nFine ) );

	mat.colorNode = Fn( () => {

		// base land: grass -> sand -> footpath -> eroded scarp -> bare rock
		const wet = smoothstep( 0.0, 1.25, y ).oneMinus().mul( smoothstep( - 0.5, 0.1, y ) );
		const sandCol = mix( drySand, wetSand, wet );

		let col = mix( grassCol, sandCol, saturate( sandMask.mul( 1.25 ) ) ).toVar();
		col.assign( mix( col, dirtCol, saturate( pathMask.mul( 0.9 ) ) ) );
		col.assign( mix( col, vec3( 0.22, 0.15, 0.09 ), scarpMask.mul( 0.75 ) ) );

		const rockBlend = max( rockMask, smoothstep( 0.38, 0.65, slope ) );
		col.assign( mix( col, rockCol, saturate( rockBlend ) ) );

		// seabed below sea level
		const under = smoothstep( - 0.6, 0.2, y ).oneMinus();
		let bed = mix( seabedSand, seagrassCol, seagrassMask ).toVar();
		bed.assign( mix( bed, rubbleCol, rubbleMask ) );
		bed.assign( mix( bed, rockCol.mul( 0.75 ), rockMask.mul( 0.8 ) ) );

		// animated sunlit caustics on the shallow seabed (vanishes under heavy storm clouds)
		const depth = max( y.negate(), 0 );
		const caust = caustics( positionWorld.xz.mul( 1.8 ), time ).mul( smoothstep( 0.3, 1.4, depth ) )
			.mul( smoothstep( 10, 20, depth ).oneMinus() )
			.mul( atmosphere.overcast.oneMinus().pow( 2 ) )
			.mul( atmosphere.sunColor ).mul( atmosphere.sunIntensity ).mul( 0.16 );
		bed.addAssign( caust );

		col.assign( mix( col, bed, under ) );

		// subtle swash foam band right along the beach waterline
		const waveEdge = sin( positionWorld.x.mul( 0.09 ).add( positionWorld.z.mul( 0.07 ) ).add( time.mul( 1.4 ) ) ).mul( 0.16 );
		const swash = smoothstep( - 0.28, 0.05, y.add( waveEdge ) ).mul( smoothstep( 0.05, 0.34, y.add( waveEdge ) ).oneMinus() );
		col.assign( mix( col, vec3( 0.84, 0.88, 0.9 ), swash.mul( sandMask ).mul( 0.55 ) ) );

		return col;

	} )();

	// wet beach sand is glossy and reflects the sky; dry sand, grass and basalt are matte
	mat.roughnessNode = Fn( () => {

		const wet = smoothstep( - 0.2, 0.05, y ).mul( smoothstep( 0.15, 1.35, y ).oneMinus() );
		const baseRough = mix( float( 0.92 ), float( 0.82 ), rockMask );
		return mix( baseRough, float( 0.16 ), wet.mul( sandMask ) );

	} )();

	return { material: mat, textures: [ splatA, splatB ] };

}
