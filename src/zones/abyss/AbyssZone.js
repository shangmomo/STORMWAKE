// Nautilus Submarine & Abyss Trench Zone (replaces 92 KB AbyssRaid.js):
//   - Brass Nautilus submarine moored west of pier head (42, 34) with lazy-loaded
//     abyss/nautilus.glb + procedural brass hull fallback
//   - Press E to pilot/disembark; W/S thrust, A/D turn, Shift dive, Space ascend,
//     LMB fires acoustic torpedo (can damage Sea Titans & Deep-Sea Demon Whale)
//   - Abyss Trench floor features hydrothermal vents, glowing sea flora & the
//     patrolling Deep-Sea Demon Whale boss (abyss/deepsea-demon-whale.glb)

import * as THREE from 'three/webgpu';
import { WORLD } from '../../world/WorldLayout.js';
import { h } from '../../ui/UIRoot.js';
import { t } from '../../core/i18n.js';

const SUB_DOCK = { x: 42.5, y: - 0.3, z: 33.5, heading: 0.1 };
const WHALE_HOME = { x: 35, y: - 42, z: 215, radius: 75 };

function buildProceduralNautilus() {

	const g = new THREE.Group();
	const brass = new THREE.MeshStandardNodeMaterial( { color: 0x8f6b32, roughness: 0.38, metalness: 0.72 } );
	const iron = new THREE.MeshStandardNodeMaterial( { color: 0x2c343d, roughness: 0.55, metalness: 0.65 } );
	const glass = new THREE.MeshStandardNodeMaterial( { color: 0xffe49c, emissive: 0xffb338, emissiveIntensity: 1.6, roughness: 0.15 } );

	const hull = new THREE.Mesh( new THREE.CapsuleGeometry( 1.65, 6.2, 8, 14 ), iron );
	hull.rotation.x = Math.PI / 2;
	const band1 = new THREE.Mesh( new THREE.TorusGeometry( 1.7, 0.1, 8, 18 ), brass );
	band1.position.z = 1.6;
	const band2 = band1.clone();
	band2.position.z = - 1.6;
	const tower = new THREE.Mesh( new THREE.CylinderGeometry( 0.85, 1.05, 1.7, 12 ), brass );
	tower.position.set( 0, 1.65, 0.5 );
	const dome = new THREE.Mesh( new THREE.SphereGeometry( 0.86, 12, 8 ), glass );
	dome.position.set( 0, 0.25, 4.35 );
	const finL = new THREE.Mesh( new THREE.BoxGeometry( 2.6, 0.12, 1.4 ), brass );
	finL.position.set( 0, - 0.15, 0.6 );
	const prop = new THREE.Mesh( new THREE.BoxGeometry( 1.6, 0.22, 0.14 ), brass );
	prop.position.set( 0, 0, - 4.9 );
	g.add( hull, band1, band2, tower, dome, finL, prop );
	g.userData.prop = prop;
	return g;

}

function buildDemonWhaleFallback() {

	const g = new THREE.Group();
	const mat = new THREE.MeshStandardNodeMaterial( { color: 0x1a1e30, emissive: 0x351c52, emissiveIntensity: 0.6, roughness: 0.45 } );
	const glow = new THREE.MeshBasicNodeMaterial( { color: 0x7ef2ff } );
	const body = new THREE.Mesh( new THREE.CapsuleGeometry( 3.4, 14, 8, 12 ), mat );
	body.rotation.x = Math.PI / 2;
	const tail = new THREE.Mesh( new THREE.BoxGeometry( 8.5, 0.6, 3.2 ), mat );
	tail.position.z = - 10;
	const eyeL = new THREE.Mesh( new THREE.SphereGeometry( 0.55, 8, 8 ), glow );
	eyeL.position.set( - 2.6, 0.8, 7.2 );
	const eyeR = eyeL.clone();
	eyeR.position.x = 2.6;
	g.add( body, tail, eyeL, eyeR );
	return g;

}

export class AbyssZone {

	constructor() {

		this.root = new THREE.Group();
		this.sub = {
			x: SUB_DOCK.x,
			y: SUB_DOCK.y,
			z: SUB_DOCK.z,
			heading: SUB_DOCK.heading,
			speed: 0,
			depthVel: 0,
			hp: 150,
			maxHp: 150,
			piloted: false,
			torpedoCd: 0,
			modelLoaded: false,
		};
		this.whale = {
			x: WHALE_HOME.x,
			y: WHALE_HOME.y,
			z: WHALE_HOME.z,
			angle: 0,
			hp: 420,
			maxHp: 420,
			alive: true,
			respawn: 0,
			loaded: false,
		};

	}

