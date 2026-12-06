// Living offshore world events:
//   - Ghost Galleon (幽灵战舰): luminous spectral warship patrolling outer sea,
//     engages with green plasma broadsides & drops 280G spoils when sunk.
//   - Ocean Vortex / Maelstrom (风暴漩涡): swirling water rings offshore that
//     gently pull passing ships into a curved current.
//   - Floating Salvage Cargo: 5 bobbing crates offshore that award gold on pickup.

import * as THREE from 'three/webgpu';
import { t } from '../../core/i18n.js';

const VORTEX_POS = { x: 115, z: 455, radius: 52 };

const SALVAGE_SPOTS = [
	{ id: 'sal_1', x: - 110, z: 145, gold: 45 },
	{ id: 'sal_2', x: 155, z: 165, gold: 50 },
	{ id: 'sal_3', x: - 210, z: 310, gold: 60 },
	{ id: 'sal_4', x: 255, z: 310, gold: 65 },
	{ id: 'sal_5', x: 15, z: 365, gold: 55 },
];

function buildGhostGalleon() {

	const g = new THREE.Group();
	const hullMat = new THREE.MeshStandardNodeMaterial( { color: 0x173b3a, emissive: 0x168068, emissiveIntensity: 0.7, roughness: 0.55, transparent: true, opacity: 0.88 } );
	const sailMat = new THREE.MeshStandardNodeMaterial( { color: 0x7ef7d6, emissive: 0x26c79c, emissiveIntensity: 1.15, roughness: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.72 } );

	const hull = new THREE.Mesh( new THREE.BoxGeometry( 4.6, 3.0, 16.5 ), hullMat );
	hull.position.y = 1.1;
	const bow = new THREE.Mesh( new THREE.ConeGeometry( 2.5, 4.6, 4 ), hullMat );
	bow.rotation.x = Math.PI / 2;
	bow.rotation.y = Math.PI / 4;
	bow.position.set( 0, 1.3, 10.2 );
	const stern = new THREE.Mesh( new THREE.BoxGeometry( 4.3, 2.2, 4.0 ), hullMat );
	stern.position.set( 0, 3.0, - 6.2 );
	g.add( hull, bow, stern );

	for ( const mz of [ - 2.2, 3.4 ] ) {

		const mast = new THREE.Mesh( new THREE.CylinderGeometry( 0.14, 0.24, 15.5, 8 ), hullMat );
		mast.position.set( 0, 9.2, mz );
		const sail = new THREE.Mesh( new THREE.PlaneGeometry( 7.6, 8.2 ), sailMat );
		sail.position.set( 0, 9.4, mz + 0.45 );
		g.add( mast, sail );

	}

	const lantern = new THREE.Mesh( new THREE.SphereGeometry( 0.48, 10, 8 ), new THREE.MeshBasicNodeMaterial( { color: 0x9bffdf } ) );
	lantern.position.set( 0, 4.8, - 8.2 );
	g.add( lantern );
	return g;

}

function buildVortex() {

	const g = new THREE.Group();
	for ( let i = 0; i < 4; i ++ ) {

		const r0 = 7 + i * 10;
		const geo = new THREE.RingGeometry( r0, r0 + 2.4, 36 );
		geo.rotateX( - Math.PI / 2 );
		const mat = new THREE.MeshBasicNodeMaterial( {
			color: i === 0 ? 0x245d72 : 0xaadfed,
			transparent: true,
			opacity: 0.45 - i * 0.08,
			depthWrite: false,
			side: THREE.DoubleSide,
		} );
		const ring = new THREE.Mesh( geo, mat );
		ring.position.y = 0.08 - i * 0.02;
		g.add( ring );

	}

	return g;

}

export class OffshoreEvents {

	constructor() {

		this.root = new THREE.Group();
		this.ghost = { x: 240, z: 430, heading: 0, angle: 0, hp: 160, maxHp: 160, alive: true, respawn: 0, fireCd: 2 };
		this.salvage = new Map();

	}

