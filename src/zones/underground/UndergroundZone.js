// Underground Mine Lift, Crystal Cavern, Underground Lake (fishing for cavekoi!)
// & Deep Realm 3-Hall Repeatable Dungeon (6 mobs + 3 bosses + 1080G reward).

import * as THREE from 'three/webgpu';
import { t } from '../../core/i18n.js';

export const MINE_ENTRY = { x: 82, z: - 168 };
const CAVERN = { x: 82, y: - 34, z: - 168, radius: 42, waterY: - 33.2 };
const DEEP_REALM = { x: 82, y: - 72, z: - 310, hallSpacing: 36 };

export class UndergroundZone {

	constructor() {

		this.root = new THREE.Group();
		this.inCavern = false;
		this.inDeepRealm = false;
		this.veins = [];
		this.realmFoes = [];
		this.realmCleared = false;

	}

	init( game ) {

		this.game = game;
		game.underground = this;
		// expose Underground Lake bounds to FishingSystem for rare cavekoi catches
		game.undergroundLake = {
			waterY: CAVERN.waterY,
			contains: ( x, z ) => this.inCavern && Math.hypot( x - CAVERN.x, z - CAVERN.z ) < CAVERN.radius,
		};

		const ground = ( x, z ) => ( game.terrain ? game.terrain.heightAt( x, z ) : 0 );
		const entryY = ground( MINE_ENTRY.x, MINE_ENTRY.z );
		this.entryY = entryY;

		// 1. Surface Mine Headframe + Lift
		const wood = new THREE.MeshStandardNodeMaterial( { color: 0x5c3c20, roughness: 0.88 } );
		const stone = new THREE.MeshStandardNodeMaterial( { color: 0x3a3e44, roughness: 0.92 } );
		const crystal = new THREE.MeshStandardNodeMaterial( { color: 0x5ce6ff, emissive: 0x2299cc, emissiveIntensity: 1.5, roughness: 0.25 } );
		const goldMat = new THREE.MeshStandardNodeMaterial( { color: 0xe8b848, emissive: 0x7d5812, emissiveIntensity: 0.8, roughness: 0.35, metalness: 0.7 } );

		const frame = new THREE.Group();
		frame.position.set( MINE_ENTRY.x, entryY, MINE_ENTRY.z );
		for ( const sx of [ - 2.2, 2.2 ] ) {

			const p = new THREE.Mesh( new THREE.BoxGeometry( 0.45, 5.2, 0.45 ), wood );
			p.position.set( sx, 2.6, 0 );
			p.castShadow = true;
			frame.add( p );

		}

		const beam = new THREE.Mesh( new THREE.BoxGeometry( 5.4, 0.5, 0.6 ), wood );
		beam.position.set( 0, 5.1, 0 );
		const pad = new THREE.Mesh( new THREE.BoxGeometry( 3.8, 0.25, 3.8 ), wood );
		pad.position.set( 0, 0.14, 0 );
		const beacon = new THREE.Mesh( new THREE.OctahedronGeometry( 0.45, 0 ), crystal );
		beacon.position.set( 0, 5.9, 0 );
		frame.add( beam, pad, beacon );
		this.root.add( frame );

		game.interactions?.register( 'mine:descend', {
			radius: 4.0,
			priority: 2,
			position: () => ( { x: MINE_ENTRY.x, y: entryY + 1.2, z: MINE_ENTRY.z } ),
			label: () => t( 'actions.enterMine' ),
			enabled: () => game.player?.mode.is( 'onFoot' ) && ! this.inCavern && ! this.inDeepRealm,
			interact: () => this.enterCavern(),
		} );

		// 2. Subterranean Cavern Dome, Walkable Ring & Underground Lake
		const cavGroup = new THREE.Group();
		cavGroup.position.set( CAVERN.x, CAVERN.y, CAVERN.z );
		const shell = new THREE.Mesh(
			new THREE.SphereGeometry( CAVERN.radius + 4, 20, 14 ),
			new THREE.MeshStandardNodeMaterial( { color: 0x1a222b, roughness: 0.95, side: THREE.BackSide } )
		);
		cavGroup.add( shell );

		// stone shoreline ledge around the underground lake
		const ledge = new THREE.Mesh( new THREE.RingGeometry( 18, CAVERN.radius + 2, 28 ), stone );
		ledge.rotation.x = - Math.PI / 2;
		ledge.position.y = 0.05;
		cavGroup.add( ledge );

		// glowing calm underground lake surface
		const lake = new THREE.Mesh(
			new THREE.CircleGeometry( 20, 28 ),
			new THREE.MeshStandardNodeMaterial( { color: 0x16687e, emissive: 0x0a3b4f, emissiveIntensity: 0.7, roughness: 0.15, metalness: 0.2 } )
		);
		lake.rotation.x = - Math.PI / 2;
		lake.position.y = CAVERN.waterY - CAVERN.y;
		cavGroup.add( lake );

		// register walkable cavern deck collider so Player walks cleanly underground
		game.colliders?.addBox(
			new THREE.Vector3( CAVERN.x, CAVERN.y - 0.5, CAVERN.z ),
			new THREE.Vector3( 44, 0.5, 44 ),
			0,
			{ walkable: true, solid: false, tag: 'cavern' }
		);

		// warm crystal + cavern lights so underground lake & spires glow vividly
		const cavLight1 = new THREE.PointLight( 0x6ce8ff, 48, 65, 1.4 );
		cavLight1.position.set( 0, 14, 0 );
		const cavLight2 = new THREE.PointLight( 0xffc670, 28, 45, 1.4 );
		cavLight2.position.set( 0, 7, 22 );
		cavGroup.add( cavLight1, cavLight2 );

		// glowing crystal clusters + return lift + Deep Realm portal
		for ( let i = 0; i < 8; i ++ ) {

			const a = 0.38 + ( i / 8 ) * Math.PI * 2;
			const cx = Math.cos( a ) * 26, cz = Math.sin( a ) * 26;
			const spire = new THREE.Mesh( new THREE.ConeGeometry( 0.85, 5.5, 6 ), crystal );
			spire.position.set( cx, 2.7, cz );
			cavGroup.add( spire );

		}

		// 4 mineable ore veins
		for ( let i = 0; i < 4; i ++ ) {

			const a = 0.6 + i * 1.45;
			const vx = CAVERN.x + Math.cos( a ) * 23;
			const vz = CAVERN.z + Math.sin( a ) * 23;
			const mesh = new THREE.Mesh( new THREE.DodecahedronGeometry( 1.0, 0 ), goldMat );
			mesh.position.set( vx, CAVERN.y + 0.9, vz );
			this.root.add( mesh );
			const vein = { id: `vein_${i}`, x: vx, z: vz, gold: 55 + i * 10, mesh, ready: true };
			this.veins.push( vein );

			game.interactions?.register( `mine:${vein.id}`, {
				radius: 3.4,
				priority: 2,
				position: () => ( { x: vx, y: CAVERN.y + 1.1, z: vz } ),
				label: () => t( 'actions.mineOre' ),
				enabled: () => this.inCavern && vein.ready,
				interact: () => {

					vein.ready = false;
					vein.mesh.visible = false;
					game.economy?.addMoney( vein.gold );
					game.ui.toast( t( 'underground.minedOre', { gold: vein.gold } ) );

				},
			} );

		}

		// Cavern Return Lift
		game.interactions?.register( 'mine:ascend', {
			radius: 4.0,
			priority: 2,
			position: () => ( { x: CAVERN.x, y: CAVERN.y + 1.2, z: CAVERN.z + 24 } ),
			label: () => t( 'actions.exitMine' ),
			enabled: () => this.inCavern,
			interact: () => this.exitToSurface(),
		} );

		// Deep Realm Portal at north end of Cavern
		const portalMesh = new THREE.Mesh( new THREE.TorusGeometry( 2.4, 0.32, 10, 24 ), new THREE.MeshStandardNodeMaterial( { color: 0xb46cff, emissive: 0x7c2ce8, emissiveIntensity: 2.0 } ) );
		portalMesh.position.set( CAVERN.x, CAVERN.y + 2.6, CAVERN.z - 25 );
		this.root.add( portalMesh );

		game.interactions?.register( 'mine:deepPortal', {
			radius: 4.2,
			priority: 2,
			position: () => ( { x: CAVERN.x, y: CAVERN.y + 1.8, z: CAVERN.z - 25 } ),
			label: () => t( 'actions.enterDeepRealm' ),
			enabled: () => this.inCavern,
			interact: () => this.enterDeepRealm(),
		} );

		// 3. Deep Realm 3-Hall Dungeon (6 Guardians + 3 Bosses + 1080G Reward)
		const drGroup = new THREE.Group();
		drGroup.position.set( DEEP_REALM.x, DEEP_REALM.y, DEEP_REALM.z );
		const hallFloor = new THREE.Mesh( new THREE.BoxGeometry( 24, 0.5, 130 ), stone );
		hallFloor.position.set( 0, - 0.25, - 45 );
		const hallRoof = new THREE.Mesh( new THREE.BoxGeometry( 28, 18, 136 ), new THREE.MeshStandardNodeMaterial( { color: 0x140f21, roughness: 0.92, side: THREE.BackSide } ) );
		hallRoof.position.set( 0, 8.5, - 45 );
		drGroup.add( hallFloor, hallRoof );

		// walkable dungeon floor collider
		game.colliders?.addBox(
			new THREE.Vector3( DEEP_REALM.x, DEEP_REALM.y - 0.5, DEEP_REALM.z - 45 ),
			new THREE.Vector3( 12, 0.5, 65 ),
			0,
			{ walkable: true, solid: false, tag: 'deepRealm' }
		);

		// atmospheric violet/amber torches along the 3 Deep Realm halls
		for ( const lz of [ 0, - 32, - 64, - 96 ] ) {

			const dl = new THREE.PointLight( lz === - 96 ? 0xff7090 : 0xb47cff, 42, 46, 1.4 );
			dl.position.set( 0, 7.5, lz );
			drGroup.add( dl );

		}

		// Return Portal at dungeon start & end
		for ( const pz of [ 8, - 102 ] ) {

			const pMesh = portalMesh.clone();
			pMesh.position.set( DEEP_REALM.x, DEEP_REALM.y + 2.5, DEEP_REALM.z + pz );
			this.root.add( pMesh );
			game.interactions?.register( `deep:exit:${pz}`, {
				radius: 4.2,
				priority: 2,
				position: () => ( { x: DEEP_REALM.x, y: DEEP_REALM.y + 1.6, z: DEEP_REALM.z + pz } ),
				label: () => t( 'actions.leaveDeepRealm' ),
				enabled: () => this.inDeepRealm,
				interact: () => this.enterCavern(),
			} );

		}

		this._buildDungeonFoes( game );

		this.root.add( cavGroup, drGroup );
		game.mapMarkers?.push( { id: 'underground:mine', x: MINE_ENTRY.x, z: MINE_ENTRY.z, color: '#64e5ff', label: t( 'underground.mineMarker' ) } );
		game.scene.add( this.root );

	}

