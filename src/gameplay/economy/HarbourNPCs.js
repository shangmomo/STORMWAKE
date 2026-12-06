// Harbour NPCs, Shipyard & Home Life:
//   - Joe (Fishmonger at pier head/entrance): buys all caught fish for gold
//   - Marta (Shipwright & Tackle Master at boathouse): sells rod/line/reel/hold/
//     cannon upgrades, sells/switches ships (Coastal Sloop <-> Dutch Merchantman),
//     repairs hull & recovers ship to dock
//   - Hero Cottage Hearth: rest to restore health & ship hull, buy 3D home decor
//   - 10 Beach & Island Collectibles (shells, bottles, gold pouches)

import * as THREE from 'three/webgpu';
import { WORLD } from '../../world/WorldLayout.js';
import { UPGRADES, FISH_SPECIES } from '../fishing/FishData.js';
import { HOME_DECOR, SHIP_PRICES } from './Economy.js';
import { h } from '../../ui/UIRoot.js';
import { t, getLanguage } from '../../core/i18n.js';

const COLLECTIBLE_SPOTS = [
	{ id: 'shell_1', x: 30, z: - 52, gold: 22, kind: 'shell' },
	{ id: 'shell_2', x: 8, z: - 48, gold: 25, kind: 'bottle' },
	{ id: 'shell_3', x: - 24, z: - 46, gold: 28, kind: 'shell' },
	{ id: 'shell_4', x: - 58, z: - 44, gold: 32, kind: 'pouch' },
	{ id: 'shell_5', x: 78, z: - 54, gold: 24, kind: 'bottle' },
	{ id: 'shell_6', x: 108, z: - 62, gold: 35, kind: 'pouch' },
	{ id: 'shell_7', x: 42, z: - 96, gold: 30, kind: 'pouch' },
	{ id: 'shell_8', x: 14, z: - 115, gold: 26, kind: 'bottle' },
	{ id: 'shell_9', x: - 92, z: - 55, gold: 40, kind: 'pouch' },
	{ id: 'shell_10', x: 64, z: - 132, gold: 45, kind: 'pouch' },
];

function buildNPCMesh( { coat, vest, hatColor } ) {

	const g = new THREE.Group();
	const coatM = new THREE.MeshStandardNodeMaterial( { color: coat, roughness: 0.78 } );
	const vestM = new THREE.MeshStandardNodeMaterial( { color: vest, roughness: 0.82 } );
	const pantsM = new THREE.MeshStandardNodeMaterial( { color: 0x2a241e, roughness: 0.85 } );
	const skinM = new THREE.MeshStandardNodeMaterial( { color: 0xdca984, roughness: 0.72 } );
	const hatM = new THREE.MeshStandardNodeMaterial( { color: hatColor, roughness: 0.8 } );
	const ringM = new THREE.MeshBasicNodeMaterial( { color: 0xe0b867, transparent: true, opacity: 0.55, side: THREE.DoubleSide } );

	const legs = new THREE.Mesh( new THREE.CylinderGeometry( 0.16, 0.18, 0.82, 8 ), pantsM );
	legs.position.y = 0.41;
	const torso = new THREE.Mesh( new THREE.CylinderGeometry( 0.24, 0.19, 0.68, 10 ), coatM );
	torso.position.y = 1.12;
	const apron = new THREE.Mesh( new THREE.BoxGeometry( 0.34, 0.55, 0.26 ), vestM );
	apron.position.set( 0, 1.0, 0.08 );
	const head = new THREE.Mesh( new THREE.SphereGeometry( 0.165, 12, 10 ), skinM );
	head.position.y = 1.62;
	const brim = new THREE.Mesh( new THREE.CylinderGeometry( 0.3, 0.32, 0.04, 12 ), hatM );
	brim.position.y = 1.76;
	const crown = new THREE.Mesh( new THREE.CylinderGeometry( 0.15, 0.18, 0.16, 10 ), hatM );
	crown.position.y = 1.85;
	const halo = new THREE.Mesh( new THREE.RingGeometry( 0.58, 0.68, 24 ), ringM );
	halo.rotation.x = - Math.PI / 2;
	halo.position.y = 0.05;

	g.add( legs, torso, apron, head, brim, crown, halo );
	g.traverse( ( o ) => {

		if ( o.isMesh && o !== halo ) o.castShadow = true;

	} );
	return g;

}