	init( game ) {

		this.game = game;
		game.abyss = this;

		// Nautilus submarine
		this.subRoot = new THREE.Group();
		this.subFallback = buildProceduralNautilus();
		this.subRoot.add( this.subFallback );
		this.subRoot.position.set( this.sub.x, this.sub.y, this.sub.z );
		this.root.add( this.subRoot );

		// Abyssal hydrothermal vents & bioluminescent beacons along deep trench floor
		const ventMat = new THREE.MeshStandardNodeMaterial( { color: 0x1d252c, roughness: 0.9 } );
		const glowMat = new THREE.MeshBasicNodeMaterial( { color: 0x38e2ff } );
		for ( let i = 0; i < 14; i ++ ) {

			const a = ( i / 14 ) * Math.PI * 2;
			const r = 38 + ( i % 3 ) * 32;
			const vx = WHALE_HOME.x + Math.cos( a ) * r;
			const vz = WHALE_HOME.z + Math.sin( a ) * r;
			const gy = game.terrain ? Math.min( - 18, game.terrain.heightAt( vx, vz ) ) : - 46;
			const chimney = new THREE.Mesh( new THREE.CylinderGeometry( 1.1, 2.4, 7.5, 8 ), ventMat );
			chimney.position.set( vx, gy + 3.5, vz );
			const orb = new THREE.Mesh( new THREE.SphereGeometry( 0.65, 8, 8 ), glowMat );
			orb.position.set( vx, gy + 8.0, vz );
			this.root.add( chimney, orb );

		}

		// Deep-Sea Demon Whale boss
		this.whaleRoot = new THREE.Group();
		this.whaleFallback = buildDemonWhaleFallback();
		this.whaleRoot.add( this.whaleFallback );
		this.root.add( this.whaleRoot );

		game.cannons?.registerTarget( {
			id: 'abyss:demon-whale',
			team: 'enemy',
			radius: 13,
			position: () => ( this.whale.alive ? { x: this.whale.x, y: this.whale.y, z: this.whale.z } : { x: 0, y: - 9999, z: 0 } ),
			onHit: ( dmg ) => {

				if ( ! this.whale.alive ) return;
				this.whale.hp = Math.max( 0, this.whale.hp - dmg );
				game.ui.toast( t( 'abyss.torpedoHit', { hp: Math.round( this.whale.hp ) } ), 1200 );
				if ( this.whale.hp <= 0 ) {

					this.whale.alive = false;
					this.whale.respawn = 120;
					this.whaleRoot.visible = false;
					game.economy?.addMoney( 580 );
					game.ui.toast( t( 'abyss.whaleSlain', { gold: 580 } ), 4400 );
					game.bus.emit( 'abyss:whaleSlain' );

				}

			},
		} );

		// Board / disembark Nautilus via InteractionSystem
		game.interactions?.register( 'abyss:sub', {
			radius: 5.5,
			priority: 2,
			position: () => ( { x: this.sub.x, y: this.sub.y + 1.6, z: this.sub.z } ),
			label: () => t( this.sub.piloted ? 'actions.leaveSub' : 'actions.boardSub' ),
			enabled: () => game.player && ! game.player.isAtHelm,
			interact: () => this.togglePilot(),
		} );

		// Submarine HUD card
		if ( typeof document !== 'undefined' && game.ui?.hud ) {

			this.depthEl = h( 'div.sw-sail-speed' );
			this.sonarEl = h( 'div.sw-sail-pct' );
			this.pressureEl = h( 'div.sw-sail-hull' );
			this.subCard = h( 'div.sw-ship-card.sw-panel.sw-hidden', this.depthEl, this.sonarEl, this.pressureEl );
			game.ui.hud.append( this.subCard );

		}

		game.mapMarkers?.push( {
			id: 'abyss:trench',
			x: WHALE_HOME.x,
			z: WHALE_HOME.z,
			color: '#52c8ff',
			label: t( 'abyss.trenchMarker' ),
		} );

		game.scene.add( this.root );

	}

	togglePilot() {

		const pl = this.game.player;
		if ( ! pl ) return;
		if ( this.sub.piloted ) {

			if ( this.sub.y < - 4 ) {

				this.game.ui.toast( t( 'abyss.surfaceFirst' ) );
				return;

			}

			this.sub.piloted = false;
			pl.position.set( this.sub.x, Math.max( 0.5, this.sub.y + 2.2 ), this.sub.z );
			pl.mode.set( 'swim' );
			this.game.ui.toast( t( 'abyss.exitedSub' ) );

		} else {

			this.sub.piloted = true;
			pl.mode.set( 'submarine' );
			pl.yaw = this.sub.heading;
			this.game.ui.toast( t( 'abyss.enteredSub' ), 3600 );
			this._lazyLoadSub();

		}

	}

	async _lazyLoadSub() {

		if ( this.sub.modelLoaded || ! this.game.assets?.has( 'abyss/nautilus.glb' ) ) return;
		this.sub.modelLoaded = true;
		try {

			const { scene } = await this.game.assets.instance( 'abyss/nautilus.glb' );
			const box = new THREE.Box3().setFromObject( scene );
			const size = box.getSize( new THREE.Vector3() );
			scene.scale.setScalar( 11 / Math.max( 0.01, size.x, size.z ) );
			this.subRoot.remove( this.subFallback );
			this.subRoot.add( scene );

		} catch { /* keep procedural brass nautilus */ }

	}