	_buildDungeonFoes( game ) {

		if ( ! game.land ) return;
		const mobMat = new THREE.MeshStandardNodeMaterial( { color: 0x452c63, emissive: 0x2c1448, emissiveIntensity: 0.8, roughness: 0.6 } );
		const bossMat = new THREE.MeshStandardNodeMaterial( { color: 0x8a2444, emissive: 0x6b1430, emissiveIntensity: 1.2, roughness: 0.45 } );

		const specs = [
			// Hall 1 (2 mobs + 1 boss)
			{ id: 'dr_m1', z: - 18, x: - 4, hp: 70, gold: 40, boss: false, zh: '深界哨卫', en: 'Realm Sentinel' },
			{ id: 'dr_m2', z: - 18, x: 4, hp: 70, gold: 40, boss: false, zh: '深界哨卫', en: 'Realm Sentinel' },
			{ id: 'dr_b1', z: - 28, x: 0, hp: 160, gold: 120, boss: true, asset: 'land/warden.glb', zh: '黑曜石典狱长', en: 'Obsidian Warden' },
			// Hall 2 (2 mobs + 1 boss)
			{ id: 'dr_m3', z: - 50, x: - 4, hp: 85, gold: 45, boss: false, zh: '深渊幽魂', en: 'Abyssal Shade' },
			{ id: 'dr_m4', z: - 50, x: 4, hp: 85, gold: 45, boss: false, zh: '深渊幽魂', en: 'Abyssal Shade' },
			{ id: 'dr_b2', z: - 62, x: 0, hp: 190, gold: 150, boss: true, asset: 'land/wraith.glb', zh: '寒渊怨灵王', en: 'Abyssal Wraith' },
			// Hall 3 (2 mobs + 1 final boss)
			{ id: 'dr_m5', z: - 82, x: - 4, hp: 95, gold: 50, boss: false, zh: '风暴禁卫', en: 'Storm Guard' },
			{ id: 'dr_m6', z: - 82, x: 4, hp: 95, gold: 50, boss: false, zh: '风暴禁卫', en: 'Storm Guard' },
			{ id: 'dr_b3', z: - 94, x: 0, hp: 240, gold: 180, boss: true, asset: 'land/warden.glb', zh: '深界风暴君王', en: 'Storm Sovereign' },
		];

		for ( const sp of specs ) {

			const holder = new THREE.Group();
			const s = sp.boss ? 1.55 : 1.0;
			const mesh = new THREE.Mesh( new THREE.CapsuleGeometry( 0.45 * s, 1.3 * s, 6, 8 ), sp.boss ? bossMat : mobMat );
			mesh.position.y = 1.15 * s;
			holder.add( mesh );
			const wx = DEEP_REALM.x + sp.x;
			const wz = DEEP_REALM.z + sp.z;
			holder.position.set( wx, DEEP_REALM.y, wz );
			this.root.add( holder );

			const foe = {
				id: sp.id,
				zh: sp.zh,
				en: sp.en,
				asset: sp.asset,
				x: wx,
				y: DEEP_REALM.y,
				z: wz,
				homeX: wx,
				homeZ: wz,
				fixedY: true,
				noRespawn: true,
				hp: sp.hp,
				maxHp: sp.hp,
				gold: sp.gold,
				boss: sp.boss,
				radius: sp.boss ? 2.6 : 1.8,
				scale: sp.boss ? 3.2 : 1.9,
				holder,
				fallback: mesh,
				alive: true,
				loaded: false,
				loading: false,
				phase: Math.random() * 6,
				onDefeat: () => this._checkDeepRealmClear(),
			};
			this.realmFoes.push( foe );
			game.land.registerFoe( foe );

		}

	}