export class HarbourNPCs {

	constructor() {

		this.root = new THREE.Group();
		this.npcs = [];
		this.collectMeshes = new Map();
		this.decorGroup = new THREE.Group();

	}

	init( game ) {

		this.game = game;
		game.npcs = this;
		this.root.add( this.decorGroup );
		game.scene.add( this.root );

		const ground = ( x, z ) => {

			const ty = game.terrain ? game.terrain.heightAt( x, z ) : 0;
			const cy = game.colliders ? game.colliders.groundHeightAt( x, z, 20, 0.15 ) : - Infinity;
			return Math.max( ty, cy );

		};

		// 1. Joe — Fishmonger right at the pier boardwalk entrance
		const joePos = { x: WORLD.pier.x - 3.0, z: WORLD.pier.zStart - 3.0 };
		joePos.y = ground( joePos.x, joePos.z );
		const joeMesh = buildNPCMesh( { coat: 0x35586c, vest: 0xdccbb0, hatColor: 0x7b5a34 } );
		joeMesh.position.set( joePos.x, joePos.y, joePos.z );
		joeMesh.rotation.y = 0.35;
		this.root.add( joeMesh );
		this.npcs.push( { id: 'joe', mesh: joeMesh, pos: joePos, baseYaw: 0.35 } );

		game.interactions?.register( 'npc:joe', {
			radius: 3.4,
			priority: 2,
			position: () => ( { x: joePos.x, y: joePos.y + 1.2, z: joePos.z } ),
			label: () => t( 'actions.talkJoe' ),
			enabled: () => game.player?.mode.is( 'onFoot' ),
			interact: () => this.openJoeModal(),
		} );

		// 2. Marta — Shipwright & Upgrade Master by the pier/boathouse
		const martaPos = { x: WORLD.pier.x + 5.2, z: WORLD.pier.zStart - 7.5 };
		martaPos.y = ground( martaPos.x, martaPos.z );
		const martaMesh = buildNPCMesh( { coat: 0x6b2f2a, vest: 0x3a281d, hatColor: 0x26211e } );
		martaMesh.position.set( martaPos.x, martaPos.y, martaPos.z );
		martaMesh.rotation.y = - 0.55;
		this.root.add( martaMesh );
		this.npcs.push( { id: 'marta', mesh: martaMesh, pos: martaPos, baseYaw: - 0.55 } );

		game.interactions?.register( 'npc:marta', {
			radius: 3.4,
			priority: 2,
			position: () => ( { x: martaPos.x, y: martaPos.y + 1.2, z: martaPos.z } ),
			label: () => t( 'actions.talkMarta' ),
			enabled: () => game.player?.mode.is( 'onFoot' ),
			interact: () => this.openMartaModal(),
		} );

		// 3. Captain's Cottage Hearth (Hero Cottage porch/interior)
		const heroHome = game.village?.enterable?.[ 0 ];
		const homePos = heroHome?.door
			? { x: heroHome.door.x, y: heroHome.door.floorY, z: heroHome.door.z }
			: { x: 24, y: ground( 24, - 96 ), z: - 96 };
		this.homePos = homePos;

		game.interactions?.register( 'home:hearth', {
			radius: 3.8,
			priority: 1,
			position: () => ( { x: homePos.x, y: homePos.y + 1.1, z: homePos.z - 1.5 } ),
			label: () => t( 'actions.captainHome' ),
			enabled: () => game.player?.mode.is( 'onFoot' ),
			interact: () => this.openHomeModal(),
		} );

		// 4. Beach & Village Collectibles
		this._initCollectibles( game, ground );
		this._rebuildDecor();

		game.bus.on( 'economy:decor', () => this._rebuildDecor() );

	}

