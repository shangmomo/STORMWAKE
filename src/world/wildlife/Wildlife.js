// Living island wildlife (pure Three.js WebGPU + TSL, minimal draw calls):
//   - Soaring seabirds / gulls circling the bay, pier and headlands (flapping wings in TSL)
//   - Scuttling shore crabs along the wet beach sand
//   - Darting schools of tropical fish around the pier pilings and coral reef
//   - A gentle offshore humpback whale cruising and surfacing beyond the bay

import * as THREE from 'three/webgpu';
import { Fn, abs, positionLocal, sin, time, vec3 } from 'three/tsl';
import { mulberry32 } from '../../util/Noise.js';
import { WORLD } from '../WorldLayout.js';

function buildGullGeometry() {

	// simple swept-wing seabird silhouette (10 triangles)
	const pos = new Float32Array( [
		// body
		0, 0, 0.36, - 0.08, 0.03, - 0.1, 0.08, 0.03, - 0.1,
		0, 0, - 0.35, 0.08, 0.03, - 0.1, - 0.08, 0.03, - 0.1,
		// left wing (inner + outer)
		- 0.06, 0.03, 0.12, - 0.45, 0.07, 0.02, - 0.06, 0.02, - 0.12,
		- 0.45, 0.07, 0.02, - 0.82, 0.02, - 0.12, - 0.32, 0.04, - 0.14,
		// right wing (inner + outer)
		0.06, 0.03, 0.12, 0.06, 0.02, - 0.12, 0.45, 0.07, 0.02,
		0.45, 0.07, 0.02, 0.32, 0.04, - 0.14, 0.82, 0.02, - 0.12,
	] );
	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.BufferAttribute( pos, 3 ) );
	g.computeVertexNormals();
	return g;

}

function buildFishGeometry() {

	const pos = new Float32Array( [
		0, 0, 0.24, 0.05, 0.07, 0, 0, 0.02, - 0.22,
		0, 0, 0.24, 0, 0.02, - 0.22, - 0.05, 0.07, 0,
		0, 0, 0.24, 0, - 0.06, 0, 0.05, 0.07, 0,
		0, 0, 0.24, - 0.05, 0.07, 0, 0, - 0.06, 0,
		// tail fin
		0, 0, - 0.18, 0, 0.09, - 0.32, 0, - 0.08, - 0.32,
	] );
	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.BufferAttribute( pos, 3 ) );
	g.computeVertexNormals();
	return g;

}

function buildWhaleMesh() {

	const group = new THREE.Group();
	const mat = new THREE.MeshStandardNodeMaterial( { color: 0x1e2c3a, roughness: 0.35, metalness: 0.05 } );
	// streamlined body (stretched sphere) + flukes + pectoral fins
	const body = new THREE.Mesh( new THREE.SphereGeometry( 1.9, 20, 14 ), mat );
	body.scale.set( 1.0, 0.88, 3.8 );
	group.add( body );

	const tail = new THREE.Mesh( new THREE.ConeGeometry( 1.2, 5.2, 12 ), mat );
	tail.rotation.x = - Math.PI / 2;
	tail.position.z = - 6.8;
	group.add( tail );

	const flukeGeo = new THREE.BoxGeometry( 4.6, 0.16, 1.5 );
	const fluke = new THREE.Mesh( flukeGeo, mat );
	fluke.position.set( 0, 0, - 9.4 );
	group.add( fluke );

	const finGeo = new THREE.BoxGeometry( 4.2, 0.14, 1.0 );
	const finL = new THREE.Mesh( finGeo, mat );
	finL.position.set( - 2.6, - 0.3, 1.4 );
	finL.rotation.set( 0, 0.45, - 0.18 );
	const finR = new THREE.Mesh( finGeo, mat );
	finR.position.set( 2.6, - 0.3, 1.4 );
	finR.rotation.set( 0, - 0.45, 0.18 );
	group.add( finL, finR );

	group.traverse( ( o ) => {

		if ( o.isMesh ) {

			o.castShadow = true;
			o.receiveShadow = true;

		}

	} );
	return group;

}

export class Wildlife {

