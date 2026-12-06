// Land Expedition, Island Wildlife, Lighthouse, Corsair Camp, Fossil Valley
// T-Rex Arena & Personal Flintlock/Melee Combat (cleanly replacing V71-V86
// land patches with a single modular, lazy-loaded system).

import * as THREE from 'three/webgpu';
import { t, getLanguage } from '../../core/i18n.js';

export const LAND_SITES = {
	lighthouse: { x: - 165, z: - 85 },
	corsairCamp: { x: - 145, z: - 185 },
	fossilValley: { x: 115, z: - 245 },
};

const WILDLIFE_SPOTS = [
	{ id: 'deer_1', asset: 'land/deer.glb', x: - 48, z: - 150, color: 0x9b7248, scale: 1.8, r: 16, spd: 0.35 },
	{ id: 'fox_1', asset: 'land/fox.glb', x: - 85, z: - 120, color: 0xc9652b, scale: 1.0, r: 12, spd: 0.55 },
	{ id: 'boar_1', asset: 'land/boar.glb', x: 55, z: - 195, color: 0x4c3a2c, scale: 1.25, r: 14, spd: 0.42 },
	{ id: 'bear_1', asset: 'land/bear.glb', x: 20, z: - 235, color: 0x3b2718, scale: 2.3, r: 12, spd: 0.25 },
];

function buildLighthouse() {

	const g = new THREE.Group();
	const white = new THREE.MeshStandardNodeMaterial( { color: 0xefe9dc, roughness: 0.78 } );
	const red = new THREE.MeshStandardNodeMaterial( { color: 0x9e322a, roughness: 0.72 } );
	const iron = new THREE.MeshStandardNodeMaterial( { color: 0x262a30, roughness: 0.45, metalness: 0.7 } );
	const glow = new THREE.MeshBasicNodeMaterial( { color: 0xffe89e } );

	const base = new THREE.Mesh( new THREE.CylinderGeometry( 2.8, 3.6, 8, 12 ), white );
	base.position.y = 4;
	const band = new THREE.Mesh( new THREE.CylinderGeometry( 2.3, 2.8, 6, 12 ), red );
	band.position.y = 11;
	const upper = new THREE.Mesh( new THREE.CylinderGeometry( 1.9, 2.3, 5, 12 ), white );
	upper.position.y = 16.5;
	const gallery = new THREE.Mesh( new THREE.CylinderGeometry( 2.5, 2.5, 0.5, 12 ), iron );
	gallery.position.y = 19.2;
	const lamp = new THREE.Mesh( new THREE.CylinderGeometry( 1.35, 1.35, 2.6, 10 ), glow );
	lamp.position.y = 20.6;
	const cap = new THREE.Mesh( new THREE.ConeGeometry( 1.9, 2.2, 10 ), red );
	cap.position.y = 23.0;

	const beamPivot = new THREE.Group();
	beamPivot.position.y = 20.6;
	const beam = new THREE.Mesh(
		new THREE.ConeGeometry( 7.5, 90, 12, 1, true ),
		new THREE.MeshBasicNodeMaterial( { color: 0xffe49c, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide } )
	);
	beam.rotation.z = Math.PI / 2;
	beam.position.x = 45;
	beamPivot.add( beam );

	g.add( base, band, upper, gallery, lamp, cap, beamPivot );
	g.userData.beamPivot = beamPivot;
	return g;

}

function buildTRexFallback() {

	const g = new THREE.Group();
	const skin = new THREE.MeshStandardNodeMaterial( { color: 0x4c5e3a, roughness: 0.75 } );
	const belly = new THREE.MeshStandardNodeMaterial( { color: 0x8f8a68, roughness: 0.85 } );
	const eye = new THREE.MeshBasicNodeMaterial( { color: 0xffc838 } );

	const body = new THREE.Mesh( new THREE.CapsuleGeometry( 1.75, 4.2, 6, 10 ), skin );
	body.rotation.x = Math.PI / 2 - 0.25;
	body.position.set( 0, 3.8, 0 );
	const tail = new THREE.Mesh( new THREE.ConeGeometry( 1.35, 6.2, 8 ), skin );
	tail.rotation.x = - Math.PI / 2 + 0.18;
	tail.position.set( 0, 3.5, - 4.8 );
	const head = new THREE.Mesh( new THREE.BoxGeometry( 1.65, 1.55, 2.8 ), skin );
	head.position.set( 0, 5.5, 3.7 );
	const jaw = new THREE.Mesh( new THREE.BoxGeometry( 1.4, 0.55, 2.4 ), belly );
	jaw.position.set( 0, 4.65, 3.8 );
	for ( const s of [ - 1, 1 ] ) {

		const leg = new THREE.Mesh( new THREE.CylinderGeometry( 0.55, 0.42, 3.4, 8 ), skin );
		leg.position.set( s * 1.15, 1.7, - 0.2 );
		const e = new THREE.Mesh( new THREE.SphereGeometry( 0.18, 6, 6 ), eye );
		e.position.set( s * 0.82, 5.85, 4.4 );
		g.add( leg, e );

	}

	g.add( body, tail, head, jaw );
	g.traverse( ( o ) => {

		if ( o.isMesh ) o.castShadow = true;

	} );
	return g;

}