	_initCollectibles( game, ground ) {

		const claimed = new Set( game.economy?.collectibles || [] );
		for ( const c of COLLECTIBLE_SPOTS ) {

			if ( claimed.has( c.id ) ) continue;
			const y = Math.max( 0.15, ground( c.x, c.z ) );
			const mat = new THREE.MeshStandardNodeMaterial( {
				color: c.kind === 'pouch' ? 0xd9a441 : c.kind === 'bottle' ? 0x6dc7a8 : 0xf4dec4,
				emissive: 0x5c4218,
				emissiveIntensity: 0.45,
				roughness: 0.35,
				metalness: c.kind === 'pouch' ? 0.5 : 0.15,
			} );
			const geo = c.kind === 'pouch'
				? new THREE.DodecahedronGeometry( 0.24, 0 )
				: c.kind === 'bottle'
					? new THREE.CylinderGeometry( 0.08, 0.12, 0.42, 8 )
					: new THREE.OctahedronGeometry( 0.22, 0 );
			const mesh = new THREE.Mesh( geo, mat );
			mesh.position.set( c.x, y + 0.24, c.z );
			mesh.castShadow = true;
			this.root.add( mesh );
			this.collectMeshes.set( c.id, { mesh, baseY: y + 0.24, spot: c } );

			game.interactions?.register( `collect:${c.id}`, {
				radius: 2.6,
				priority: 2,
				position: () => ( { x: c.x, y: y + 0.3, z: c.z } ),
				label: () => t( 'actions.pickTreasure' ),
				enabled: () => this.collectMeshes.has( c.id ) && game.player?.mode.is( 'onFoot' ),
				interact: () => {

					if ( game.economy?.claimCollectible( c.id, c.gold ) ) {

						this.root.remove( mesh );
						this.collectMeshes.delete( c.id );
						game.interactions?.unregister( `collect:${c.id}` );
						game.ui.toast( t( 'economy.foundTreasure', { gold: c.gold } ) );

					}

				},
			} );

		}

	}

	_rebuildDecor() {

		this.decorGroup.clear();
		const owned = this.game.economy?.decor || [];
		const hp = this.homePos;
		if ( ! hp ) return;
		owned.forEach( ( id, idx ) => {

			const d = HOME_DECOR.find( ( x ) => x.id === id );
			if ( ! d ) return;
			const mesh = new THREE.Mesh(
				new THREE.BoxGeometry( 0.55, 0.55, 0.55 ),
				new THREE.MeshStandardNodeMaterial( { color: d.color, roughness: 0.35, metalness: 0.45, emissive: d.id === 'shipLantern' ? 0xff9a2e : 0x000000, emissiveIntensity: d.id === 'shipLantern' ? 1.8 : 0 } )
			);
			const ang = ( idx / Math.max( 1, owned.length ) ) * Math.PI - Math.PI * 0.5;
			mesh.position.set( hp.x + Math.cos( ang ) * 2.1, hp.y + 0.35, hp.z + 1.6 + Math.sin( ang ) * 0.8 );
			mesh.castShadow = true;
			this.decorGroup.add( mesh );

		} );

	}

	// ---------- Modals ----------