	async _lazyLoadWhale() {

		if ( this.whale.loaded || ! this.game.assets?.has( 'abyss/deepsea-demon-whale.glb' ) ) return;
		this.whale.loaded = true;
		try {

			const { scene } = await this.game.assets.instance( 'abyss/deepsea-demon-whale.glb' );
			const box = new THREE.Box3().setFromObject( scene );
			const size = box.getSize( new THREE.Vector3() );
			scene.scale.setScalar( 24 / Math.max( 0.01, size.x, size.z ) );
			this.whaleRoot.remove( this.whaleFallback );
			this.whaleRoot.add( scene );

		} catch { /* keep procedural whale */ }

	}

	fireTorpedo() {

		if ( this.sub.torpedoCd > 0 || ! this.game.cannons ) return;
		this.sub.torpedoCd = 1.25;
		const h = this.sub.heading;
		const dir = new THREE.Vector3( Math.sin( h ), 0, Math.cos( h ) ).normalize();
		const origin = { x: this.sub.x + dir.x * 5.2, y: this.sub.y, z: this.sub.z + dir.z * 5.2 };
		this.game.cannons.fire( { origin, dir, speed: 64, damage: 55, team: 'player' } );

	}

	update( dt, game ) {

		const s = this.sub;
		s.torpedoCd = Math.max( 0, s.torpedoCd - dt );

		if ( s.piloted && game.state.is( 'playing' ) && ! game.modals.open ) {

			const ax = game.input.axis();
			s.heading -= ax.x * 1.15 * dt;
			const targetSpd = ax.y * 14.5;
			s.speed += ( targetSpd - s.speed ) * Math.min( 1, dt * 3.5 );
			const diveInput = ( game.input.down( 'jump' ) ? 1 : 0 ) - ( game.input.down( 'sprint' ) ? 1 : 0 );
			s.depthVel += ( diveInput * 7.5 - s.depthVel ) * Math.min( 1, dt * 4 );

			const nx = s.x + Math.sin( s.heading ) * s.speed * dt;
			const nz = s.z + Math.cos( s.heading ) * s.speed * dt;
			const seabed = game.terrain ? game.terrain.heightAt( nx, nz ) : - 120;
			const ny = Math.min( - 0.25, Math.max( Math.max( - 165, seabed + 2.5 ), s.y + s.depthVel * dt ) );

			// prevent ramming dry land
			if ( seabed < ny - 1.2 ) {

				s.x = nx;
				s.z = nz;

			} else {

				s.speed *= 0.2;

			}

			s.y = ny;

			if ( game.input.pressed( 'primary' ) ) this.fireTorpedo();
			if ( game.player ) game.player.position.set( s.x, s.y + 1.4, s.z );

		} else {

			s.speed *= Math.exp( - dt * 2.5 );
			if ( s.y > - 1.5 ) {

				const wy = game.water ? game.water.heightAt( s.x, s.z ) : 0;
				s.y = wy - 0.35;

			}

		}

		this.subRoot.position.set( s.x, s.y, s.z );
		this.subRoot.rotation.set( - s.depthVel * 0.03, s.heading, 0, 'YXZ' );
		if ( this.subFallback.userData.prop ) this.subFallback.userData.prop.rotation.z += dt * ( 2 + Math.abs( s.speed ) * 1.4 );

		// Demon Whale patrol
		const w = this.whale;
		if ( ! w.alive ) {

			w.respawn -= dt;
			if ( w.respawn <= 0 ) {

				w.alive = true;
				w.hp = w.maxHp;
				this.whaleRoot.visible = true;

			}

		} else {

			w.angle += dt * 0.14;
			const nx = WHALE_HOME.x + Math.cos( w.angle ) * WHALE_HOME.radius;
			const nz = WHALE_HOME.z + Math.sin( w.angle ) * WHALE_HOME.radius;
			const hd = Math.atan2( nx - w.x, nz - w.z );
			w.x = nx;
			w.z = nz;
			w.y = WHALE_HOME.y + Math.sin( game.time * 0.7 ) * 6;
			this.whaleRoot.position.set( w.x, w.y, w.z );
			this.whaleRoot.rotation.set( 0, hd, 0 );

			if ( Math.hypot( s.x - w.x, s.z - w.z ) < 180 ) this._lazyLoadWhale();

		}

		// Submarine HUD
		if ( this.subCard ) {

			const show = s.piloted && game.state.is( 'playing' );
			this.subCard.classList.toggle( 'sw-hidden', ! show );
			if ( show ) {

				const depth = Math.max( 0, - s.y );
				const dWhale = Math.round( Math.hypot( s.x - w.x, s.y - w.y, s.z - w.z ) );
				this.depthEl.textContent = t( 'abyss.depth', { m: depth.toFixed( 1 ) } );
				this.sonarEl.textContent = w.alive ? t( 'abyss.sonar', { m: dWhale } ) : t( 'abyss.sonarClear' );
				this.pressureEl.textContent = t( depth > 110 ? 'abyss.pressureHigh' : 'abyss.pressureOk' );

			}

		}

	}

	dispose() {

		this.game?.scene.remove( this.root );
		this.subCard?.remove();

	}

}
