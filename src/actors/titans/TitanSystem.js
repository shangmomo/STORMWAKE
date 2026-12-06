// Sea Titans: all 6 offshore mythic ocean bosses with distance-based lazy GLB
// loading (so 0 MB of titan models download at startup), procedural silhouettes
// as instant fallback, CannonSystem combat, Boss HP HUD bar & Sea Chart markers.

import * as THREE from 'three/webgpu';
import { h } from '../../ui/UIRoot.js';
import { t, getLanguage } from '../../core/i18n.js';

export const TITAN_DEFS = [
	{
		id: 'shark',
		asset: 'titans/shark.glb',
		zh: '深海巨齿鲨', en: 'Megalodon Titan',
		x: - 185, z: 185, patrolR: 55, speed: 0.22,
		scale: 13, radius: 9, hp: 180, bounty: 180,
		color: 0x3b5368, accent: 0xdbe6ee,
	},
	{
		id: 'turtle',
		asset: 'titans/turtle.glb',
		zh: '远古巨龟', en: 'Ancient Sea Turtle',
		x: 205, z: 145, patrolR: 48, speed: 0.14,
		scale: 14, radius: 10, hp: 240, bounty: 220,
		color: 0x385e47, accent: 0x99b882,
	},
	{
		id: 'kraken',
		asset: 'titans/kraken.glb',
		zh: '深渊克拉肯', en: 'Abyssal Kraken',
		x: - 310, z: 340, patrolR: 60, speed: 0.16,
		scale: 18, radius: 12, hp: 320, bounty: 340,
		color: 0x6b283c, accent: 0xff8a70,
	},
	{
		id: 'hydra',
		asset: 'titans/hydra.glb',
		zh: '潮汐九头蛇', en: 'Tide Hydra',
		x: 340, z: 320, patrolR: 65, speed: 0.18,
		scale: 18, radius: 12, hp: 360, bounty: 400,
		color: 0x265e56, accent: 0x62f2c8,
	},
	{
		id: 'leviathan',
		asset: 'titans/leviathan.glb',
		zh: '无尽利维坦', en: 'Abyssal Leviathan',
		x: - 140, z: 540, patrolR: 75, speed: 0.17,
		scale: 22, radius: 14, hp: 460, bounty: 520,
		color: 0x223859, accent: 0x5cc8ff,
	},
	{
		id: 'sea_god',
		asset: 'titans/sea-god.glb',
		zh: '风暴海神', en: 'Tempest Sea God',
		x: 220, z: 580, patrolR: 65, speed: 0.12,
		scale: 24, radius: 15, hp: 560, bounty: 650,
		color: 0x1e4b66, accent: 0xf4c860,
	},
];

