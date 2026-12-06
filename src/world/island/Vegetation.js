// Tropical island vegetation on Three.js InstancedMesh + TSL wind animation:
//   - leaning coconut palms along the back of the sandy bay beach & village
//   - dense rainforest canopy trees & shrubs up the volcanic slopes and gullies
//   - understory young palms, ferns and banana groves around the village edge
//   - GPU wind-swaying coastal meadow & dune grass tufts

import * as THREE from 'three/webgpu';
import {
	Fn, attribute, float, max, mix, normalWorld, positionLocal, positionWorld, saturate,
	select, sin, smoothstep, time, uniform, vec3,
} from 'three/tsl';
import { mulberry32, Noise2D } from '../../util/Noise.js';
import { WORLD } from '../WorldLayout.js';
import {
	buildPalmNear, buildTreeNear, buildShrubNear, buildUnderstory, buildBananas,
} from './PlantGeometry.js';
import { expeditionClearance } from './ExpeditionGrading.js';
import { atmosphere } from '../sky/Atmosphere.js';

function createPlantMaterial( windUniforms, { isCanopy = false } = {} ) {

	const mat = new THREE.MeshStandardNodeMaterial( { roughness: 0.72, metalness: 0, side: THREE.DoubleSide } );
	mat.name = isCanopy ? 'veg-canopy' : 'veg-plant';

	const aVeg = attribute( 'aVeg', 'vec4' ); // u, sway, flutter, phase
	const aMat = attribute( 'aMat', 'vec4' ); // part, p1, p2, p3

	// GPU wind sway: trunk bends smoothly with wind speed, frond tips flutter
	mat.positionNode = Fn( () => {

		const sway = aVeg.y;
		const flutter = aVeg.z;
		const phase = aVeg.w;
		const ws = windUniforms.speed;
		const wd = windUniforms.dir;
		const t = time;
		const gust = sin( t.mul( 1.45 ).add( phase.mul( 6.28 ) ).add( positionWorld.x.mul( 0.06 ) ) ).mul( 0.65 )
			.add( sin( t.mul( 2.9 ).add( phase.mul( 11 ) ) ).mul( 0.35 ) );
		const bend = sway.mul( ws.mul( 0.032 ) ).mul( gust.mul( 0.5 ).add( 0.5 ) );
		const flut = sin( t.mul( 6.5 ).add( phase.mul( 19 ) ).add( positionLocal.x.mul( 4 ) ) ).mul( flutter ).mul( ws.mul( 0.01 ) );
		return positionLocal.add( vec3( wd.x.mul( bend ).add( flut ), flut.mul( 0.4 ), wd.y.mul( bend ).add( flut ) ) );

	} )();

	mat.colorNode = Fn( () => {

		const part = aMat.x;
		const p1 = aMat.y;
		// stem / bark vs lush foliage vs coconuts
		const isStem = part.lessThan( 0.5 );
		const isCoconut = part.greaterThan( 4.5 ).and( part.lessThan( 5.5 ) );
		const isBanana = part.greaterThan( 2.5 ).and( part.lessThan( 3.5 ) );

		const bark = mix( vec3( 0.16, 0.12, 0.08 ), vec3( 0.25, 0.2, 0.145 ), p1 );
		const palmGreen = mix( vec3( 0.055, 0.15, 0.025 ), vec3( 0.145, 0.26, 0.042 ), aVeg.x.mul( 0.7 ).add( p1.mul( 0.3 ) ) );
		const canopyGreen = mix( vec3( 0.028, 0.085, 0.02 ), vec3( 0.095, 0.18, 0.036 ), p1.mul( 0.6 ).add( saturate( normalWorld.y ).mul( 0.4 ) ) );
		const bananaGreen = mix( vec3( 0.07, 0.2, 0.03 ), vec3( 0.16, 0.3, 0.05 ), aVeg.x );
		const coconutCol = vec3( 0.18, 0.11, 0.045 );

		let leaf = isCanopy ? canopyGreen : palmGreen;
		leaf = select( isBanana, bananaGreen, leaf );
		let col = select( isStem, bark, leaf );
		col = select( isCoconut, coconutCol, col );

		// subtle warm backlit translucency on thin leaves facing the sun
		const backlit = saturate( atmosphere.sunDir.y.mul( 1.5 ) ).mul( isStem.not() ).mul( 0.08 );
		return col.add( vec3( 0.16, 0.26, 0.04 ).mul( backlit ) );

	} )();

	return mat;

}