function buildCorsairFallback( isBoss ) {

	const g = new THREE.Group();
	const s = isBoss ? 1.25 : 1.0;
	const coat = new THREE.MeshStandardNodeMaterial( { color: isBoss ? 0x6e1f24 : 0x2b2c32, roughness: 0.8 } );
	const skin = new THREE.MeshStandardNodeMaterial( { color: 0xd6a17c, roughness: 0.72 } );
	const body = new THREE.Mesh( new THREE.CylinderGeometry( 0.26 * s, 0.22 * s, 1.25 * s, 8 ), coat );
	body.position.y = 0.7 * s;
	const head = new THREE.Mesh( new THREE.SphereGeometry( 0.18 * s, 8, 8 ), skin );
	head.position.y = 1.5 * s;
	g.add( body, head );
	return g;

}

export class LandAdventure {

	constructor() {

		this.root = new THREE.Group();
		this.foes = [];
		this.wildlife = [];
		this.attackCd = 0;
		this.flashes = [];

	}

	init( game ) {

		this.game = game;
		game.land = this;
		const ground = ( x, z ) => ( game.terrain ? game.terrain.heightAt( x, z ) : 0 );

		// 1. Island Lighthouse
		const lh = LAND_SITES.lighthouse;
		const lhy = ground( lh.x, lh.z );
		this.lighthouse = buildLighthouse();
		this.lighthouse.position.set( lh.x, lhy - 0.5, lh.z );
		this.root.add( this.lighthouse );

		// 2. Corsair Outpost Camp + 3 hostile corsairs
		const cc = LAND_SITES.corsairCamp;
		const ccy = ground( cc.x, cc.z );
		const fire = new THREE.Mesh( new THREE.ConeGeometry( 0.75, 1.4, 8 ), new THREE.MeshBasicNodeMaterial( { color: 0xff8c28 } ) );
		fire.position.set( cc.x, ccy + 0.7, cc.z );
		this.root.add( fire );
		for ( let i = 0; i < 2; i ++ ) {

			const tent = new THREE.Mesh( new THREE.ConeGeometry( 3.2, 3.4, 4 ), new THREE.MeshStandardNodeMaterial( { color: 0x8f7a5a, roughness: 0.9 } ) );
			const tx = cc.x + ( i === 0 ? - 6 : 6 ), tz = cc.z - 5;
			tent.position.set( tx, ground( tx, tz ) + 1.5, tz );
			tent.castShadow = true;
			this.root.add( tent );

		}

		const corsairSpecs = [
			{ id: 'corsair_1', x: cc.x - 4, z: cc.z + 4, hp: 75, gold: 65, boss: false, asset: 'land/corsair-pirate.glb', zh: '海盗哨兵', en: 'Corsair Guard' },
			{ id: 'corsair_2', x: cc.x + 5, z: cc.z + 3, hp: 75, gold: 65, boss: false, asset: 'land/pirate-corsair.glb', zh: '海盗火枪手', en: 'Corsair Gunner' },
			{ id: 'corsair_boss', x: cc.x, z: cc.z - 2, hp: 140, gold: 130, boss: true, asset: 'land/pirate-corsair-boss.glb', zh: '红胡子营地头目', en: 'Corsair Camp Boss' },
		];
		for ( const cs of corsairSpecs ) this._spawnLandFoe( cs, buildCorsairFallback( cs.boss ), ground );

		// 3. Fossil Valley T-Rex Arena + Repeatable Signpost
		const fv = LAND_SITES.fossilValley;
		const fvy = ground( fv.x, fv.z );
		this.rex = this._spawnLandFoe( {
			id: 'fossil_trex',
			x: fv.x,
			z: fv.z,
			hp: 260,
			gold: 280,
			boss: true,
			radius: 4.5,
			scale: 10,
			asset: 'land/trex.glb',
			zh: '化石谷霸王龙',
			en: 'Fossil Valley T-Rex',
		}, buildTRexFallback(), ground );

		// Repeatable signpost at the rim of Fossil Valley
		const signX = fv.x - 16, signZ = fv.z + 18;
		const signY = ground( signX, signZ );
		const signPost = new THREE.Mesh( new THREE.BoxGeometry( 0.35, 2.2, 0.35 ), new THREE.MeshStandardNodeMaterial( { color: 0x6b4728, roughness: 0.85 } ) );
		signPost.position.set( signX, signY + 1.1, signZ );
		const signBoard = new THREE.Mesh( new THREE.BoxGeometry( 1.4, 0.7, 0.12 ), new THREE.MeshStandardNodeMaterial( { color: 0xd4ab5a, roughness: 0.7 } ) );
		signBoard.position.set( signX, signY + 1.9, signZ );
		this.root.add( signPost, signBoard );

		game.interactions?.register( 'land:rexSign', {
			radius: 3.6,
			priority: 2,
			position: () => ( { x: signX, y: signY + 1.4, z: signZ } ),
			label: () => t( 'actions.summonRex' ),
			enabled: () => game.player?.mode.is( 'onFoot' ),
			interact: () => {

				this.rex.alive = true;
				this.rex.hp = this.rex.maxHp;
				this.rex.holder.visible = true;
				this.rex.x = fv.x;
				this.rex.z = fv.z;
				game.ui.toast( t( 'land.rexSummoned' ), 3200 );

			},
		} );

		// 4. Island Wildlife (lazy-loaded on proximity)
		for ( const w of WILDLIFE_SPOTS ) {

			const holder = new THREE.Group();
			const fallback = new THREE.Mesh(
				new THREE.BoxGeometry( w.scale * 0.65, w.scale * 0.55, w.scale ),
				new THREE.MeshStandardNodeMaterial( { color: w.color, roughness: 0.85 } )
			);
			fallback.position.y = w.scale * 0.3;
			fallback.castShadow = true;
			holder.add( fallback );
			this.root.add( holder );
			this.wildlife.push( { ...w, holder, fallback, angle: Math.random() * Math.PI * 2, loaded: false, loading: false } );

		}

		// Sea Chart POI markers
		game.mapMarkers?.push(
			{ id: 'land:lighthouse', x: lh.x, z: lh.z, color: '#ffe082', label: t( 'land.lighthouse' ) },
			{ id: 'land:corsair', x: cc.x, z: cc.z, color: '#ff8a65', label: t( 'land.corsairCamp' ) },
			{ id: 'land:rex', x: fv.x, z: fv.z, color: '#ef5350', label: t( 'land.fossilValley' ) }
		);

		game.scene.add( this.root );

	}

