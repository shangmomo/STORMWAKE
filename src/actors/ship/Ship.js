// Player vessel: unified Ship interface supporting both the procedural Coastal
// Sloop and the compressed Dutch Merchantman (ship/dutch-ship.glb), selectable
// at the shipyard without URL flags.
//
// Features:
//   - 4-point wave buoyancy & wind-angle sailing (ShipPhysics)
//   - Animated billowing main & jib sails, spinning ship's wheel, swaying mast pennant
//   - Foaming wake trail behind the hull
//   - Deck stations registered with InteractionSystem: helm, anchor winch, rope
//     ladders (port/starboard for boarding from pier or sea) and broadside cannons
//   - Two AI deckhands who keep watch on deck

import * as THREE from 'three/webgpu';
import { WORLD } from '../../world/WorldLayout.js';
import { SHIP_SPECS, ShipPhysics } from './ShipPhysics.js';
import { t } from '../../core/i18n.js';

const WAKE_COUNT = 48;

function buildProceduralSloop() {

	const group = new THREE.Group();
	const darkOak = new THREE.MeshStandardNodeMaterial( { color: 0x3b2414, roughness: 0.78 } );
	const deckWood = new THREE.MeshStandardNodeMaterial( { color: 0x6b4728, roughness: 0.82 } );
	const trimGold = new THREE.MeshStandardNodeMaterial( { color: 0xc89a42, roughness: 0.35, metalness: 0.6 } );
	const ironMat = new THREE.MeshStandardNodeMaterial( { color: 0x26282c, roughness: 0.45, metalness: 0.8 } );
	const canvasMat = new THREE.MeshStandardNodeMaterial( { color: 0xefe5ce, roughness: 0.88, side: THREE.DoubleSide } );
	const flagMat = new THREE.MeshStandardNodeMaterial( { color: 0x1c1f24, roughness: 0.85, side: THREE.DoubleSide } );

	// sculpted hull: extruded cross-section lofted from stern (-6.2) to pointed bow (+7.2)
	const hullShape = new THREE.Shape();
	hullShape.moveTo( - 2.15, 0.3 );
	hullShape.quadraticCurveTo( - 2.35, - 0.9, - 1.1, - 1.35 );
	hullShape.lineTo( 1.1, - 1.35 );
	hullShape.quadraticCurveTo( 2.35, - 0.9, 2.15, 0.3 );
	hullShape.lineTo( - 2.15, 0.3 );

	// tapered boat hull built by scaling rings along Z
	const rings = [
		[ - 6.0, 0.72, 0.92, 0.3 ],
		[ - 4.0, 0.96, 1.0, 0.05 ],
		[ 0.0, 1.0, 1.0, 0.0 ],
		[ 3.6, 0.84, 1.04, 0.15 ],
		[ 5.8, 0.38, 1.12, 0.38 ],
		[ 7.1, 0.04, 1.18, 0.58 ],
	];
	const profile = [ [ - 2.15, 1.85 ], [ - 2.28, 0.75 ], [ - 1.75, - 0.45 ], [ - 0.85, - 1.15 ], [ 0, - 1.3 ], [ 0.85, - 1.15 ], [ 1.75, - 0.45 ], [ 2.28, 0.75 ], [ 2.15, 1.85 ] ];
	const p = [], idx = [];
	const P = profile.length;
	for ( const [ z, sx, sy, yOff ] of rings ) {

		for ( const [ px, py ] of profile ) p.push( px * sx, py * sy + yOff, z );

	}

	for ( let r = 0; r < rings.length - 1; r ++ ) {

		for ( let i = 0; i < P - 1; i ++ ) {

			const a = r * P + i, b = a + 1, c = a + P, d = c + 1;
			idx.push( a, b, c, b, d, c );

		}

	}

	// transom cap at stern
	const sternCenter = p.length / 3;
	p.push( 0, 0.6, rings[ 0 ][ 0 ] );
	for ( let i = 0; i < P - 1; i ++ ) idx.push( sternCenter, i + 1, i );

	const hullGeo = new THREE.BufferGeometry();
	hullGeo.setAttribute( 'position', new THREE.Float32BufferAttribute( p, 3 ) );
	hullGeo.setIndex( idx );
	hullGeo.computeVertexNormals();
	const hull = new THREE.Mesh( hullGeo, darkOak );
	hull.castShadow = hull.receiveShadow = true;
	group.add( hull );

	// main planked deck + raised quarterdeck at stern
	const deck = new THREE.Mesh( new THREE.BoxGeometry( 3.9, 0.18, 11.2 ), deckWood );
	deck.position.set( 0, 1.56, - 0.2 );
	deck.receiveShadow = true;
	const bowDeck = new THREE.Mesh( new THREE.CylinderGeometry( 0.25, 1.95, 2.4, 6 ), deckWood );
	bowDeck.rotation.x = Math.PI / 2;
	bowDeck.scale.set( 1, 1, 0.08 );
	bowDeck.position.set( 0, 1.62, 5.6 );
	const cabin = new THREE.Mesh( new THREE.BoxGeometry( 3.2, 1.05, 2.8 ), darkOak );
	cabin.position.set( 0, 1.95, - 4.4 );
	cabin.castShadow = cabin.receiveShadow = true;
	group.add( deck, bowDeck, cabin );

	// brass gunwale trim rails (port & starboard)
	for ( const side of [ - 1, 1 ] ) {

		const rail = new THREE.Mesh( new THREE.BoxGeometry( 0.14, 0.28, 10.6 ), trimGold );
		rail.position.set( side * 2.02, 2.02, - 0.3 );
		group.add( rail );
		// rope boarding ladder hanging down the side
		for ( let step = 0; step < 5; step ++ ) {

			const rung = new THREE.Mesh( new THREE.CylinderGeometry( 0.03, 0.03, 0.65, 6 ), deckWood );
			rung.rotation.z = Math.PI / 2;
			rung.position.set( side * 2.24, 1.5 - step * 0.34, 0.8 );
			group.add( rung );

		}

	}

	// bowsprit
	const bowsprit = new THREE.Mesh( new THREE.CylinderGeometry( 0.07, 0.15, 4.6, 8 ), darkOak );
	bowsprit.rotation.x = Math.PI / 2 - 0.22;
	bowsprit.position.set( 0, 2.55, 8.2 );
	bowsprit.castShadow = true;
	group.add( bowsprit );

	// main mast + crow's nest + yardarm
	const mast = new THREE.Mesh( new THREE.CylinderGeometry( 0.12, 0.22, 13.4, 10 ), darkOak );
	mast.position.set( 0, 8.1, 0.8 );
	mast.castShadow = true;
	const nest = new THREE.Mesh( new THREE.CylinderGeometry( 0.68, 0.52, 0.65, 10 ), darkOak );
	nest.position.set( 0, 11.4, 0.8 );
	const yard = new THREE.Mesh( new THREE.CylinderGeometry( 0.07, 0.08, 6.8, 8 ), darkOak );
	yard.rotation.z = Math.PI / 2;
	yard.position.set( 0, 10.2, 1.05 );
	const boom = new THREE.Mesh( new THREE.CylinderGeometry( 0.06, 0.07, 6.6, 8 ), darkOak );
	boom.rotation.z = Math.PI / 2;
	boom.position.set( 0, 3.6, 1.05 );
	group.add( mast, nest, yard, boom );

	// billowing main sail (scales vertically with physics.sail)
	const sailPivot = new THREE.Group();
	sailPivot.position.set( 0, 10.2, 1.15 );
	const sailGeo = new THREE.PlaneGeometry( 6.4, 6.4, 8, 8 );
	const sp = sailGeo.attributes.position;
	for ( let i = 0; i < sp.count; i ++ ) {

		const x = sp.getX( i ) / 3.2, y = sp.getY( i ) / 3.2;
		sp.setZ( i, Math.cos( x * 1.1 ) * Math.cos( y * 1.1 ) * 0.95 ); // curved belly
		sp.setY( i, sp.getY( i ) - 3.2 ); // hang down from the yardarm

	}

	sailGeo.computeVertexNormals();
	const mainSail = new THREE.Mesh( sailGeo, canvasMat );
	mainSail.castShadow = true;
	sailPivot.add( mainSail );
	group.add( sailPivot );

	// triangular jib sail on bowsprit
	const jibGeo = new THREE.BufferGeometry();
	jibGeo.setAttribute( 'position', new THREE.Float32BufferAttribute( [ 0, 10.6, 0.9, 0, 3.0, 9.6, 0, 3.3, 1.6 ], 3 ) );
	jibGeo.computeVertexNormals();
	const jibSail = new THREE.Mesh( jibGeo, canvasMat );
	jibSail.castShadow = true;
	group.add( jibSail );

	// masthead pirate pennant
	const pennant = new THREE.Mesh( new THREE.PlaneGeometry( 1.9, 0.65 ), flagMat );
	pennant.position.set( 0.95, 14.3, 0.8 );
	group.add( pennant );

	// helm wheel pedestal at stern quarterdeck
	const wheelGroup = new THREE.Group();
	wheelGroup.position.set( 0, 2.85, - 3.0 );
	const post = new THREE.Mesh( new THREE.BoxGeometry( 0.36, 0.95, 0.28 ), darkOak );
	post.position.y = - 0.35;
	const wheel = new THREE.Group();
	const rim = new THREE.Mesh( new THREE.TorusGeometry( 0.46, 0.045, 8, 16 ), trimGold );
	wheel.add( rim );
	for ( let i = 0; i < 6; i ++ ) {

		const spoke = new THREE.Mesh( new THREE.CylinderGeometry( 0.02, 0.02, 1.16, 6 ), darkOak );
		spoke.rotation.z = ( i / 6 ) * Math.PI;
		wheel.add( spoke );

	}

	wheel.position.z = - 0.18;
	wheelGroup.add( post, wheel );
	group.add( wheelGroup );

	// anchor winch near the bow
	const winch = new THREE.Mesh( new THREE.CylinderGeometry( 0.24, 0.28, 0.72, 10 ), ironMat );
	winch.position.set( 0, 2.02, 4.1 );
	group.add( winch );

	// port & starboard brass-banded cannons
	for ( const side of [ - 1, 1 ] ) {

		const carriage = new THREE.Mesh( new THREE.BoxGeometry( 0.72, 0.45, 0.62 ), darkOak );
		carriage.position.set( side * 1.48, 1.88, 1.4 );
		const barrel = new THREE.Mesh( new THREE.CylinderGeometry( 0.1, 0.15, 1.35, 10 ), ironMat );
		barrel.rotation.z = side * ( Math.PI / 2 - 0.06 );
		barrel.position.set( side * 1.72, 2.15, 1.4 );
		barrel.castShadow = true;
		group.add( carriage, barrel );

	}

	// warm stern lantern
	const lantern = new THREE.Mesh( new THREE.BoxGeometry( 0.28, 0.42, 0.28 ), new THREE.MeshStandardNodeMaterial( { color: 0xffd088, emissive: 0xff8c22, emissiveIntensity: 2.2 } ) );
	lantern.position.set( 0, 3.15, - 5.8 );
	group.add( lantern );

	return { group, sailPivot, jibSail, wheel, pennant };

}