	openJoeModal() {

		const eco = this.game.economy;
		const zh = getLanguage() === 'zh';
		const hold = eco.hold;
		const mult = eco.sellMultiplier();
		const est = Math.round( hold.reduce( ( s, f ) => s + f.value, 0 ) * mult );

		const list = hold.length
			? h( 'div.sw-shop-list', hold.map( ( f ) => {

				const sp = FISH_SPECIES[ f.id ] || FISH_SPECIES.snapper;
				return h( 'div.sw-shop-row',
					h( 'span', { text: `${zh ? sp.zh : sp.en} · ${f.kg.toFixed( 1 )} kg` } ),
					h( 'span.sw-price', { text: `${Math.round( f.value * mult )} G` } ) );

			} ) )
			: h( 'p.sw-muted', { i18n: 'economy.holdEmpty' } );

		const actions = [
			h( 'button.sw-btn', { i18n: 'menu.back', onClick: () => this.game.modals.pop( 'joe' ) } ),
		];
		if ( hold.length ) {

			actions.unshift( h( 'button.sw-btn.primary', {
				text: t( 'economy.sellAllBtn', { gold: est } ),
				onClick: () => {

					const r = eco.sellAllFish();
					this.game.modals.pop( 'joe' );
					this.game.ui.toast( t( 'economy.soldToast', { count: r.count, gold: r.total } ) );

				},
			} ) );

		}

		this.game.ui.openModal( 'joe', [
			h( 'h2.sw-title', { i18n: 'economy.joeTitle' } ),
			h( 'p.sw-muted', { text: t( 'economy.joeGreeting', { kg: eco.holdWeight().toFixed( 1 ), max: eco.holdCapacity(), bonus: Math.round( ( mult - 1 ) * 100 ) } ) } ),
			list,
			h( 'div.sw-modal-actions', actions ),
		] );

	}

	openMartaModal() {

		const eco = this.game.economy;
		const zh = getLanguage() === 'zh';
		const rows = [];

		for ( const [ key, track ] of Object.entries( UPGRADES ) ) {

			const lvl = eco.upgrades[ key ] | 0;
			const cur = track.levels[ lvl ];
			const nxt = eco.nextUpgrade( key );
			const btn = nxt
				? h( 'button.sw-btn.small.primary', {
					text: `${nxt.cost} G`,
					onClick: () => {

						const r = eco.buyUpgrade( key );
						if ( r.ok ) {

							this.game.ui.toast( t( 'economy.upgraded', { name: zh ? nxt.zh : nxt.en } ) );
							this.game.modals.pop( 'marta' );
							this.openMartaModal();

						} else {

							this.game.ui.toast( t( 'economy.notEnoughGold' ) );

						}

					},
				} )
				: h( 'span.sw-tag', { i18n: 'economy.maxed' } );

			rows.push( h( 'div.sw-shop-row',
				h( 'div',
					h( 'div.sw-shop-name', { text: `${zh ? track.zh : track.en}  Lv.${lvl + 1}/${track.levels.length}` } ),
					h( 'div.sw-shop-sub', { text: nxt ? `${zh ? cur.zh : cur.en} → ${zh ? nxt.zh : nxt.en}` : ( zh ? cur.zh : cur.en ) } ) ),
				btn ) );

		}

		// Shipyard section: Sloop & Dutch Merchantman + Repair + Dock recovery
		const shipRows = [ 'sloop', 'dutch' ].map( ( cls ) => {

			const owned = eco.ownsShip( cls );
			const active = this.game.ship?.shipClass === cls;
			const price = SHIP_PRICES[ cls ];
			const label = active ? t( 'economy.activeShip' ) : owned ? t( 'economy.selectShip' ) : `${price} G`;
			const btn = h( `button.sw-btn.small${active ? '.ghost' : '.primary'}`, {
				text: label,
				onClick: async () => {

					if ( active ) return;
					const r = await eco.buyOrSelectShip( cls );
					if ( r.ok ) {

						this.game.ui.toast( t( 'economy.shipSwitched', { name: t( 'ship.' + cls ) } ) );
						this.game.modals.pop( 'marta' );
						this.openMartaModal();

					} else {

						this.game.ui.toast( t( 'economy.notEnoughGold' ) );

					}

				},
			} );
			return h( 'div.sw-shop-row',
				h( 'div',
					h( 'div.sw-shop-name', { text: t( 'ship.' + cls ) } ),
					h( 'div.sw-shop-sub', { text: cls === 'dutch' ? t( 'economy.dutchDesc' ) : t( 'economy.sloopDesc' ) } ) ),
				btn );

		} );

		this.game.ui.openModal( 'marta', [
			h( 'h2.sw-title', { i18n: 'economy.martaTitle' } ),
			h( 'p.sw-muted', { text: t( 'hud.money', { n: eco.money } ) } ),
			h( 'div.sw-section', { i18n: 'economy.upgradesSec' } ),
			h( 'div.sw-shop-list', rows ),
			h( 'div.sw-section', { i18n: 'economy.shipyardSec' } ),
			h( 'div.sw-shop-list', shipRows ),
			h( 'div.sw-modal-actions',
				h( 'button.sw-btn.small', {
					i18n: 'economy.recoverShip',
					onClick: () => {

						this.game.ship?.recoverToDock();
						this.game.ui.toast( t( 'economy.shipRecovered' ) );

					},
				} ),
				h( 'button.sw-btn', { i18n: 'menu.back', onClick: () => this.game.modals.pop( 'marta' ) } ) ),
		] );

	}