	_spawnLandFoe( spec, fallbackMesh, ground ) {

		const holder = new THREE.Group();
		holder.add( fallbackMesh );
		const y = ground( spec.x, spec.z );
		holder.position.set( spec.x, y, spec.z );
		this.root.add( holder );

		const foe = {
			...spec,
			homeX: spec.x,
			homeZ: spec.z,
			y,
			maxHp: spec.hp,
			radius: spec.radius || 2.1,
			scale: spec.scale || 1.9,
			holder,
			fallback: fallbackMesh,
			alive: true,
			respawn: 0,
			loaded: false,
			loading: false,
			phase: Math.random() * Math.PI * 2,
		};
		this.foes.push( foe );
		return foe;

	}

	/** Register extra land/underground foes (used by UndergroundZone & DeepRealm). */
	registerFoe( foe ) {

		this.foes.push( foe );

	}

	/** Fire personal flintlock / melee strike when on foot without rod equipped. */
	firePersonalWeapon( game ) {

		if ( this.attackCd > 0 ) return false;
		const pl = game.player;
		if ( ! pl || ! pl.mode.is( 'onFoot' ) ) return false;
		this.attackCd = 0.45;

		const fx = Math.sin( pl.yaw ), fz = Math.cos( pl.yaw );
		const ox = pl.position.x, oy = pl.position.y + 1.35, oz = pl.position.z;

		// visual flintlock tracer spark
		const spark = new THREE.Mesh( new THREE.SphereGeometry( 0.18, 6, 6 ), new THREE.MeshBasicNodeMaterial( { color: 0xffd670 } ) );
		spark.position.set( ox + fx * 1.4, oy, oz + fz * 1.4 );
		this.root.add( spark );
		this.flashes.push( { mesh: spark, vx: fx * 42, vz: fz * 42, age: 0 } );

		// hit-scan cone check against all alive land & dungeon foes (range 26 m)
		let hit = null, bestD = 26;
		for ( const f of this.foes ) {

			if ( ! f.alive ) continue;
			const dx = f.x - ox, dz = f.z - oz, dy = ( f.y + 1.2 ) - oy;
			const d = Math.hypot( dx, dz );
			if ( d > bestD || Math.abs( dy ) > 8 ) continue;
			const dot = d > 0.01 ? ( dx * fx + dz * fz ) / d : 1;
			if ( dot > 0.72 || d < f.radius + 1.8 ) {

				bestD = d;
				hit = f;

			}

		}

		if ( hit ) {

			const dmg = 34 + ( game.economy?.upgrades?.cannons || 0 ) * 12;
			this.damageFoe( hit, dmg );
			return true;

		}

		return false;

	}