	init( game ) {

		this.game = game;
		game.offshore = this;

		// Ghost Galleon
		this.ghost.mesh = buildGhostGalleon();
		this.root.add( this.ghost.mesh );

		game.cannons?.registerTarget( {
			id: 'ghost-galleon',
			team: 'enemy',
			radius: 7.5,
			position: () => ( this.ghost.alive ? { x: this.ghost.x, y: 2.8, z: this.ghost.z } : { x: 0, y: - 9999, z: 0 } ),
			onHit: ( dmg ) => {

				if ( ! this.ghost.alive ) return;
				this.ghost.hp -= dmg;
				game.ui.toast( t( 'ship.hit' ), 1000 );
				if ( this.ghost.hp <= 0 ) {

					this.ghost.alive = false;
					this.ghost.respawn = 95;
					this.ghost.mesh.visible = false;
					game.economy?.addMoney( 280 );
					game.ui.toast( t( 'voyage.ghostSunk', { gold: 280 } ), 3600 );
					game.bus.emit( 'offshore:ghostSunk' );

				}

			},
		} );

		// Vortex
		this.vortexMesh = buildVortex();
		this.vortexMesh.position.set( VORTEX_POS.x, 0, VORTEX_POS.z );
		this.root.add( this.vortexMesh );

		// Floating salvage crates
		const crateMat = new THREE.MeshStandardNodeMaterial( { color: 0x8a5b2c, emissive: 0x4a3110, emissiveIntensity: 0.4, roughness: 0.7 } );
		for ( const s of SALVAGE_SPOTS ) {

			const mesh = new THREE.Mesh( new THREE.BoxGeometry( 1.25, 0.9, 1.25 ), crateMat );
			mesh.position.set( s.x, 0, s.z );
			this.root.add( mesh );
			this.salvage.set( s.id, { ...s, mesh, active: true, respawn: 0 } );

		}

		game.scene.add( this.root );

	}

	update( dt, game ) {

		// 1. Ghost Galleon patrol & broadside
		const g = this.ghost;
		if ( ! g.alive ) {

			g.respawn -= dt;
			if ( g.respawn <= 0 ) {

				g.alive = true;
				g.hp = g.maxHp;
				g.mesh.visible = true;

			}

		} else {

			g.angle += dt * 0.055;
			const cx = 230, cz = 415, rx = 115, rz = 75;
			const nx = cx + Math.cos( g.angle ) * rx;
			const nz = cz + Math.sin( g.angle ) * rz;
			g.heading = Math.atan2( nx - g.x, nz - g.z );
			g.x = nx;
			g.z = nz;
			const wy = game.water ? game.water.heightAt( g.x, g.z ) : 0;
			g.mesh.position.set( g.x, wy + 0.15, g.z );
			g.mesh.rotation.set( Math.sin( game.time * 1.4 ) * 0.04, g.heading, Math.cos( game.time * 1.1 ) * 0.05 );

			g.fireCd = Math.max( 0, g.fireCd - dt );
			const sp = game.ship?.physics;
			if ( sp && g.fireCd <= 0 && game.state.is( 'playing' ) ) {

				const dx = sp.x - g.x, dz = sp.z - g.z;
				const dist = Math.hypot( dx, dz );
				if ( dist < 115 && dist > 18 ) {

					g.fireCd = 4.2;
					const dir = new THREE.Vector3( dx, dist * 0.11, dz ).normalize();
					game.cannons?.fire( { origin: { x: g.x, y: wy + 3.0, z: g.z }, dir, speed: 68, damage: 16, team: 'enemy' } );

				}

			}

		}

		// 2. Swirling Vortex & gentle current pull on ship
		if ( this.vortexMesh ) {

			const wy = game.water ? game.water.heightAt( VORTEX_POS.x, VORTEX_POS.z ) : 0;
			this.vortexMesh.position.y = wy;
			this.vortexMesh.children.forEach( ( r, idx ) => {

				r.rotation.z += dt * ( 0.85 - idx * 0.14 );

			} );

			const sp = game.ship?.physics;
			if ( sp && ! sp.anchored ) {

				const dx = VORTEX_POS.x - sp.x, dz = VORTEX_POS.z - sp.z;
				const dist = Math.hypot( dx, dz );
				if ( dist < VORTEX_POS.radius && dist > 4 ) {

					const pull = ( 1 - dist / VORTEX_POS.radius ) * 5.2 * dt;
					// tangential swirl + gentle inward suction
					sp.x += ( dx / dist * 0.55 - dz / dist * 0.85 ) * pull;
					sp.z += ( dz / dist * 0.55 + dx / dist * 0.85 ) * pull;

				}

			}

		}

		// 3. Floating salvage crates (auto-collect when ship or swimming player passes close)
		const p = game.player?.position;
		const sp = game.ship?.physics;
		for ( const s of this.salvage.values() ) {

			if ( ! s.active ) {

				s.respawn -= dt;
				if ( s.respawn <= 0 ) {

					s.active = true;
					s.mesh.visible = true;

				}

				continue;

			}

			const wy = game.water ? game.water.heightAt( s.x, s.z ) : 0;
			s.mesh.position.y = wy + 0.15 + Math.sin( game.time * 2.2 + s.x ) * 0.08;
			s.mesh.rotation.y += dt * 0.6;

			const dShip = sp ? Math.hypot( sp.x - s.x, sp.z - s.z ) : 999;
			const dPl = p ? Math.hypot( p.x - s.x, p.z - s.z ) : 999;
			if ( dShip < 12 || dPl < 5 ) {

				s.active = false;
				s.respawn = 120;
				s.mesh.visible = false;
				game.economy?.addMoney( s.gold );
				game.ui.toast( t( 'voyage.salvageFound', { gold: s.gold } ) );

			}

		}

	}

	dispose() {

		this.game?.scene.remove( this.root );

	}

}