function buildCrewmate( coatHex ) {

	const g = new THREE.Group();
	const coat = new THREE.MeshStandardNodeMaterial( { color: coatHex, roughness: 0.8 } );
	const skin = new THREE.MeshStandardNodeMaterial( { color: 0xdba782, roughness: 0.7 } );
	const hat = new THREE.MeshStandardNodeMaterial( { color: 0x1b1d22, roughness: 0.85 } );
	const legs = new THREE.Mesh( new THREE.CylinderGeometry( 0.14, 0.16, 0.78, 8 ), hat );
	legs.position.y = 0.39;
	const torso = new THREE.Mesh( new THREE.CylinderGeometry( 0.2, 0.16, 0.66, 8 ), coat );
	torso.position.y = 1.08;
	const head = new THREE.Mesh( new THREE.SphereGeometry( 0.16, 10, 8 ), skin );
	head.position.y = 1.56;
	const cap = new THREE.Mesh( new THREE.CylinderGeometry( 0.24, 0.24, 0.06, 10 ), hat );
	cap.position.y = 1.71;
	g.add( legs, torso, head, cap );
	g.traverse( ( o ) => {

		if ( o.isMesh ) o.castShadow = true;

	} );
	return g;

}

export class Ship {

	constructor() {

		this.root = new THREE.Group();
		this.root.name = 'PlayerShip';
		this.modelRoot = new THREE.Group();
		this.root.add( this.modelRoot );
		this.physics = new ShipPhysics( SHIP_SPECS.sloop, {
			x: WORLD.boatDock.position.x,
			z: WORLD.boatDock.position.z,
			heading: WORLD.boatDock.heading,
		} );
		this.shipClass = 'sloop';
		this.parts = null;
		this.cannonCooldown = 0;
		this.wake = [];
		this._wakeTimer = 0;
		this._m4 = new THREE.Matrix4();
		this._q = new THREE.Quaternion();
		this._p = new THREE.Vector3();
		this._s = new THREE.Vector3();
		this._euler = new THREE.Euler( 0, 0, 0, 'YXZ' );
		this._saveTimer = 0;

	}

