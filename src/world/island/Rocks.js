// Scattered volcanic basalt rocks & coastal boulders on Three.js InstancedMesh.
// Uses RockGeometry's 4 rock styles across rocky headlands, cliffs, sea-stack
// aprons and hillside outcrops while keeping the bay beach, village, pier and
// expedition routes clear.

import * as THREE from 'three/webgpu';
import { Fn, float, mix, mx_fractal_noise_float, positionWorld, sin, smoothstep, vec3 } from 'three/tsl';
import { mulberry32, Noise2D } from '../../util/Noise.js';
import { WORLD } from '../WorldLayout.js';
import { buildRockGeometry, ROCK_STYLES } from './RockGeometry.js';
import { expeditionClearance } from './ExpeditionGrading.js';

function createRockMaterial() {

	const mat = new THREE.MeshStandardNodeMaterial( { roughness: 0.84, metalness: 0.02 } );
	mat.name = 'island-rock';
	mat.colorNode = Fn( () => {

		const n1 = mx_fractal_noise_float( positionWorld.xz.mul( 0.32 ).add( positionWorld.y.mul( 0.45 ) ), 3, 2, 0.5 ).mul( 0.5 ).add( 0.5 );
		const n2 = mx_fractal_noise_float( positionWorld.xz.mul( 2.1 ).add( positionWorld.y.mul( 1.9 ) ), 2, 2, 0.5 ).mul( 0.5 ).add( 0.5 );
		const strata = sin( positionWorld.y.mul( 1.9 ).add( n1.mul( 3.5 ) ) ).mul( 0.5 ).add( 0.5 );
		const base = mix( vec3( 0.09, 0.088, 0.085 ), vec3( 0.22, 0.2, 0.18 ), strata.mul( 0.45 ).add( n1.mul( 0.55 ) ) ).mul( mix( 0.78, 1.15, n2 ) );
		// wet tide band near sea level
		const wet = smoothstep( - 0.5, 1.25, positionWorld.y ).oneMinus();
		return base.mul( mix( 1.0, 0.45, wet ) );

	} )();
	mat.roughnessNode = Fn( () => {

		const wet = smoothstep( - 0.4, 1.25, positionWorld.y ).oneMinus();
		return mix( float( 0.85 ), float( 0.24 ), wet );

	} )();
	return mat;

}

export class Rocks {

	constructor( { seed = 4242 } = {} ) {

		this.seed = seed;
		this.group = new THREE.Group();
		this.group.name = 'IslandRocks';
		this.meshes = [];

	}

	init( game ) {

		this.game = game;
		const terrain = game.terrain.data;
		const village = game.village;
		const colliders = game.colliders;
		const rand = mulberry32( this.seed );
		const noise = new Noise2D( 913 );
		const footprints = village?.getFootprints?.() || [];

		const buckets = ROCK_STYLES.map( () => [] );
		const nearVillage = ( x, z ) => footprints.some( ( f ) => Math.hypot( x - f.x, z - f.z ) < f.r + 3.5 );
		const nearPier = ( x, z ) => Math.abs( x - WORLD.pier.x ) < 14 && z > WORLD.pier.zStart - 8 && z < WORLD.pier.zEnd + 16;

		// scatter rocks around rocky coasts, headlands, cliffs and sea stacks
		const attempts = Math.round( 4200 * ( game.render.quality.vegetationDensity * 0.5 + 0.5 ) );
		const tmpN = new THREE.Vector3();
		for ( let i = 0; i < attempts; i ++ ) {

			const x = - 520 + rand() * 1040;
			const z = - 780 + rand() * 1080;
			if ( nearPier( x, z ) || nearVillage( x, z ) || expeditionClearance( x, z ) ) continue;
			const h = terrain.heightAt( x, z );
			if ( h < - 3.5 || h > 160 ) continue;

			const res = terrain.res;
			const ix = Math.max( 0, Math.min( res - 1, Math.floor( x - terrain.origin ) ) );
			const iz = Math.max( 0, Math.min( res - 1, Math.floor( z - terrain.origin ) ) );
			const rk = terrain.rock[ iz * res + ix ];
			const sd = terrain.sand[ iz * res + ix ] / 255;
			terrain.normalAt( x, z, tmpN );
			const slope = 1 - tmpN.y;

			// favour rocky shores, headland flanks and steep outcrops; keep the bay beach clean
			const prob = rk * 0.85 + slope * 0.6 - sd * 0.75;
			if ( prob < 0.25 || rand() > prob * 0.55 ) continue;
			if ( noise.noise( x / 28, z / 28 ) < - 0.35 ) continue;

			const style = Math.floor( rand() * ROCK_STYLES.length );
			const size = 0.7 + Math.pow( rand(), 2.2 ) * 4.2;
			const sx = size * ( 0.8 + rand() * 0.5 );
			const sy = size * ( 0.55 + rand() * 0.55 );
			const sz = size * ( 0.8 + rand() * 0.5 );
			const ry = rand() * Math.PI * 2;
			const y = h - sy * 0.32;
			buckets[ style ].push( { x, y, z, sx, sy, sz, ry, size } );

			if ( colliders && size > 1.1 && y + sy * 0.7 > - 0.2 ) {

				colliders.addCylinder( x, z, Math.max( sx, sz ) * 0.65, y - sy * 0.4, y + sy * 0.75, { tag: 'rock' } );

			}

		}

		// add extra rubble boulders around the offshore sea stacks
		for ( const site of terrain.rockSites || [] ) {

			const count = 5 + Math.floor( rand() * 5 );
			for ( let k = 0; k < count; k ++ ) {

				const a = rand() * Math.PI * 2;
				const dist = site.r * ( 0.85 + rand() * 1.1 );
				const x = site.x + Math.cos( a ) * dist;
				const z = site.z + Math.sin( a ) * dist;
				const h = terrain.heightAt( x, z );
				const size = 1.2 + rand() * 3.0;
				buckets[ k % ROCK_STYLES.length ].push( { x, y: h - size * 0.25, z, sx: size, sy: size * 0.75, sz: size * 0.9, ry: rand() * 6.28, size } );

			}

		}

		this.material = createRockMaterial();
		const m4 = new THREE.Matrix4();
		const q = new THREE.Quaternion();
		const e = new THREE.Euler();
		const p = new THREE.Vector3();
		const s = new THREE.Vector3();

		for ( let st = 0; st < ROCK_STYLES.length; st ++ ) {

			const list = buckets[ st ];
			if ( ! list.length ) continue;
			const geo = buildRockGeometry( st, 17 + st * 101, 2 );
			const inst = new THREE.InstancedMesh( geo, this.material, list.length );
			inst.name = `rocks-${ROCK_STYLES[ st ].name}`;
			inst.castShadow = true;
			inst.receiveShadow = true;
			for ( let i = 0; i < list.length; i ++ ) {

				const r = list[ i ];
				p.set( r.x, r.y, r.z );
				e.set( 0, r.ry, 0 );
				q.setFromEuler( e );
				s.set( r.sx, r.sy, r.sz );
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
		this.material?.dispose();
		this.game?.scene.remove( this.group );

	}

}
