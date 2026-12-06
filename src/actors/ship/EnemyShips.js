// Patrolling offshore pirate raider sloops for live naval cannon combat.
// Raiders circle outside the bay, engage if the player sails close or fires
// upon them, sink dramatically when destroyed, and award gold.

import * as THREE from 'three/webgpu';
import { t } from '../../core/i18n.js';

function buildRaiderMesh() {

	const g = new THREE.Group();
	const hullMat = new THREE.MeshStandardNodeMaterial( { color: 0x261a16, roughness: 0.8 } );
	const sailMat = new THREE.MeshStandardNodeMaterial( { color: 0x8a2824, roughness: 0.85, side: THREE.DoubleSide } );
	const hull = new THREE.Mesh( new THREE.BoxGeometry( 4.0, 2.2, 12.5 ), hullMat );
	hull.position.y = 0.5;
	hull.castShadow = true;
	const mast = new THREE.Mesh( new THREE.CylinderGeometry( 0.14, 0.2, 11.5, 8 ), hullMat );
	mast.position.set( 0, 6.2, 0.5 );
	const sail = new THREE.Mesh( new THREE.PlaneGeometry( 5.6, 6.0 ), sailMat );
	sail.position.set( 0, 6.8, 0.7 );
	sail.castShadow = true;
	g.add( hull, mast, sail );
	return g;

}

const PATROLS = [
	{ id: 'raider-east', cx: 260, cz: 320, r: 95, speed: 0.08, gold: 120 },
	{ id: 'raider-west', cx: - 240, cz: 290, r: 85, speed: - 0.075, gold: 120 },
];

export class EnemyShips {

	constructor() {

		this.ships = [];

	}

	init( game ) {

		this.game = game;
		for ( const def of PATROLS ) {

			const mesh = buildRaiderMesh();
			const entry = {
				...def,
				mesh,
				angle: Math.random() * 6.28,
				hp: 100,
				maxHp: 100,
				sinking: 0,
				respawn: 0,
				fireCd: 4,
				pos: new THREE.Vector3(),
			};
			game.scene.add( mesh );
			this.ships.push( entry );

			game.cannons?.registerTarget( {
				id: def.id,
				team: 'enemy',
				radius: 6.2,
				position: () => ( entry.sinking > 0 || entry.respawn > 0 ? null : entry.pos ),
				onHit: ( dmg ) => this._hit( entry, dmg ),
			} );

		}

	}

	_hit( entry, dmg ) {

		if ( entry.sinking > 0 ) return;
		entry.hp -= dmg;
		this.game.ui.toast( t( 'ship.hit' ), 1400 );
		if ( entry.hp <= 0 ) {

			entry.sinking = 0.01;
			const gold = ( this.game.save.get( 'profile.money', 0 ) || 0 ) + entry.gold;
			this.game.save.set( 'profile.money', gold );
			this.game.ui.toast( t( 'ship.sunkEnemy', { gold: entry.gold } ), 3200 );
			this.game.bus.emit( 'enemy:sunk', entry );

		}

	}

	update( dt, game ) {

		const water = game.water;
		const ship = game.ship;

		for ( const e of this.ships ) {

			if ( e.respawn > 0 ) {

				e.respawn -= dt;
				e.mesh.visible = false;
				if ( e.respawn <= 0 ) {

					e.hp = e.maxHp;
					e.sinking = 0;
					e.mesh.visible = true;

				}

				continue;

			}

			if ( e.sinking > 0 ) {

				e.sinking += dt;
				e.mesh.position.y -= dt * 1.4;
				e.mesh.rotation.z += dt * 0.25;
				if ( e.sinking > 5.5 ) e.respawn = 45;
				continue;

			}

			e.angle += dt * e.speed;
			const x = e.cx + Math.cos( e.angle ) * e.r;
			const z = e.cz + Math.sin( e.angle ) * e.r;
			const wy = water ? water.heightAt( x, z ) : 0;
			const dx = - Math.sin( e.angle ) * e.r * e.speed;
			const dz = Math.cos( e.angle ) * e.r * e.speed;
			e.pos.set( x, wy + 1.5, z );
			e.mesh.position.set( x, wy, z );
			e.mesh.rotation.set( 0, Math.atan2( dx, dz ), Math.sin( game.time * 1.4 + e.angle ) * 0.08 );

			// return fire if player ship sails within 130 m
			e.fireCd -= dt;
			if ( ship && e.fireCd <= 0 && game.state.is( 'playing' ) ) {

				const dist = Math.hypot( ship.physics.x - x, ship.physics.z - z );
				if ( dist < 130 && ! ship.physics.anchored ) {

					e.fireCd = 5.5 + Math.random() * 2;
					const dir = new THREE.Vector3( ship.physics.x - x, 6, ship.physics.z - z ).normalize();
					game.cannons?.fire( { origin: e.pos.clone(), dir, speed: 68, damage: 14, team: 'enemy' } );

				}

			}

		}

	}

}