	async init( game ) {

		this.game = game;
		game.ship = this;

		// restore saved position / ship class
		const saved = game.save.get( 'ship' );
		if ( saved ) {

			if ( saved.shipClass && SHIP_SPECS[ saved.shipClass ] ) this.shipClass = saved.shipClass;
			if ( Number.isFinite( saved.x ) && Number.isFinite( saved.z ) ) {

				this.physics.x = saved.x;
				this.physics.z = saved.z;
				this.physics.heading = saved.heading ?? 0;

			}

			if ( Number.isFinite( saved.hp ) ) this.physics.hp = saved.hp;

		}

		await this.setShipClass( this.shipClass );
		this._initCrew();
		this._initWake( game.scene );
		this._registerStations( game );
		this._registerCombatTarget( game );

		game.scene.add( this.root );

	}

	async setShipClass( cls ) {

		const spec = SHIP_SPECS[ cls ] || SHIP_SPECS.sloop;
		this.shipClass = spec.id;
		this.physics.setSpec( spec );
		this.modelRoot.clear();
		this.parts = null;

		if ( spec.id === 'dutch' && this.game.assets.has( 'ship/dutch-ship.glb' ) ) {

			try {

				const { scene: hull } = await this.game.assets.instance( 'ship/dutch-ship.glb' );
				const box = new THREE.Box3().setFromObject( hull );
				const size = box.getSize( new THREE.Vector3() );
				const scale = spec.length / Math.max( size.x, size.z );
				hull.scale.setScalar( scale );
				box.setFromObject( hull );
				hull.position.y = - box.min.y - size.y * scale * 0.22;
				this.modelRoot.add( hull );
				this.game.save.set( 'ship.shipClass', 'dutch' );
				return;

			} catch ( e ) {

				console.warn( '[Ship] dutch-ship load failed, using procedural sloop', e );

			}

		}

		this.parts = buildProceduralSloop();
		this.modelRoot.add( this.parts.group );
		this.game.save.set( 'ship.shipClass', spec.id );

	}

