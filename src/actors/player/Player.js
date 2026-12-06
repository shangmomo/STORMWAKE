// Playable pirate captain controller + camera.
//
// Modes (StateMachine):
//   onFoot — walks/sprints/jumps over island terrain & walkable pier/village colliders
//   swim   — buoyant ocean swimming when wading below water surface
//   deck   — walks in ship-local coordinates on the pitching/sailing vessel
//   atHelm — stands at the ship's wheel; W/S/A/D/Space/LMB drive Ship
//
// Press V to cycle camera (3rd-person follow / 1st-person). Main menu smoothly
// orbits the harbour bay until the player clicks "开始航行".

import * as THREE from 'three/webgpu';
import { StateMachine } from '../../core/StateMachine.js';
import { WORLD } from '../../world/WorldLayout.js';
import { t } from '../../core/i18n.js';

const GRAVITY = 22;
const WALK_SPEED = 5.4;
const SPRINT_SPEED = 8.8;
const SWIM_SPEED = 4.2;
const JUMP_SPEED = 7.8;
const CAPSULE_R = 0.38;
const CAPSULE_H = 1.75;

function buildCaptainAvatar() {

	const root = new THREE.Group();
	const coat = new THREE.MeshStandardNodeMaterial( { color: 0x1a3552, roughness: 0.78 } );
	const shirt = new THREE.MeshStandardNodeMaterial( { color: 0xefe6d4, roughness: 0.85 } );
	const leather = new THREE.MeshStandardNodeMaterial( { color: 0x2b1b12, roughness: 0.72 } );
	const gold = new THREE.MeshStandardNodeMaterial( { color: 0xd9a84c, roughness: 0.35, metalness: 0.6 } );
	const skin = new THREE.MeshStandardNodeMaterial( { color: 0xdba782, roughness: 0.72 } );

	// articulated legs
	const legL = new THREE.Mesh( new THREE.CylinderGeometry( 0.085, 0.075, 0.78, 8 ), leather );
	legL.position.set( - 0.12, 0.39, 0 );
	const legR = new THREE.Mesh( new THREE.CylinderGeometry( 0.085, 0.075, 0.78, 8 ), leather );
	legR.position.set( 0.12, 0.39, 0 );

	// torso + belted pirate coat
	const torso = new THREE.Mesh( new THREE.CylinderGeometry( 0.21, 0.17, 0.66, 10 ), coat );
	torso.position.y = 1.08;
	const belt = new THREE.Mesh( new THREE.CylinderGeometry( 0.195, 0.195, 0.1, 10 ), gold );
	belt.position.y = 0.84;
	const collar = new THREE.Mesh( new THREE.CylinderGeometry( 0.14, 0.18, 0.14, 8 ), shirt );
	collar.position.y = 1.38;

	// arms
	const armL = new THREE.Mesh( new THREE.CylinderGeometry( 0.065, 0.055, 0.62, 8 ), coat );
	armL.position.set( - 0.27, 1.06, 0 );
	const armR = new THREE.Mesh( new THREE.CylinderGeometry( 0.065, 0.055, 0.62, 8 ), coat );
	armR.position.set( 0.27, 1.06, 0 );

	// head + tricorn hat
	const head = new THREE.Mesh( new THREE.SphereGeometry( 0.155, 12, 10 ), skin );
	head.position.y = 1.58;
	const brim = new THREE.Mesh( new THREE.CylinderGeometry( 0.32, 0.34, 0.05, 3 ), leather );
	brim.position.y = 1.71;
	brim.rotation.y = Math.PI;
	const crown = new THREE.Mesh( new THREE.CylinderGeometry( 0.14, 0.17, 0.14, 8 ), leather );
	crown.position.y = 1.79;

	root.add( legL, legR, torso, belt, collar, armL, armR, head, brim, crown );
	root.traverse( ( o ) => {

		if ( o.isMesh ) o.castShadow = true;

	} );
	return { root, legL, legR, armL, armR };

}

export class Player {