	damageFoe( foe, dmg ) {

		if ( ! foe.alive ) return;
		foe.hp = Math.max( 0, foe.hp - dmg );
		const zh = getLanguage() === 'zh';
		const name = zh ? foe.zh : foe.en;
		if ( foe.hp <= 0 ) {

			foe.alive = false;
			foe.respawn = foe.noRespawn ? 999999 : 90;
			foe.holder.visible = false;
			if ( foe.gold ) this.game.economy?.addMoney( foe.gold );
			this.game.ui.toast( t( 'land.foeDefeated', { name, gold: foe.gold || 0 } ), 3000 );
			foe.onDefeat?.();

		} else {

			this.game.ui.toast( t( 'land.foeHit', { name, hp: Math.round( foe.hp ), max: foe.maxHp } ), 1100 );

		}

	}

	async _lazyLoad( entity ) {

		if ( entity.loaded || entity.loading || ! entity.asset || ! this.game.assets?.has( entity.asset ) ) return;
		entity.loading = true;
		try {

			const { scene } = await this.game.assets.instance( entity.asset );
			const box = new THREE.Box3().setFromObject( scene );
			const size = box.getSize( new THREE.Vector3() );
			const s = entity.scale / Math.max( 0.01, size.x, size.y, size.z );
			scene.scale.setScalar( s );
			box.setFromObject( scene );
			scene.position.y = - box.min.y;
			entity.holder.remove( entity.fallback );
			entity.holder.add( scene );
			entity.loaded = true;

		} catch { /* keep procedural fallback */ } finally {

			entity.loading = false;

		}

	}

	update( dt, game ) {

		this.attackCd = Math.max( 0, this.attackCd - dt );

		// lighthouse sweeping beam
		if ( this.lighthouse?.userData.beamPivot ) {

			this.lighthouse.userData.beamPivot.rotation.y += dt * 0.45;

		}

		// personal weapon fire when onFoot and rod is stowed
		if ( game.state.is( 'playing' ) && ! game.modals.open && game.player?.mode.is( 'onFoot' ) && ! game.fishing?.equipped ) {

			if ( game.input.pressed( 'primary' ) ) this.firePersonalWeapon( game );

		}

		// update flintlock spark projectiles
		for ( let i = this.flashes.length - 1; i >= 0; i -- ) {

			const fl = this.flashes[ i ];
			fl.age += dt;
			fl.mesh.position.x += fl.vx * dt;
			fl.mesh.position.z += fl.vz * dt;
			if ( fl.age > 0.35 ) {

				this.root.remove( fl.mesh );
				this.flashes.splice( i, 1 );

			}

		}

		const pl = game.player?.position;
		const ground = ( x, z ) => ( game.terrain ? game.terrain.heightAt( x, z ) : 0 );

		// update land & dungeon foes
		for ( const f of this.foes ) {

			if ( ! f.alive ) {

				if ( ! f.noRespawn ) {

					f.respawn -= dt;
					if ( f.respawn <= 0 ) {

						f.alive = true;
						f.hp = f.maxHp;
						f.holder.visible = true;

					}

				}

				continue;

			}

			f.phase += dt * 0.6;
			if ( ! f.fixedY ) {

				f.x = f.homeX + Math.cos( f.phase ) * ( f.boss ? 5.5 : 3.2 );
				f.z = f.homeZ + Math.sin( f.phase ) * ( f.boss ? 5.5 : 3.2 );
				f.y = ground( f.x, f.z );

			}

			f.holder.position.set( f.x, f.y, f.z );
			f.holder.rotation.y = Math.atan2( - Math.sin( f.phase ), Math.cos( f.phase ) );

			if ( pl && Math.hypot( pl.x - f.x, pl.z - f.z ) < 110 ) this._lazyLoad( f );

		}

		// update roaming island wildlife
		for ( const w of this.wildlife ) {

			w.angle += dt * w.spd;
			const nx = w.x + Math.cos( w.angle ) * w.r;
			const nz = w.z + Math.sin( w.angle ) * w.r;
			const ny = ground( nx, nz );
			w.holder.position.set( nx, ny, nz );
			w.holder.rotation.y = Math.atan2( - Math.sin( w.angle ), Math.cos( w.angle ) );
			if ( pl && Math.hypot( pl.x - nx, pl.z - nz ) < 95 ) this._lazyLoad( w );

		}

	}

	dispose() {

		this.game?.scene.remove( this.root );

	}

}