	_initCrew() {

		this.crew = [
			{ mesh: buildCrewmate( 0x2a4d69 ), lx: - 1.2, lz: 3.1, phase: 0.4 },
			{ mesh: buildCrewmate( 0x7c342b ), lx: 1.25, lz: - 1.4, phase: 2.1 },
		];
		for ( const c of this.crew ) {

			c.mesh.position.set( c.lx, this.physics.spec.deckY, c.lz );
			this.root.add( c.mesh );

		}

	}

	_initWake( scene ) {

		const geo = new THREE.CircleGeometry( 1.2, 10 );
		geo.rotateX( - Math.PI / 2 );
		const mat = new THREE.MeshBasicNodeMaterial( { color: 0xe6f4fb, transparent: true, opacity: 0.48, depthWrite: false } );
		this.wakeMesh = new THREE.InstancedMesh( geo, mat, WAKE_COUNT );
		this.wakeMesh.count = 0;
		this.wakeMesh.frustumCulled = false;
		this.wakeMesh.renderOrder = 2;
		scene.add( this.wakeMesh );

	}

	_registerStations( game ) {

		const inter = game.interactions;
		if ( ! inter ) return;

		inter.register( 'ship:helm', {
			radius: 3.4,
			priority: 2,
			position: () => this.physics.localToWorld( 0, this.physics.spec.deckY + 0.8, - 3.0 ),
			label: () => t( game.player?.isAtHelm ? 'actions.leaveHelm' : 'actions.takeHelm' ),
			enabled: () => game.player && ( game.player.isOnDeck || game.player.isAtHelm ),
			interact: () => game.player.toggleHelm(),
		} );

		inter.register( 'ship:anchor', {
			radius: 3.0,
			priority: 1,
			position: () => this.physics.localToWorld( 0, this.physics.spec.deckY + 0.6, 4.1 ),
			label: () => t( this.physics.anchored ? 'actions.weighAnchor' : 'actions.dropAnchor' ),
			enabled: () => game.player?.isOnDeck,
			interact: () => this.toggleAnchor(),
		} );

		for ( const side of [ - 1, 1 ] ) {

			inter.register( `ship:ladder:${side}`, {
				radius: 4.5,
				priority: 1,
				position: () => this.physics.localToWorld( side * ( this.physics.spec.beam * 0.5 + 0.3 ), 1.1, 0.8 ),
				label: () => t( 'actions.boardShip' ),
				enabled: () => game.player && ! game.player.isOnDeck && ! game.player.isAtHelm,
				interact: () => game.player.boardShip(),
			} );

			inter.register( `ship:cannon:${side}`, {
				radius: 2.6,
				priority: 1,
				position: () => this.physics.localToWorld( side * 1.5, this.physics.spec.deckY + 0.6, 1.4 ),
				label: () => t( 'actions.fireCannon' ),
				enabled: () => game.player?.isOnDeck,
				interact: () => this.fireBroadside( side ),
			} );

		}

	}