function buildGrassTuftGeometry() {

	// 5 curved tapered blades in one tuft (15 triangles total, crisp silhouette)
	const pos = [], nor = [], uv = [], idx = [];
	const rand = mulberry32( 7711 );
	for ( let b = 0; b < 5; b ++ ) {

		const a = ( b / 5 ) * Math.PI * 2 + rand() * 0.5;
		const ox = Math.cos( a ) * 0.14, oz = Math.sin( a ) * 0.14;
		const dx = Math.cos( a ), dz = Math.sin( a );
		const px = - dz, pz = dx;
		const h = 0.45 + rand() * 0.45;
		const w = 0.045;
		const lean = 0.12 + rand() * 0.2;
		const base = pos.length / 3;
		for ( let seg = 0; seg <= 3; seg ++ ) {

			const t = seg / 3;
			const bw = w * ( 1 - t * 0.92 );
			const cx = ox + dx * lean * t * t;
			const cy = h * t;
			const cz = oz + dz * lean * t * t;
			pos.push( cx - px * bw, cy, cz - pz * bw, cx + px * bw, cy, cz + pz * bw );
			nor.push( dx * 0.3, 0.95, dz * 0.3, dx * 0.3, 0.95, dz * 0.3 );
			uv.push( 0, t, 1, t );

		}

		for ( let seg = 0; seg < 3; seg ++ ) {

			const r = base + seg * 2;
			idx.push( r, r + 1, r + 2, r + 1, r + 3, r + 2 );

		}

	}

	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) );
	g.setAttribute( 'normal', new THREE.Float32BufferAttribute( nor, 3 ) );
	g.setAttribute( 'uv', new THREE.Float32BufferAttribute( uv, 2 ) );
	g.setIndex( idx );
	return g;

}

function createGrassMaterial( windUniforms ) {

	const mat = new THREE.MeshStandardNodeMaterial( { roughness: 0.78, metalness: 0, side: THREE.DoubleSide } );
	mat.name = 'veg-grass';
	const t = attribute( 'uv', 'vec2' ).y;
	mat.positionNode = Fn( () => {

		const gust = sin( time.mul( 2.2 ).add( positionWorld.x.mul( 0.22 ) ).add( positionWorld.z.mul( 0.19 ) ) )
			.mul( 0.55 ).add( sin( time.mul( 4.1 ).add( positionWorld.x.mul( 0.7 ) ) ).mul( 0.25 ) );
		const bend = t.mul( t ).mul( windUniforms.speed.mul( 0.028 ) ).mul( gust.mul( 0.5 ).add( 0.65 ) );
		return positionLocal.add( vec3( windUniforms.dir.x.mul( bend ), 0, windUniforms.dir.y.mul( bend ) ) );

	} )();
	mat.colorNode = Fn( () => {

		const tip = mix( vec3( 0.07, 0.15, 0.035 ), vec3( 0.24, 0.34, 0.08 ), t );
		// slightly yellower dune grass near the beach
		const dune = smoothstep( 2.2, 5.5, positionWorld.y ).oneMinus();
		return mix( tip, vec3( 0.32, 0.31, 0.13 ).mul( mix( 0.55, 1.0, t ) ), dune.mul( 0.55 ) );

	} )();
	return mat;

}

export class Vegetation {

	constructor( { seed = 2026 } = {} ) {

		this.seed = seed;
		this.group = new THREE.Group();
		this.group.name = 'IslandVegetation';
		this.meshes = [];
		this.materials = [];
		this.wind = { dir: uniform( new THREE.Vector2( 1, 0 ) ), speed: uniform( 8 ) };

	}