	constructor() {

		this.position = new THREE.Vector3( WORLD.start.position.x, 4, WORLD.start.position.z );
		this.velocity = new THREE.Vector3();
		this.yaw = WORLD.start.yaw;
		this.pitch = - 0.14;
		this.grounded = false;
		this.deckLocal = new THREE.Vector2( 0, - 1.5 ); // ship-local XZ when on deck
		this.cameraMode = 'third'; // 'third' | 'first'
		this.camDist = 6.2;
		this.walkCycle = 0;
		this._menuAngle = 0;
		this._camTarget = new THREE.Vector3();
		this._camPos = new THREE.Vector3();
		this._dragLook = false;
		this._lastPointer = { x: 0, y: 0 };

	}

	init( game ) {

		this.game = game;
		game.player = this;
		this.mode = new StateMachine( 'player', game.bus );
		this.mode
			.add( 'onFoot', {} )
			.add( 'swim', { enter: () => {

				this.velocity.y = 0;

			} } )
			.add( 'deck', { enter: () => {

				this.velocity.set( 0, 0, 0 );

			} } )
			.add( 'atHelm', { enter: () => {

				this.velocity.set( 0, 0, 0 );
				this.deckLocal.set( 0, - 3.6 );
				if ( this.game.ship ) {

					this.yaw = this.game.ship.physics.heading;
					this.pitch = - 0.18;

				}

			} } )
			.add( 'submarine', { enter: () => {

				this.velocity.set( 0, 0, 0 );

			} } );

		// spawn on the boardwalk looking down the pier, or restore saved position
		const saved = game.save.get( 'player' );
		if ( saved && Number.isFinite( saved.x ) && Number.isFinite( saved.z ) ) {

			this.position.set( saved.x, saved.y ?? 4, saved.z );
			this.yaw = saved.yaw ?? WORLD.start.yaw;

		} else {

			const x = WORLD.start.position.x, z = WORLD.start.position.z;
			const gy = this._groundAt( x, z, 20 );
			this.position.set( x, gy + 0.05, z );

		}

		// optional URL quick-teleport: ?spawn=helm|pier|beach|ship
		const sp = game.qs.get( 'spawn' );
		if ( sp === 'pier' ) {

			this.position.set( WORLD.pier.x, WORLD.pier.deckHeight + 0.05, WORLD.pier.zEnd - 4 );
			this.yaw = 0;

		} else if ( sp === 'beach' ) {

			const y = this._groundAt( - 20, - 55, 20 );
			this.position.set( - 20, y + 0.05, - 55 );
			this.yaw = 0.8;

		}

		this.avatar = buildCaptainAvatar();
		game.scene.add( this.avatar.root );

		this.mode.set( 'onFoot' );
		if ( sp === 'helm' && game.ship ) {

			this.boardShip();
			this.mode.set( 'atHelm' );

		} else if ( sp === 'sub' && game.abyss ) {

			game.abyss.togglePilot();

		} else if ( sp === 'cavern' && game.underground ) {

			game.underground.enterCavern();

		} else if ( sp === 'deep' && game.underground ) {

			game.underground.enterDeepRealm();

		}

		// register cottage door interactions from Village
		if ( game.village?.enterable && game.interactions ) {

			for ( const home of game.village.enterable ) {

				const d = home.door;
				if ( ! d ) continue;
				game.interactions.register( `door:${home.name}`, {
					radius: 2.8,
					position: () => ( { x: d.x, y: d.floorY + 1, z: d.z } ),
					label: () => t( home.open ? 'actions.closeDoor' : 'actions.openDoor' ),
					enabled: () => this.mode.is( 'onFoot' ),
					interact: () => {

						home.open = ! home.open;

					},
				} );

			}

		}

		// drag-to-look fallback when pointer isn't locked (great for trackpads & automated tests)
		const el = game.render.canvas;
		el.addEventListener( 'mousedown', ( e ) => {

			if ( e.button === 2 || ( e.button === 0 && ! game.input.locked && game.state.is( 'playing' ) && ! game.fishing?.equipped ) ) {

				this._dragLook = true;
				this._lastPointer.x = e.clientX;
				this._lastPointer.y = e.clientY;

			}

		} );
		addEventListener( 'mouseup', () => {

			this._dragLook = false;

		} );
		addEventListener( 'mousemove', ( e ) => {

			if ( ! this._dragLook || game.input.locked || ! game.state.is( 'playing' ) || game.modals.open ) return;
			this.yaw -= ( e.clientX - this._lastPointer.x ) * 0.004 * game.input.sensitivity;
			this.pitch = Math.max( - 1.15, Math.min( 1.1, this.pitch - ( e.clientY - this._lastPointer.y ) * 0.004 * game.input.sensitivity ) );
			this._lastPointer.x = e.clientX;
			this._lastPointer.y = e.clientY;

		} );

		this._saveTimer = 0;

	}