	_registerCombatTarget( game ) {

		game.cannons?.registerTarget( {
			id: 'player-ship',
			team: 'player',
			radius: 5.5,
			position: () => ( { x: this.physics.x, y: this.physics.y + 1.8, z: this.physics.z } ),
			onHit: ( dmg ) => {

				this.physics.hp = Math.max( 0, this.physics.hp - dmg );
				game.bus.emit( 'ship:damaged', this.physics.hp, this.physics.spec.maxHp );
				if ( this.physics.hp <= 0 ) {

					// recover cleanly at the pier dock instead of soft-locking
					this.recoverToDock();

				}

			},
		} );

	}

	toggleAnchor() {

		this.physics.anchored = ! this.physics.anchored;
		this.game.ui.toast( t( this.physics.anchored ? 'ship.anchorDown' : 'ship.anchorUp' ) );
		this.game.bus.emit( 'ship:anchor', this.physics.anchored );

	}

	/** Fire port (-1), starboard (+1) or both (0) broadside cannons. */
	fireBroadside( side = 0 ) {

		if ( this.cannonCooldown > 0 || ! this.game.cannons ) return;
		this.cannonCooldown = 1.6;
		const sides = side === 0 ? [ - 1, 1 ] : [ side ];
		const h = this.physics.heading;
		const rx = Math.cos( h ), rz = - Math.sin( h );
		const dmg = this.game.economy?.stats().cannonDmg || 36;
		for ( const s of sides ) {

			const origin = this.physics.localToWorld( s * 2.1, this.physics.spec.deckY + 0.55, 1.4 );
			const dir = new THREE.Vector3( rx * s, 0.12, rz * s ).normalize();
			this.game.cannons.fire( { origin, dir, speed: 82, damage: dmg, team: 'player' } );

		}

	}

	/** Return the ship to the harbour pier berth with full hull integrity. */
	recoverToDock() {

		this.physics.x = WORLD.boatDock.position.x;
		this.physics.z = WORLD.boatDock.position.z;
		this.physics.heading = WORLD.boatDock.heading;
		this.physics.speed = 0;
		this.physics.sail = 0;
		this.physics.anchored = true;
		this.physics.hp = this.physics.spec.maxHp;

	}

	/** Check if world XZ lies inside the walkable deck rectangle. */
	isPointOnDeck( wx, wz, margin = 0.2 ) {

		const { lx, lz } = this.physics.worldToLocal( wx, wz );
		const hw = this.physics.spec.beam * 0.46 + margin;
		const hl = this.physics.spec.length * 0.44 + margin;
		return Math.abs( lx ) <= hw && Math.abs( lz ) <= hl;

	}

