// Shallow tropical coral reef on Three.js InstancedMesh + TSL caustics.
// Populates WORLD.reef (-78, 58, radius 58 m) using ReefGeometry's procedural
// corals (boulder mounds, elkhorn, staghorn, table plates, barrel sponges, sea fans).

import * as THREE from 'three/webgpu';
import { Fn, attribute, float, max, mix, positionWorld, smoothstep, time, vec3 } from 'three/tsl';
import { mulberry32 } from '../../util/Noise.js';
import { WORLD } from '../WorldLayout.js';
import { createMound, createElkhorn, createStaghorn, createPlates, createBarrel, createSeaFan } from './ReefGeometry.js';
import { caustics } from '../ocean/OceanMaterial.js';
import { atmosphere } from '../sky/Atmosphere.js';

function createCoralMaterial( baseColor, tipColor ) {

	const mat = new THREE.MeshStandardNodeMaterial( { roughness: 0.75, metalness: 0 } );
	const data = attribute( 'aData', 'vec4' ); // ao, tip/height, pattern, seed
	mat.colorNode = Fn( () => {

		const col = mix( vec3( ...baseColor ), vec3( ...tipColor ), data.y.clamp( 0, 1 ) ).mul( mix( 0.45, 1.05, data.x.clamp( 0, 1 ) ) );
		const depth = max( positionWorld.y.negate(), 0 );
		const c = caustics( positionWorld.xz, time ).mul( smoothstep( 0.2, 1.2, depth ) )
			.mul( smoothstep( 10, 22, depth ).oneMinus() )
			.mul( atmosphere.sunColor ).mul( atmosphere.sunIntensity ).mul( 0.25 );
		return col.add( c );

	} )();
	return mat;

}

const SPECIES = [
	{ name: 'mound', make: ( rng ) => createMound( rng, 1, 'boulder' ), count: 65, scale: [ 0.7, 1.9 ], base: [ 0.34, 0.28, 0.14 ], tip: [ 0.56, 0.48, 0.22 ] },
	{ name: 'elkhorn', make: ( rng ) => createElkhorn( rng, 1 ), count: 55, scale: [ 0.65, 1.5 ], base: [ 0.48, 0.22, 0.08 ], tip: [ 0.78, 0.52, 0.24 ] },
	{ name: 'staghorn', make: ( rng ) => createStaghorn( rng, 1 ), count: 60, scale: [ 0.6, 1.4 ], base: [ 0.38, 0.2, 0.36 ], tip: [ 0.72, 0.42, 0.62 ] },
	{ name: 'plates', make: ( rng ) => createPlates( rng, 1 ), count: 45, scale: [ 0.75, 1.6 ], base: [ 0.16, 0.32, 0.24 ], tip: [ 0.32, 0.56, 0.36 ] },
	{ name: 'barrel', make: ( rng ) => createBarrel( rng, 1 ), count: 30, scale: [ 0.6, 1.3 ], base: [ 0.35, 0.14, 0.18 ], tip: [ 0.6, 0.25, 0.3 ] },
	{ name: 'seafan', make: ( rng ) => createSeaFan( rng, 1 ), count: 40, scale: [ 0.7, 1.4 ], base: [ 0.46, 0.12, 0.28 ], tip: [ 0.75, 0.32, 0.48 ] },
];

export class Reef {

	constructor( { seed = 8842 } = {} ) {

		this.seed = seed;
		this.group = new THREE.Group();
		this.group.name = 'CoralReef';
		this.meshes = [];
		this.materials = [];

	}

	init( game ) {

		this.game = game;
		const terrain = game.terrain.data;
		const rand = mulberry32( this.seed );
		const rc = WORLD.reef.center, rr = WORLD.reef.radius;
		const density = 0.45 + 0.55 * game.render.quality.vegetationDensity;
		const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();

		for ( let si = 0; si < SPECIES.length; si ++ ) {

			const sp = SPECIES[ si ];
			const target = Math.round( sp.count * density );
			const list = [];
			for ( let i = 0; i < target * 4 && list.length < target; i ++ ) {

				const a = rand() * Math.PI * 2;
				const r = Math.sqrt( rand() ) * rr * 0.92;
				const x = rc.x + Math.cos( a ) * r;
				const z = rc.z + Math.sin( a ) * r;
				const h = terrain.heightAt( x, z );
				if ( h > - 1.3 || h < - 14 ) continue;
				const sc = sp.scale[ 0 ] + rand() * ( sp.scale[ 1 ] - sp.scale[ 0 ] );
				list.push( { x, y: h - 0.08, z, ry: rand() * 6.28, sc } );

			}

			if ( ! list.length ) continue;
			const geo = sp.make( mulberry32( this.seed + si * 97 ) );
			const mat = createCoralMaterial( sp.base, sp.tip );
			this.materials.push( mat );
			const inst = new THREE.InstancedMesh( geo, mat, list.length );
			inst.name = `reef-${sp.name}`;
			inst.receiveShadow = true;
			for ( let i = 0; i < list.length; i ++ ) {

				const c = list[ i ];
				p.set( c.x, c.y, c.z );
				e.set( 0, c.ry, 0 );
				q.setFromEuler( e );
				s.setScalar( c.sc );
				m4.compose( p, q, s );
				inst.setMatrixAt( i, m4 );

			}

			inst.instanceMatrix.needsUpdate = true;
			inst.computeBoundingSphere();
			this.group.add( inst );
			this.meshes.push( inst );

		}

		game.scene.add( this.group );

	}

	dispose() {

		for ( const m of this.meshes ) m.geometry.dispose();
		for ( const m of this.materials ) m.dispose();
		this.game?.scene.remove( this.group );

	}

}