	get isOnDeck() {

		return this.mode.is( 'deck' );

	}

	get isAtHelm() {

		return this.mode.is( 'atHelm' );

	}

	get isInSubmarine() {

		return this.mode.is( 'submarine' );

	}

	boardShip() {

		const ship = this.game.ship;
		if ( ! ship ) return;
		this.deckLocal.set( 0, 0.5 );
		this.mode.set( 'deck' );
		const wp = ship.physics.localToWorld( this.deckLocal.x, ship.physics.spec.deckY, this.deckLocal.y );
		this.position.set( wp.x, wp.y, wp.z );

	}

	toggleHelm() {

		if ( this.mode.is( 'atHelm' ) ) this.mode.set( 'deck' );
		else if ( this.mode.is( 'deck' ) ) this.mode.set( 'atHelm' );

	}

	_isUnderground() {

		return !! ( this.game.underground?.inCavern || this.game.underground?.inDeepRealm );

	}

	_groundAt( x, z, maxY ) {

		const cy = this.game.colliders ? this.game.colliders.groundHeightAt( x, z, maxY, 0.15 ) : - Infinity;
		if ( this._isUnderground() ) return Number.isFinite( cy ) ? cy : this.position.y - 10;
		const ty = this.game.terrain ? this.game.terrain.heightAt( x, z ) : 0;
		return Math.max( ty, cy );

	}

	update( dt, game ) {

		if ( game.state.is( 'menu' ) ) {

			this._updateMenuCamera( dt, game );
			this._syncAvatar( dt, 0 );
			return;

		}

		if ( ! game.state.is( 'playing' ) || game.modals.open ) {

			this._syncAvatar( 0, 0 );
			return;

		}

		const { input } = game;

		// mouse look + camera zoom / mode toggle
		this.yaw -= input.look.x * 0.0024;
		this.pitch = Math.max( - 1.2, Math.min( 1.1, this.pitch - input.look.y * 0.0022 ) );
		if ( input.wheel !== 0 ) this.camDist = Math.max( 2.8, Math.min( 26, this.camDist + input.wheel * 0.85 ) );
		if ( input.pressed( 'camera' ) ) this.cameraMode = this.cameraMode === 'third' ? 'first' : 'third';

		let moveSpeed = 0;
		if ( this.mode.is( 'onFoot' ) ) moveSpeed = this._stepOnFoot( dt, game );
		else if ( this.mode.is( 'swim' ) ) moveSpeed = this._stepSwim( dt, game );
		else if ( this.mode.is( 'deck' ) ) moveSpeed = this._stepDeck( dt, game );
		else if ( this.mode.is( 'atHelm' ) ) this._stepAtHelm( game );

		this._syncAvatar( dt, moveSpeed );
		this._updatePlayCamera( dt, game );

		this._saveTimer += dt;
		if ( this._saveTimer > 6 && this.mode.is( 'onFoot' ) ) {

			this._saveTimer = 0;
			game.save.set( 'player', { x: +this.position.x.toFixed( 2 ), y: +this.position.y.toFixed( 2 ), z: +this.position.z.toFixed( 2 ), yaw: +this.yaw.toFixed( 3 ) } );

		}

	}