	constructor( { seed = 5511 } = {} ) {

		this.seed = seed;
		this.group = new THREE.Group();
		this.group.name = 'IslandWildlife';
		this.gulls = [];
		this.crabs = [];
		this.fish = [];
		this._m4 = new THREE.Matrix4();
		this._q = new THREE.Quaternion();
		this._e = new THREE.Euler();
		this._p = new THREE.Vector3();
		this._s = new THREE.Vector3();

	}

	init( game ) {

		this.game = game;
		const terrain = game.terrain.data;
		const rand = mulberry32( this.seed );

		// ---- 1. Soaring gulls ----
		const gullCount = 26;
		const gullMat = new THREE.MeshStandardNodeMaterial( { color: 0xf0eee8, roughness: 0.75, side: THREE.DoubleSide } );
		gullMat.positionNode = Fn( () => {

			const wing = abs( positionLocal.x );
			const flap = sin( time.mul( 5.8 ) ).mul( wing ).mul( 0.42 );
			return positionLocal.add( vec3( 0, flap, 0 ) );

		} )();
		this.gullMesh = new THREE.InstancedMesh( buildGullGeometry(), gullMat, gullCount );
		this.gullMesh.frustumCulled = false;
		for ( let i = 0; i < gullCount; i ++ ) {

			this.gulls.push( {
				cx: - 140 + rand() * 340,
				cz: - 120 + rand() * 220,
				rx: 25 + rand() * 75,
				rz: 20 + rand() * 65,
				y: 12 + rand() * 32,
				speed: ( 0.14 + rand() * 0.16 ) * ( rand() < 0.5 ? 1 : - 1 ),
				phase: rand() * Math.PI * 2,
				scale: 0.9 + rand() * 0.45,
			} );

		}

		this.group.add( this.gullMesh );

		// ---- 2. Beach crabs ----
		const crabCount = 24;
		const crabGeo = new THREE.SphereGeometry( 0.14, 8, 6 );
		crabGeo.scale( 1.35, 0.55, 1.0 );
		const crabMat = new THREE.MeshStandardNodeMaterial( { color: 0xc24824, roughness: 0.45 } );
		this.crabMesh = new THREE.InstancedMesh( crabGeo, crabMat, crabCount );
		this.crabMesh.castShadow = true;
		for ( let i = 0; i < crabCount; i ++ ) {

			const x = - 110 + rand() * 240;
			const z = - 52 + rand() * 14;
			this.crabs.push( {
				x, z, homeX: x, homeZ: z,
				phase: rand() * 6.28, speed: 0.6 + rand() * 0.8,
				scale: 0.75 + rand() * 0.6,
			} );

		}

		this.group.add( this.crabMesh );

		// ---- 3. Reef & pier fish schools ----
		const fishCount = 90;
		const fishMat = new THREE.MeshStandardNodeMaterial( { color: 0xe6b83c, roughness: 0.3, metalness: 0.2, side: THREE.DoubleSide } );
		fishMat.positionNode = Fn( () => {

			const wiggle = sin( time.mul( 9.5 ).add( positionLocal.z.mul( 14 ) ) ).mul( 0.035 );
			return positionLocal.add( vec3( wiggle, 0, 0 ) );

		} )();
		this.fishMesh = new THREE.InstancedMesh( buildFishGeometry(), fishMat, fishCount );
		const anchors = [
			{ x: WORLD.reef.center.x, z: WORLD.reef.center.z, r: 28 },
			{ x: WORLD.pier.x, z: WORLD.pier.zEnd - 8, r: 16 },
			{ x: WORLD.pier.x - 18, z: 12, r: 18 },
		];
		const colors = [ new THREE.Color( 0xf2c94c ), new THREE.Color( 0x3ec1d3 ), new THREE.Color( 0xf26444 ), new THREE.Color( 0xa6e363 ) ];
		for ( let i = 0; i < fishCount; i ++ ) {

			const anchor = anchors[ i % anchors.length ];
			const a = rand() * Math.PI * 2;
			const rad = 3 + rand() * anchor.r;
			const x = anchor.x + Math.cos( a ) * rad;
			const z = anchor.z + Math.sin( a ) * rad;
			const floor = terrain.heightAt( x, z );
			const y = Math.min( - 0.6, Math.max( floor + 0.5, - 1.2 - rand() * 3.5 ) );
			this.fish.push( { cx: anchor.x, cz: anchor.z, rad, y, speed: 0.25 + rand() * 0.35, phase: a, scale: 0.7 + rand() * 0.9 } );
			this.fishMesh.setColorAt( i, colors[ i % colors.length ] );

		}

		this.fishMesh.instanceColor.needsUpdate = true;
		this.group.add( this.fishMesh );

		// ---- 4. Offshore humpback whale ----
		this.whale = buildWhaleMesh();
		this.whaleAngle = 0;
		this.group.add( this.whale );

		game.scene.add( this.group );

	}