function buildProceduralTitan( def ) {

	const g = new THREE.Group();
	const bodyMat = new THREE.MeshStandardNodeMaterial( { color: def.color, roughness: 0.55 } );
	const glowMat = new THREE.MeshStandardNodeMaterial( { color: def.accent, emissive: def.accent, emissiveIntensity: 1.4, roughness: 0.3 } );

	if ( def.id === 'kraken' ) {

		const dome = new THREE.Mesh( new THREE.SphereGeometry( 3.2, 12, 10 ), bodyMat );
		dome.scale.set( 1, 1.35, 1 );
		dome.position.y = 3.2;
		g.add( dome );
		for ( let i = 0; i < 8; i ++ ) {

			const a = ( i / 8 ) * Math.PI * 2;
			const tent = new THREE.Mesh( new THREE.ConeGeometry( 0.7, 7.5, 7 ), bodyMat );
			tent.position.set( Math.cos( a ) * 4.4, 2.2, Math.sin( a ) * 4.4 );
			tent.rotation.z = - Math.cos( a ) * 0.45;
			tent.rotation.x = Math.sin( a ) * 0.45;
			g.add( tent );

		}

	} else if ( def.id === 'sea_god' ) {

		const torso = new THREE.Mesh( new THREE.CylinderGeometry( 2.6, 3.6, 9.5, 10 ), bodyMat );
		torso.position.y = 4.5;
		const head = new THREE.Mesh( new THREE.SphereGeometry( 1.9, 10, 8 ), bodyMat );
		head.position.y = 10.6;
		const crown = new THREE.Mesh( new THREE.TorusGeometry( 1.7, 0.25, 6, 12 ), glowMat );
		crown.rotation.x = Math.PI / 2;
		crown.position.y = 12.2;
		const trident = new THREE.Mesh( new THREE.CylinderGeometry( 0.18, 0.2, 14, 8 ), glowMat );
		trident.position.set( 3.8, 7.5, 1.2 );
		g.add( torso, head, crown, trident );

	} else if ( def.id === 'turtle' ) {

		const shell = new THREE.Mesh( new THREE.SphereGeometry( 4.6, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55 ), bodyMat );
		shell.scale.set( 1.15, 0.72, 1.35 );
		const head = new THREE.Mesh( new THREE.SphereGeometry( 1.5, 10, 8 ), glowMat );
		head.position.set( 0, 1.2, 6.2 );
		g.add( shell, head );

	} else {

		// sleek serpentine / shark / hydra / leviathan silhouette
		const body = new THREE.Mesh( new THREE.CapsuleGeometry( 2.2, 8.5, 6, 10 ), bodyMat );
		body.rotation.x = Math.PI / 2;
		body.position.y = 1.6;
		const fin = new THREE.Mesh( new THREE.ConeGeometry( 1.6, 4.6, 4 ), bodyMat );
		fin.position.set( 0, 4.5, - 0.5 );
		fin.rotation.x = - 0.25;
		const eyeL = new THREE.Mesh( new THREE.SphereGeometry( 0.42, 8, 8 ), glowMat );
		eyeL.position.set( - 1.5, 2.3, 4.6 );
		const eyeR = eyeL.clone();
		eyeR.position.x = 1.5;
		g.add( body, fin, eyeL, eyeR );

	}

	return g;

}

export class TitanSystem {

	constructor() {

		this.root = new THREE.Group();
		this.titans = [];

	}

	init( game ) {

		this.game = game;
		game.titans = this;

		if ( typeof document !== 'undefined' && game.ui?.hud ) {

			this.bossNameEl = h( 'div.sw-boss-name' );
			this.bossFillEl = h( 'div.sw-boss-fill' );
			this.bossBarEl = h( 'div.sw-boss-bar.sw-panel.sw-hidden',
				this.bossNameEl,
				h( 'div.sw-boss-track', this.bossFillEl ) );
			game.ui.hud.append( this.bossBarEl );

		}

		for ( const def of TITAN_DEFS ) {

			const holder = new THREE.Group();
			const fallback = buildProceduralTitan( def );
			holder.add( fallback );
			this.root.add( holder );

			const titan = {
				...def,
				holder,
				fallback,
				loaded: false,
				loading: false,
				angle: Math.random() * Math.PI * 2,
				curX: def.x,
				curZ: def.z,
				hp: def.hp,
				maxHp: def.hp,
				alive: true,
				respawn: 0,
				attackCd: 3.5,
			};
			this.titans.push( titan );

			game.cannons?.registerTarget( {
				id: `titan:${def.id}`,
				team: 'enemy',
				radius: def.radius,
				position: () => ( titan.alive ? { x: titan.curX, y: 2.5, z: titan.curZ } : { x: 0, y: - 9999, z: 0 } ),
				onHit: ( dmg ) => this._damageTitan( titan, dmg ),
			} );

			game.mapMarkers?.push( {
				id: `titan:${def.id}`,
				x: def.x,
				z: def.z,
				color: '#e66357',
				label: getLanguage() === 'zh' ? def.zh : def.en,
			} );

		}

		game.scene.add( this.root );

	}

	_damageTitan( titan, dmg ) {

		if ( ! titan.alive ) return;
		titan.hp = Math.max( 0, titan.hp - dmg );
		this.game.ui.toast( t( 'ship.hit' ), 900 );
		if ( titan.hp <= 0 ) {

			titan.alive = false;
			titan.respawn = 120;
			titan.holder.visible = false;
			this.game.economy?.addMoney( titan.bounty );
			const slain = this.game.save.get( 'systems.titans.slain', [] );
			if ( ! slain.includes( titan.id ) ) this.game.save.set( 'systems.titans.slain', [ ...slain, titan.id ] );
			const zh = getLanguage() === 'zh';
			this.game.ui.toast( t( 'titans.defeated', { name: zh ? titan.zh : titan.en, gold: titan.bounty } ), 4200 );
			this.game.bus.emit( 'titan:defeated', titan.id );

		}

	}

