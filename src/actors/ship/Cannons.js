// Naval cannon ballistics, projectile rendering, muzzle smoke and sea splashes.
// Used by the player ship, enemy raiders, ghost fleet (P8) and sea titans (P9).

import * as THREE from 'three/webgpu';

const GRAVITY = 19.6; // slightly punchier than 9.81 so broadsides feel decisive at 40-180 m
const MAX_BALLS = 48;
const MAX_PUFFS = 64;

export class CannonSystem {

	constructor() {

		this.balls = [];
		this.puffs = [];
		this.targets = new Set(); // { id, position: Vector3, radius, team, onHit( damage, pos, owner ) }
		this._m4 = new THREE.Matrix4();
		this._q = new THREE.Quaternion();
		this._s = new THREE.Vector3();
		this._p = new THREE.Vector3();

	}

	init( game ) {

		this.game = game;
		game.cannons = this;

		const ballGeo = new THREE.SphereGeometry( 0.24, 10, 8 );
		const ballMat = new THREE.MeshStandardNodeMaterial( { color: 0x222226, roughness: 0.4, metalness: 0.85 } );
		this.ballMesh = new THREE.InstancedMesh( ballGeo, ballMat, MAX_BALLS );
		this.ballMesh.count = 0;
		this.ballMesh.frustumCulled = false;
		this.ballMesh.castShadow = true;

		const puffGeo = new THREE.IcosahedronGeometry( 1, 1 );
		const puffMat = new THREE.MeshStandardNodeMaterial( { color: 0xe6edf2, roughness: 0.9, transparent: true, opacity: 0.72, depthWrite: false } );
		this.puffMesh = new THREE.InstancedMesh( puffGeo, puffMat, MAX_PUFFS );
		this.puffMesh.count = 0;
		this.puffMesh.frustumCulled = false;

		game.scene.add( this.ballMesh, this.puffMesh );

	}

	registerTarget( target ) {

		this.targets.add( target );
		return () => this.targets.delete( target );

	}

	/** Fire a cannonball from `origin` along `dir` (unit Vector3) with `speed` m/s. */
	fire( { origin, dir, speed = 78, damage = 32, team = 'player' } ) {

		if ( this.balls.length >= MAX_BALLS ) this.balls.shift();
		this.balls.push( {
			x: origin.x, y: origin.y, z: origin.z,
			vx: dir.x * speed, vy: dir.y * speed + 4.5, vz: dir.z * speed,
			damage, team, life: 7,
		} );
		this.spawnPuff( origin.x, origin.y, origin.z, 0.55, 2.4, 0.75, 0xddd8ce );
		this.game.bus.emit( 'cannon:fire', { origin, team } );

	}

	spawnPuff( x, y, z, r0, r1, life, hex = 0xeaf4fa ) {

		if ( this.puffs.length >= MAX_PUFFS ) this.puffs.shift();
		this.puffs.push( { x, y, z, r0, r1, life, age: 0, vy: 2.2, color: new THREE.Color( hex ) } );

	}

	update( dt, game ) {

		const water = game.water;
		const terrain = game.terrain;
		const { _m4, _q, _p, _s } = this;

		// step cannonballs
		for ( let i = this.balls.length - 1; i >= 0; i -- ) {

			const b = this.balls[ i ];
			b.age = ( b.age || 0 ) + dt;
			b.vy -= GRAVITY * dt;
			b.x += b.vx * dt;
			b.y += b.vy * dt;
			b.z += b.vz * dt;
			b.life -= dt;

			// check registered combat targets
			let hit = false;
			for ( const t of this.targets ) {

				if ( t.team === b.team ) continue;
				const tp = typeof t.position === 'function' ? t.position() : t.position;
				if ( ! tp ) continue;
				const dx = b.x - tp.x, dy = b.y - tp.y, dz = b.z - tp.z;
				if ( dx * dx + dy * dy + dz * dz <= t.radius * t.radius ) {

					t.onHit?.( b.damage, { x: b.x, y: b.y, z: b.z }, b.team );
					this.spawnPuff( b.x, b.y, b.z, 0.8, 3.8, 0.9, 0xffaa44 );
					game.bus.emit( 'cannon:hit', { target: t, damage: b.damage, team: b.team } );
					hit = true;
					break;

				}

			}

			if ( hit || b.life <= 0 ) {

				this.balls.splice( i, 1 );
				continue;

			}

			// splash in ocean or impact on island terrain
			const wy = water ? water.heightAt( b.x, b.z ) : 0;
			const gy = terrain ? terrain.heightAt( b.x, b.z ) : - 90;
			if ( b.y <= Math.max( wy, gy ) ) {

				const isWater = wy >= gy;
				this.spawnPuff( b.x, Math.max( wy, gy ) + 0.5, b.z, 0.7, isWater ? 4.4 : 2.8, isWater ? 1.1 : 0.8, isWater ? 0xe6f4ff : 0x7d6d5a );
				this.balls.splice( i, 1 );

			}

		}

		this.ballMesh.count = this.balls.length;
		for ( let i = 0; i < this.balls.length; i ++ ) {

			const b = this.balls[ i ];
			_p.set( b.x, b.y, b.z );
			_s.setScalar( 1 );
			_m4.compose( _p, _q, _s );
			this.ballMesh.setMatrixAt( i, _m4 );

		}

		if ( this.balls.length ) this.ballMesh.instanceMatrix.needsUpdate = true;

		// step smoke & splash puffs
		for ( let i = this.puffs.length - 1; i >= 0; i -- ) {

			const f = this.puffs[ i ];
			f.age += dt;
			if ( f.age >= f.life ) {

				this.puffs.splice( i, 1 );
				continue;

			}

			f.y += f.vy * dt * ( 1 - f.age / f.life );

		}

		this.puffMesh.count = this.puffs.length;
		for ( let i = 0; i < this.puffs.length; i ++ ) {

			const f = this.puffs[ i ];
			const u = f.age / f.life;
			const r = f.r0 + ( f.r1 - f.r0 ) * Math.sqrt( u );
			_p.set( f.x, f.y, f.z );
			_s.set( r, r * ( 1 + u * 0.6 ), r );
			_m4.compose( _p, _q, _s );
			this.puffMesh.setMatrixAt( i, _m4 );
			this.puffMesh.setColorAt( i, f.color );

		}

		if ( this.puffs.length ) {

			this.puffMesh.instanceMatrix.needsUpdate = true;
			if ( this.puffMesh.instanceColor ) this.puffMesh.instanceColor.needsUpdate = true;

		}

	}

	dispose() {

		this.ballMesh?.geometry.dispose();
		this.puffMesh?.geometry.dispose();
		this.game?.scene.remove( this.ballMesh, this.puffMesh );

	}

}