	update( dt, game ) {

		const t = game.time;
		const terrain = game.terrain?.data;
		const { _m4, _q, _e, _p, _s } = this;

		// gulls
		for ( let i = 0; i < this.gulls.length; i ++ ) {

			const g = this.gulls[ i ];
			const a = g.phase + t * g.speed;
			const x = g.cx + Math.cos( a ) * g.rx;
			const z = g.cz + Math.sin( a ) * g.rz;
			const dx = - Math.sin( a ) * g.rx * g.speed;
			const dz = Math.cos( a ) * g.rz * g.speed;
			const y = g.y + Math.sin( t * 0.8 + g.phase ) * 2.2;
			_p.set( x, y, z );
			_e.set( 0, Math.atan2( dx, dz ), - Math.sign( g.speed ) * 0.18, 'YXZ' );
			_q.setFromEuler( _e );
			_s.setScalar( g.scale );
			_m4.compose( _p, _q, _s );
			this.gullMesh.setMatrixAt( i, _m4 );

		}

		this.gullMesh.instanceMatrix.needsUpdate = true;

		// crabs
		if ( terrain ) {

			for ( let i = 0; i < this.crabs.length; i ++ ) {

				const c = this.crabs[ i ];
				const x = c.homeX + Math.sin( t * c.speed + c.phase ) * 3.5;
				const z = c.homeZ + Math.cos( t * c.speed * 0.7 + c.phase ) * 1.4;
				const y = terrain.heightAt( x, z ) + 0.06;
				_p.set( x, y, z );
				_e.set( 0, c.phase + Math.sin( t * 0.5 + c.phase ), 0 );
				_q.setFromEuler( _e );
				_s.setScalar( c.scale );
				_m4.compose( _p, _q, _s );
				this.crabMesh.setMatrixAt( i, _m4 );

			}

			this.crabMesh.instanceMatrix.needsUpdate = true;

		}

		// reef fish
		for ( let i = 0; i < this.fish.length; i ++ ) {

			const f = this.fish[ i ];
			const a = f.phase + t * f.speed;
			const x = f.cx + Math.cos( a ) * f.rad;
			const z = f.cz + Math.sin( a ) * f.rad;
			const dx = - Math.sin( a ) * f.rad * f.speed;
			const dz = Math.cos( a ) * f.rad * f.speed;
			_p.set( x, f.y + Math.sin( t * 1.6 + f.phase ) * 0.25, z );
			_e.set( 0, Math.atan2( dx, dz ), 0 );
			_q.setFromEuler( _e );
			_s.setScalar( f.scale );
			_m4.compose( _p, _q, _s );
			this.fishMesh.setMatrixAt( i, _m4 );

		}

		this.fishMesh.instanceMatrix.needsUpdate = true;

		// humpback whale: slow lazy circle offshore (z ≈ +180..360), surfacing periodically
		this.whaleAngle += dt * 0.045;
		const wx = - 20 + Math.cos( this.whaleAngle ) * 160;
		const wz = 240 + Math.sin( this.whaleAngle ) * 95;
		const surfaceCycle = Math.sin( t * 0.22 );
		const wy = - 3.5 + Math.max( - 2, surfaceCycle * 4.8 );
		const pitch = Math.cos( t * 0.22 ) * 0.22;
		const yaw = Math.atan2( - Math.sin( this.whaleAngle ) * 160, Math.cos( this.whaleAngle ) * 95 );
		this.whale.position.set( wx, wy, wz );
		this.whale.rotation.set( - pitch, yaw, 0, 'YXZ' );

	}

	dispose() {

		this.game?.scene.remove( this.group );

	}

}