	async _lazyLoadModel( titan ) {

		if ( titan.loaded || titan.loading || ! this.game.assets?.has( titan.asset ) ) return;
		titan.loading = true;
		try {

			const { scene } = await this.game.assets.instance( titan.asset );
			const box = new THREE.Box3().setFromObject( scene );
			const size = box.getSize( new THREE.Vector3() );
			const s = titan.scale / Math.max( 0.01, size.x, size.y, size.z );
			scene.scale.setScalar( s );
			box.setFromObject( scene );
			scene.position.y = - box.min.y - ( box.max.y - box.min.y ) * 0.25;
			titan.holder.remove( titan.fallback );
			titan.holder.add( scene );
			titan.loaded = true;

		} catch {

			// keep procedural silhouette on load failure

		} finally {

			titan.loading = false;

		}

	}

	update( dt, game ) {

		const ref = game.player?.position;
		let engaged = null, bestDist = 155;

		for ( const ti of this.titans ) {

			if ( ! ti.alive ) {

				ti.respawn -= dt;
				if ( ti.respawn <= 0 ) {

					ti.alive = true;
					ti.hp = ti.maxHp;
					ti.holder.visible = true;

				}

				continue;

			}

			ti.angle += dt * ti.speed;
			const nx = ti.x + Math.cos( ti.angle ) * ti.patrolR;
			const nz = ti.z + Math.sin( ti.angle ) * ti.patrolR;
			const heading = Math.atan2( nx - ti.curX, nz - ti.curZ );
			ti.curX = nx;
			ti.curZ = nz;
			const wy = game.water ? game.water.heightAt( ti.curX, ti.curZ ) : 0;
			const bob = Math.sin( game.time * 1.4 + ti.x ) * 0.65;
			ti.holder.position.set( ti.curX, wy + bob, ti.curZ );
			ti.holder.rotation.set( Math.sin( game.time + ti.z ) * 0.06, heading, 0 );

			if ( ! ref ) continue;
			const dist = Math.hypot( ref.x - ti.curX, ref.z - ti.curZ );

			// lazy-load compressed GLB only when player sails within 260 m
			if ( dist < 260 && ! ti.loaded && ! ti.loading ) this._lazyLoadModel( ti );

			if ( dist < bestDist ) {

				bestDist = dist;
				engaged = ti;

			}

			// launch water-bolt attack if player ship sails inside 115 m
			ti.attackCd = Math.max( 0, ti.attackCd - dt );
			const sp = game.ship?.physics;
			if ( sp && ti.attackCd <= 0 && dist < 115 && dist > 18 && game.state.is( 'playing' ) ) {

				ti.attackCd = 4.6;
				const dir = new THREE.Vector3( sp.x - ti.curX, dist * 0.14, sp.z - ti.curZ ).normalize();
				game.cannons?.fire( { origin: { x: ti.curX, y: wy + 4.5, z: ti.curZ }, dir, speed: 62, damage: 18, team: 'enemy' } );

			}

		}

		// update boss bar HUD
		if ( this.bossBarEl ) {

			const show = !! engaged && game.state.is( 'playing' );
			this.bossBarEl.classList.toggle( 'sw-hidden', ! show );
			if ( show ) {

				const zh = getLanguage() === 'zh';
				this.bossNameEl.textContent = `${zh ? engaged.zh : engaged.en}  (${Math.round( engaged.hp )} / ${engaged.maxHp})`;
				this.bossFillEl.style.width = `${Math.max( 0, ( engaged.hp / engaged.maxHp ) * 100 ).toFixed( 1 )}%`;

			}

		}

	}

	dispose() {

		this.game?.scene.remove( this.root );
		this.bossBarEl?.remove();

	}

}