	_moveVector( input ) {

		const ax = input.axis();
		const len = Math.hypot( ax.x, ax.y );
		if ( len < 1e-4 ) return { x: 0, z: 0, moving: false };
		const nx = ax.x / len, ny = ax.y / len;
		const s = Math.sin( this.yaw ), c = Math.cos( this.yaw );
		// forward = (-sin(yaw), -cos(yaw)) in camera convention? Let forward = (sin(yaw), cos(yaw))!
		return {
			x: s * ny - c * nx,
			z: c * ny + s * nx,
			moving: true,
		};

	}

	_stepOnFoot( dt, game ) {

		const mv = this._moveVector( game.input );
		const spd = game.input.down( 'sprint' ) ? SPRINT_SPEED : WALK_SPEED;
		this.velocity.x = mv.x * spd;
		this.velocity.z = mv.z * spd;
		if ( this.grounded && game.input.pressed( 'jump' ) ) {

			this.velocity.y = JUMP_SPEED;
			this.grounded = false;

		}

		this.velocity.y -= GRAVITY * dt;
		this.position.x += this.velocity.x * dt;
		this.position.y += this.velocity.y * dt;
		this.position.z += this.velocity.z * dt;

		game.colliders?.resolveCapsule( this.position, CAPSULE_R, CAPSULE_H, 0.45 );

		const gy = this._groundAt( this.position.x, this.position.z, this.position.y + 0.6 );
		if ( this.position.y <= gy ) {

			this.position.y = gy;
			this.velocity.y = 0;
			this.grounded = true;

		} else {

			this.grounded = false;

		}

		// transition to swim if wading deep into the ocean (skip when inside subterranean cavern)
		if ( ! this._isUnderground() ) {

			const wy = game.water ? game.water.heightAt( this.position.x, this.position.z ) : 0;
			if ( this.position.y < wy - 1.15 ) this.mode.set( 'swim' );

		}

		return mv.moving ? spd : 0;

	}

	_stepSwim( dt, game ) {

		const mv = this._moveVector( game.input );
		const spd = game.input.down( 'sprint' ) ? SWIM_SPEED * 1.45 : SWIM_SPEED;
		this.position.x += mv.x * spd * dt;
		this.position.z += mv.z * spd * dt;
		const wy = game.water ? game.water.heightAt( this.position.x, this.position.z ) : 0;
		const targetY = wy - 1.15 + ( game.input.down( 'jump' ) ? 0.35 : 0 );
		this.position.y += ( targetY - this.position.y ) * Math.min( 1, dt * 6 );

		const gy = this._groundAt( this.position.x, this.position.z, this.position.y + 0.8 );
		if ( gy > this.position.y ) {

			this.position.y = gy;
			if ( gy > wy - 0.85 ) this.mode.set( 'onFoot' );

		}

		return mv.moving ? spd : 0;

	}

	_stepDeck( dt, game ) {

		const ship = game.ship;
		if ( ! ship ) {

			this.mode.set( 'onFoot' );
			return 0;

		}

		const mv = this._moveVector( game.input );
		const spd = game.input.down( 'sprint' ) ? 5.8 : 3.8;
		const h = ship.physics.heading;
		const s = Math.sin( h ), c = Math.cos( h );
		// transform world movement into ship-local XZ
		const dlx = ( c * mv.x - s * mv.z ) * spd * dt;
		const dlz = ( s * mv.x + c * mv.z ) * spd * dt;
		this.deckLocal.x += dlx;
		this.deckLocal.y += dlz;

		// jumping off the side disembarks cleanly to pier or water
		if ( game.input.pressed( 'jump' ) ) {

			const wp = ship.physics.localToWorld( this.deckLocal.x, ship.physics.spec.deckY + 0.5, this.deckLocal.y );
			this.position.set( wp.x, wp.y, wp.z );
			this.velocity.set( mv.x * 5, 5.5, mv.z * 5 );
			this.mode.set( 'onFoot' );
			return 0;

		}

		const hw = ship.physics.spec.beam * 0.42;
		const hl = ship.physics.spec.length * 0.42;
		this.deckLocal.x = Math.max( - hw, Math.min( hw, this.deckLocal.x ) );
		this.deckLocal.y = Math.max( - hl, Math.min( hl, this.deckLocal.y ) );

		const wp = ship.physics.localToWorld( this.deckLocal.x, ship.physics.spec.deckY, this.deckLocal.y );
		this.position.set( wp.x, wp.y, wp.z );
		return mv.moving ? spd : 0;

	}