	init( game ) {

		this.game = game;
		const terrain = game.terrain.data;
		const village = game.village;
		const density = game.render.quality.vegetationDensity;
		const rand = mulberry32( this.seed );
		const noise = new Noise2D( 303 );
		const footprints = village?.getFootprints?.() || [];
		const tmpN = new THREE.Vector3();

		const blocked = ( x, z, pad = 2.5 ) => {

			if ( Math.abs( x - WORLD.pier.x ) < 9 && z > WORLD.pier.zStart - 10 && z < WORLD.pier.zEnd + 10 ) return true;
			if ( expeditionClearance( x, z ) ) return true;
			if ( terrain.pathDistance( x, z ) < pad ) return true;
			for ( const f of footprints ) if ( Math.hypot( x - f.x, z - f.z ) < f.r + pad ) return true;
			return false;

		};

		const palms = [], trees = [], shrubs = [], under = [], bananas = [], grass = [];
		const res = terrain.res;

		// 1. Coastal coconut palms lining the back of the sandy bay beach & village edge
		const palmCount = Math.round( 260 * ( 0.4 + 0.6 * density ) );
		for ( let i = 0; i < palmCount * 6 && palms.length < palmCount; i ++ ) {

			const x = - 230 + rand() * 480;
			const z = - 190 + rand() * 180;
			if ( blocked( x, z, 3.0 ) ) continue;
			const h = terrain.heightAt( x, z );
			if ( h < 2.2 || h > 16 ) continue;
			const ix = Math.max( 0, Math.min( res - 1, Math.floor( x - terrain.origin ) ) );
			const iz = Math.max( 0, Math.min( res - 1, Math.floor( z - terrain.origin ) ) );
			if ( terrain.rock[ iz * res + ix ] > 0.45 ) continue;
			// lean palms gently toward the ocean (+z)
			const yaw = ( rand() - 0.5 ) * 1.1;
			const tilt = 0.08 + rand() * 0.2;
			const scale = 0.78 + rand() * 0.48;
			palms.push( { x, y: h - 0.15, z, ry: yaw, rx: tilt, scale } );

		}

		// 2. Rainforest canopy trees & shrubs across the volcanic hillsides and ridges
		const treeTarget = Math.round( 1850 * ( 0.4 + 0.6 * density ) );
		const shrubTarget = Math.round( 1100 * ( 0.4 + 0.6 * density ) );
		for ( let i = 0; i < treeTarget * 7 && ( trees.length < treeTarget || shrubs.length < shrubTarget ); i ++ ) {

			const x = - 490 + rand() * 980;
			const z = - 780 + rand() * 940;
			if ( blocked( x, z, 4.0 ) ) continue;
			const h = terrain.heightAt( x, z );
			if ( h < 4.5 || h > 195 ) continue;
			const ix = Math.max( 0, Math.min( res - 1, Math.floor( x - terrain.origin ) ) );
			const iz = Math.max( 0, Math.min( res - 1, Math.floor( z - terrain.origin ) ) );
			if ( terrain.rock[ iz * res + ix ] > 0.52 ) continue;
			terrain.normalAt( x, z, tmpN );
			if ( tmpN.y < 0.62 ) continue;
			if ( noise.fbm( x / 90, z / 90, 2 ) < - 0.25 ) continue;

			const s = 1.0 + rand() * 1.15;
			if ( trees.length < treeTarget && h > 7 && rand() < 0.65 ) {

				trees.push( { x, y: h - 0.3, z, ry: rand() * 6.28, rx: 0, scale: s } );

			} else if ( shrubs.length < shrubTarget ) {

				shrubs.push( { x, y: h - 0.1, z, ry: rand() * 6.28, rx: 0, scale: 0.75 + rand() * 1.1 } );

			}

		}

		// 3. Understory ferns, young palms & banana groves around the village & beach back
		const underTarget = Math.round( 420 * density );
		for ( let i = 0; i < underTarget * 5 && under.length < underTarget; i ++ ) {

			const x = - 220 + rand() * 440;
			const z = - 260 + rand() * 210;
			if ( blocked( x, z, 1.8 ) ) continue;
			const h = terrain.heightAt( x, z );
			if ( h < 2.6 || h > 42 ) continue;
			const ix = Math.max( 0, Math.min( res - 1, Math.floor( x - terrain.origin ) ) );
			const iz = Math.max( 0, Math.min( res - 1, Math.floor( z - terrain.origin ) ) );
			if ( terrain.rock[ iz * res + ix ] > 0.35 ) continue;
			const item = { x, y: h - 0.05, z, ry: rand() * 6.28, rx: 0, scale: 0.65 + rand() * 0.75 };
			if ( rand() < 0.22 ) bananas.push( item );
			else under.push( item );

		}

		// 4. Coastal & village meadow grass tufts
		const grassTarget = Math.round( 2600 * density );
		for ( let i = 0; i < grassTarget * 4 && grass.length < grassTarget; i ++ ) {

			const x = - 210 + rand() * 420;
			const z = - 230 + rand() * 190;
			if ( blocked( x, z, 1.1 ) ) continue;
			const h = terrain.heightAt( x, z );
			if ( h < 2.1 || h > 32 ) continue;
			const ix = Math.max( 0, Math.min( res - 1, Math.floor( x - terrain.origin ) ) );
			const iz = Math.max( 0, Math.min( res - 1, Math.floor( z - terrain.origin ) ) );
			if ( terrain.rock[ iz * res + ix ] > 0.35 ) continue;
			grass.push( { x, y: h - 0.04, z, ry: rand() * 6.28, rx: 0, scale: 0.7 + rand() * 0.9 } );

		}

		const plantMat = createPlantMaterial( this.wind );
		const canopyMat = createPlantMaterial( this.wind, { isCanopy: true } );
		const grassMat = createGrassMaterial( this.wind );
		this.materials.push( plantMat, canopyMat, grassMat );

		const addBatch = ( name, geo, mat, list, castShadow ) => {

			if ( ! list.length ) return;
			const inst = new THREE.InstancedMesh( geo, mat, list.length );
			inst.name = name;
			inst.castShadow = castShadow;
			inst.receiveShadow = true;
			const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
			for ( let i = 0; i < list.length; i ++ ) {

				const r = list[ i ];
				p.set( r.x, r.y, r.z );
				e.set( r.rx, r.ry, 0, 'YXZ' );
				q.setFromEuler( e );
				s.setScalar( r.scale );
				m4.compose( p, q, s );
				inst.setMatrixAt( i, m4 );

			}

			inst.instanceMatrix.needsUpdate = true;
			inst.computeBoundingSphere();
			this.group.add( inst );
			this.meshes.push( inst );

		};

		addBatch( 'veg-palms', buildPalmNear( 11 ).geometry, plantMat, palms, true );
		addBatch( 'veg-trees', buildTreeNear( 21 ).geometry, canopyMat, trees, true );
		addBatch( 'veg-shrubs', buildShrubNear( 31 ).geometry, canopyMat, shrubs, false );
		addBatch( 'veg-understory', buildUnderstory().geometry, plantMat, under, false );
		addBatch( 'veg-bananas', buildBananas().geometry, plantMat, bananas, false );
		addBatch( 'veg-grass', buildGrassTuftGeometry(), grassMat, grass, false );

		game.scene.add( this.group );

	}

	update( dt, game ) {

		const w = game.weather?.wind;
		if ( w ) {

			this.wind.dir.value.copy( w.vector );
			this.wind.speed.value = w.speed;

		}

	}

	dispose() {

		for ( const m of this.meshes ) m.geometry.dispose();
		for ( const m of this.materials ) m.dispose();
		this.game?.scene.remove( this.group );

	}

}