	openHomeModal() {

		const eco = this.game.economy;
		const zh = getLanguage() === 'zh';
		const rows = HOME_DECOR.map( ( d ) => {

			const owned = eco.decor.includes( d.id );
			const btn = owned
				? h( 'span.sw-tag', { i18n: 'economy.owned' } )
				: h( 'button.sw-btn.small.primary', {
					text: `${d.cost} G`,
					onClick: () => {

						const r = eco.buyDecor( d.id );
						if ( r.ok ) {

							this.game.ui.toast( t( 'economy.decorBought', { name: zh ? d.zh : d.en } ) );
							this.game.modals.pop( 'home' );
							this.openHomeModal();

						} else {

							this.game.ui.toast( t( 'economy.notEnoughGold' ) );

						}

					},
				} );
			return h( 'div.sw-shop-row',
				h( 'div',
					h( 'div.sw-shop-name', { text: zh ? d.zh : d.en } ),
					h( 'div.sw-shop-sub', { text: t( 'economy.decorBonus', { pct: Math.round( d.bonus * 100 ) } ) } ) ),
				btn );

		} );

		this.game.ui.openModal( 'home', [
			h( 'h2.sw-title', { i18n: 'economy.homeTitle' } ),
			h( 'p.sw-muted', { i18n: 'economy.homeDesc' } ),
			h( 'div.sw-shop-list', rows ),
			h( 'div.sw-modal-actions',
				h( 'button.sw-btn.primary', {
					i18n: 'economy.restBtn',
					onClick: () => {

						eco.setHp( 100 );
						if ( this.game.ship ) this.game.ship.physics.hp = this.game.ship.physics.spec.maxHp;
						this.game.ui.toast( t( 'economy.rested' ) );
						this.game.modals.pop( 'home' );

					},
				} ),
				h( 'button.sw-btn', { i18n: 'menu.back', onClick: () => this.game.modals.pop( 'home' ) } ) ),
		] );

	}

	update( dt, game ) {

		const p = game.player?.position;
		for ( const npc of this.npcs ) {

			if ( p ) {

				const dx = p.x - npc.pos.x, dz = p.z - npc.pos.z;
				const dist = Math.hypot( dx, dz );
				const targetYaw = dist < 8 ? Math.atan2( dx, dz ) : npc.baseYaw;
				let diff = targetYaw - npc.mesh.rotation.y;
				while ( diff > Math.PI ) diff -= Math.PI * 2;
				while ( diff < - Math.PI ) diff += Math.PI * 2;
				npc.mesh.rotation.y += diff * Math.min( 1, dt * 4 );

			}

			npc.mesh.position.y = npc.pos.y + Math.sin( game.time * 2.2 + npc.pos.x ) * 0.015;

		}

		for ( const c of this.collectMeshes.values() ) {

			c.mesh.rotation.y += dt * 1.4;
			c.mesh.position.y = c.baseY + Math.sin( game.time * 2.6 + c.spot.x ) * 0.08;

		}

	}

	dispose() {

		this.game?.scene.remove( this.root );

	}

}