	update( dt, game ) {

		this.cannonCooldown = Math.max( 0, this.cannonCooldown - dt );

		// read helm controls when player is piloting
		let throttle = 0, steer = 0;
		if ( game.player?.isAtHelm && game.state.is( 'playing' ) && ! game.modals.open ) {

			const ax = game.input.axis();
			throttle = ax.y;
			steer = ax.x;
			if ( game.input.pressed( 'jump' ) ) this.toggleAnchor();
			if ( game.input.pressed( 'primary' ) ) this.fireBroadside( 0 );

		}

		this.physics.step( dt, {
			throttle,
			steer,
			wind: game.weather?.wind,
			waterHeight: game.water ? ( x, z ) => game.water.heightAt( x, z ) : null,
			terrainHeight: game.terrain ? ( x, z ) => game.terrain.heightAt( x, z ) : null,
		} );

		// sync 3D transform
		this.root.position.set( this.physics.x, this.physics.y, this.physics.z );
		this._euler.set( - this.physics.pitch, this.physics.heading, this.physics.roll, 'YXZ' );
		this.root.rotation.copy( this._euler );

		// animate procedural sails, wheel, pennant & crew
		if ( this.parts ) {

			const hoist = Math.max( 0.08, Math.abs( this.physics.sail ) );
			this.parts.sailPivot.scale.y += ( hoist - this.parts.sailPivot.scale.y ) * Math.min( 1, dt * 6 );
			this.parts.jibSail.visible = hoist > 0.2;
			this.parts.wheel.rotation.z = - this.physics.rudder * 2.4;
			this.parts.pennant.rotation.y = Math.sin( game.time * 5.2 ) * 0.25;

		}

		for ( const c of this.crew || [] ) {

			c.mesh.rotation.y = Math.sin( game.time * 0.6 + c.phase ) * 0.5;

		}

		this._updateWake( dt, game );

		this._saveTimer += dt;
		if ( this._saveTimer > 6 && game.state.is( 'playing' ) ) {

			this._saveTimer = 0;
			game.save.set( 'ship', {
				shipClass: this.shipClass,
				x: +this.physics.x.toFixed( 2 ),
				z: +this.physics.z.toFixed( 2 ),
				heading: +this.physics.heading.toFixed( 3 ),
				hp: Math.round( this.physics.hp ),
			} );

		}

	}

	_updateWake( dt, game ) {

		const spd = Math.abs( this.physics.speed );
		this._wakeTimer += dt * Math.max( 1, spd * 0.8 );
		if ( spd > 1.2 && this._wakeTimer > 0.16 ) {

			this._wakeTimer = 0;
			const stern = this.physics.localToWorld( ( Math.random() - 0.5 ) * 1.4, 0, - this.physics.spec.length * 0.44 );
			if ( this.wake.length >= WAKE_COUNT ) this.wake.shift();
			this.wake.push( { x: stern.x, z: stern.z, age: 0, life: 4.5, r0: 0.7 + spd * 0.08 } );

		}

		for ( let i = this.wake.length - 1; i >= 0; i -- ) {

			this.wake[ i ].age += dt;
			if ( this.wake[ i ].age >= this.wake[ i ].life ) this.wake.splice( i, 1 );

		}

		const { _m4, _q, _p, _s } = this;
		this.wakeMesh.count = this.wake.length;
		for ( let i = 0; i < this.wake.length; i ++ ) {

			const w = this.wake[ i ];
			const u = w.age / w.life;
			const wy = game.water ? game.water.heightAt( w.x, w.z ) + 0.06 : 0.06;
			const scale = ( w.r0 + u * 3.8 ) * ( 1 - u * 0.35 );
			_p.set( w.x, wy, w.z );
			_s.set( scale, 1, scale );
			_m4.compose( _p, _q, _s );
			this.wakeMesh.setMatrixAt( i, _m4 );

		}

		if ( this.wake.length ) this.wakeMesh.instanceMatrix.needsUpdate = true;

	}

	dispose() {

		this.game?.scene.remove( this.root, this.wakeMesh );

	}

}