	_checkDeepRealmClear() {

		if ( this.realmCleared ) return;
		if ( this.realmFoes.every( ( f ) => ! f.alive ) ) {

			this.realmCleared = true;
			this.game.economy?.addMoney( 1080 );
			this.game.ui.toast( t( 'underground.deepRealmCleared', { gold: 1080 } ), 5000 );
			this.game.bus.emit( 'deepRealm:cleared' );

		}

	}

	enterCavern() {

		this.inCavern = true;
		this.inDeepRealm = false;
		const pl = this.game.player;
		if ( pl ) {

			pl.mode.set( 'onFoot' );
			pl.position.set( CAVERN.x, CAVERN.y + 0.3, CAVERN.z + 22 );
			pl.yaw = Math.PI;

		}

		// refresh ore veins each visit
		for ( const v of this.veins ) {

			v.ready = true;
			v.mesh.visible = true;

		}

		this.game.ui.toast( t( 'underground.enteredCavern' ), 3600 );

	}

	enterDeepRealm() {

		this.inCavern = false;
		this.inDeepRealm = true;
		// reset dungeon cleanly if previously cleared (repeatable!)
		if ( this.realmCleared ) {

			this.realmCleared = false;
			for ( const f of this.realmFoes ) {

				f.alive = true;
				f.hp = f.maxHp;
				f.holder.visible = true;

			}

		}

		const pl = this.game.player;
		if ( pl ) {

			pl.mode.set( 'onFoot' );
			pl.position.set( DEEP_REALM.x, DEEP_REALM.y + 0.3, DEEP_REALM.z + 5 );
			pl.yaw = Math.PI;

		}

		this.game.ui.toast( t( 'underground.enteredDeepRealm' ), 3800 );

	}

	exitToSurface() {

		this.inCavern = false;
		this.inDeepRealm = false;
		const pl = this.game.player;
		if ( pl ) {

			pl.mode.set( 'onFoot' );
			pl.position.set( MINE_ENTRY.x, this.entryY + 0.3, MINE_ENTRY.z + 3 );

		}

		this.game.ui.toast( t( 'underground.exitedMine' ) );

	}

	dispose() {

		this.game?.scene.remove( this.root );

	}

}