	_stepAtHelm( game ) {

		const ship = game.ship;
		if ( ! ship ) return;
		const wp = ship.physics.localToWorld( 0, ship.physics.spec.deckY, - 3.55 );
		this.position.set( wp.x, wp.y, wp.z );

	}

	_syncAvatar( dt, moveSpeed ) {

		const av = this.avatar;
		av.root.visible = ! this.mode.is( 'submarine' ) && ( this.cameraMode === 'third' || this.game.state.is( 'menu' ) );
		av.root.position.copy( this.position );

		if ( this.mode.is( 'atHelm' ) && this.game.ship ) {

			av.root.rotation.y = this.game.ship.physics.heading;

		} else if ( moveSpeed > 0.1 ) {

			av.root.rotation.y = this.yaw;

		}

		if ( moveSpeed > 0.1 ) {

			this.walkCycle += dt * moveSpeed * 1.8;
			const swing = Math.sin( this.walkCycle ) * 0.55;
			av.legL.rotation.x = swing;
			av.legR.rotation.x = - swing;
			av.armL.rotation.x = - swing * 0.7;
			av.armR.rotation.x = swing * 0.7;

		} else {

			av.legL.rotation.x *= 0.85;
			av.legR.rotation.x *= 0.85;
			av.armL.rotation.x *= 0.85;
			av.armR.rotation.x *= 0.85;

		}

	}

	_updateMenuCamera( dt, game ) {

		this._menuAngle += dt * 0.08;
		const cx = 42, cz = - 35;
		const rx = 95, rz = 120;
		const x = cx + Math.cos( this._menuAngle + 0.9 ) * rx;
		const z = cz + Math.sin( this._menuAngle + 0.9 ) * rz;
		game.camera.position.set( x, 24 + Math.sin( this._menuAngle * 1.5 ) * 4, z );
		game.camera.lookAt( 48, 5, - 45 );

	}

	_updatePlayCamera( dt, game ) {

		const cam = game.camera;
		const isHelm = this.mode.is( 'atHelm' );
		const isSub = this.mode.is( 'submarine' );
		const dist = this.cameraMode === 'first' ? 0.01 : isHelm ? Math.max( this.camDist, 15.5 ) : isSub ? Math.max( this.camDist, 13.5 ) : this.camDist;

		if ( isHelm && game.ship ) {

			const sp = game.ship.physics;
			this._camTarget.set( sp.x, sp.y + sp.spec.deckY + 2.2, sp.z );

		} else if ( isSub && game.abyss ) {

			const sb = game.abyss.sub;
			this._camTarget.set( sb.x, sb.y + 1.4, sb.z );

		} else {

			this._camTarget.set( this.position.x, this.position.y + 1.55, this.position.z );

		}

		const cp = Math.cos( this.pitch ), sp = Math.sin( this.pitch );
		const fx = Math.sin( this.yaw ) * cp;
		const fy = sp;
		const fz = Math.cos( this.yaw ) * cp;

		if ( this.cameraMode === 'first' ) {

			cam.position.copy( this._camTarget );
			cam.lookAt( this._camTarget.x + fx, this._camTarget.y + fy, this._camTarget.z + fz );
			return;

		}

		this._camPos.set( this._camTarget.x - fx * dist, this._camTarget.y - fy * dist + 0.6, this._camTarget.z - fz * dist );
		// keep camera out of the ground (skip surface clamp while underground)
		if ( game.terrain && ! this._isUnderground() ) {

			const g = game.terrain.heightAt( this._camPos.x, this._camPos.z ) + 0.5;
			if ( this._camPos.y < g ) this._camPos.y = g;

		}

		cam.position.lerp( this._camPos, Math.min( 1, dt * 14 ) );
		cam.lookAt( this._camTarget );

	}

	dispose() {

		this.game?.scene.remove( this.avatar?.root );

	}

}
