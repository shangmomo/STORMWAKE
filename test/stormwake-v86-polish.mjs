import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Group, Vector3, Quaternion } from '../src/engine/index.js';
import { parseGLB } from '../src/engine/loaders/GLTF.js';
import { UNDERGROUND_SPECS, assignUndergroundActions, loadUndergroundActor, syncUndergroundRig } from '../src/land/UndergroundRigsV86.js';
import { Input } from '../src/core/Input.js';
import { Colliders } from '../src/world/Colliders.js';
import { TerrainData } from '../src/world/TerrainData.js';
import { PERSONAL_WEAPONS } from '../src/land/PersonalWeapons.js';
import { LandAdventure } from '../src/land/LandAdventure.js';
import { REX, newRex, advanceRex } from '../src/land/RexBrain.js';
import { RexEncounter, REX_REPLAY } from '../src/land/RexEncounter.js';
import { DeepRealmV86 } from '../src/land/DeepRealmV86.js';
import { buildExpeditionCave } from '../src/land/ExpeditionSites.js';
import { LandInteractionDirector } from '../src/land/LandInteractionDirector.js';
import { GameState } from '../src/game/GameState.js';
import { Player } from '../src/player/Player.js';
import { AbyssHatchV83, canOpenHatch } from '../src/oceanhunt/AbyssHatchV83.js';
import { newPressure } from '../src/oceanhunt/PressureSystemsV80.js';
import { lakeCastStart } from '../src/game/LakeFishingV85.js';
import { DEEP_LAKE } from '../src/land/UndergroundHallV84.js';
import { MineLiftV81, LIFT } from '../src/land/MineLiftV81.js';
import { TOOL_SLOTS, routeFrameMenus } from '../src/core/ControlPolicy.js';

function makeInputFixture() {
	const events = {};
	const target = name => ( { addEventListener: ( k, fn ) => ( events[ name + ':' + k ] ??= [] ).push( fn ) } );
	globalThis.window = target( 'w' );
	globalThis.document = { ...target( 'd' ), body: { dataset: {}, append() {} }, createElement: () => ( { addEventListener() {}, setAttribute() {}, blur() {} } ) };
	const i = new Input( target( 'c' ) );
	const fire = ( name, e = {} ) => { for ( const fn of events[ name ] || [] ) fn( { target: { tagName: 'DIV' }, preventDefault() {}, ...e } ); };
	return { i, fire, press: ( code, other = {} ) => fire( 'w:keydown', { code, ...other } ), release: code => fire( 'w:keyup', { code } ) };
}

test( 'Stage 1: same weapon key toggles draw/sheathe, 3rd weapon renamed, 0 key stows', () => {
	assert.equal( PERSONAL_WEAPONS.rod.name, '潮钩战杆' );
	assert.equal( TOOL_SLOTS.Digit0, 'hands' );
	assert.equal( TOOL_SLOTS.Numpad0, 'hands' );
	const { i } = makeInputFixture();
	delete globalThis.document;
	const app = { input: i, player: { mode: 'walk', position: new Vector3(), getViewDir: v => v.set( 0, 0, -1 ) }, sound: { combatSound() {} } };
	const land = Object.create( LandAdventure.prototype );
	Object.assign( land, { app, stance: false, weaponId: 'cutlass', attackCooldown: 0, drawProgress: 0, _message() {}, _emitCombatAction() {} } );
	assert.equal( land.selectWeapon( 'cutlass' ), true );
	assert.equal( land.stance, true );
	// Pressing the same weapon key while armed and idle sheathes it.
	assert.equal( land.selectWeapon( 'cutlass' ), true );
	assert.equal( land.stance, false );
	// Switching to a different weapon draws & switches cleanly.
	assert.equal( land.selectWeapon( 'polearm' ), true );
	assert.equal( land.stance, true );
	assert.equal( land.weaponId, 'polearm' );
	assert.equal( land.selectWeapon( 'rod' ), true );
	assert.equal( land.stance, true );
	assert.equal( land.weaponId, 'rod' );
	assert.equal( land.sheathe(), true );
	assert.equal( land.stance, false );
} );

test( 'Stage 1: armed E auto-sheathes on DeepRealm portal and Rex replay sign', () => {
	const t = new TerrainData(), scene = new Group(), c = new Colliders();
	const input = { enabled: true, down: () => false, hit: () => false, consume: () => false, consumeLook: () => ( { x: 0, y: 0 } ), resetPhysicalState() {} };
	const query = { allocate: () => 0, setPoint() {}, cpuValid: false };
	buildExpeditionCave( scene, t, c );
	const p = new Player( { camera: { position: new Vector3(), quaternion: new Quaternion() }, input, terrain: t, colliders: c, query, boat: { model: {}, toWorld: ( _, v ) => v.set( 0, 0, 0 ) } } );
	const w = new GameState( null );
	const app = { scene, terrainData: t, colliders: c, player: p, input, game: { state: w }, qs: new URLSearchParams() };
	const a = { app, hp: 100, stance: true, battleTimer: 0, pendingStrike: null, sheathe() { this.stance = false; return true; }, _message() {}, _takeDamage() {} };
	app.landAdventure = a;
	const realm = new DeepRealmV86( a );
	p.position.copy( realm.entry ); p.grounded = true;
	const dir = new LandInteractionDirector();
	dir.beginFrame();
	realm.register( dir, p );
	assert.ok( dir.dispatch( { consume: () => true }, p ), 'armed player can enter DeepRealm via E' );
	assert.equal( realm.active, true );
	assert.equal( a.stance, false, 'weapon auto-sheathed on portal entry' );
	realm.detach();

	a.stance = true;
	const rex = Object.create( RexEncounter.prototype );
	const e = newRex(); e.dead = true; e.hp = 0;
	Object.assign( rex, { a, app, e, status: 'ready', root: new Group(), cylinders: [], rig: { play() {} }, clips: { idle: 'idle' } } );
	p.position.set( REX_REPLAY.x, t.heightAt( REX_REPLAY.x, REX_REPLAY.z ), REX_REPLAY.z );
	dir.beginFrame();
	rex.registerRepeat( dir, p );
	assert.ok( dir.dispatch( { consume: () => true }, p ), 'armed player can restart Rex via E' );
	assert.equal( rex.e.dead, false );
	assert.equal( a.stance, false, 'weapon auto-sheathed on Rex restart' );
} );

test( 'Stage 1: perfect parry negates damage & restores stamina; Rex does not flee at 2.8m cutlass reach', () => {
	const app = {
		input: { rightDown: true, enabled: true },
		player: { position: new Vector3(), velocity: new Vector3() },
		camera: { quaternion: new Quaternion() },
		sound: { combatSound() {} },
	};
	const land = Object.create( LandAdventure.prototype );
	Object.assign( land, {
		app, time: 10, stance: true, hp: 100, stamina: 60, guardPressedAt: 9.88,
		invulnerableTimer: 0, dodgeTimer: 0, combatFX: { spawn() {} }, _message() {},
	} );
	assert.equal( land._takeDamage( 30 ), false, 'perfect parry negates hit' );
	assert.equal( land.hp, 100 );
	assert.equal( land.stamina, 74 );

	const rex = newRex();
	// Player standing at 2.8m (inside cutlass reach 3.15m) straight in front of Rex.
	const target = { x: REX.home.x, z: REX.home.z + 2.8 };
	for ( let i = 0; i < 60; i ++ ) advanceRex( rex, target, 0.02 );
	assert.ok( Math.abs( rex.yaw ) < 0.5, `Rex should keep facing player at 2.8m, got yaw=${ rex.yaw }` );
} );

test( 'Stage 2-3: Space closes catch card; finished victory airlock unlocks even with 0 parts; shallow underground lake cast works; MineLift smart docked hint', () => {
	const { i, press } = makeInputFixture();
	let dismissed = 0;
	const app = { input: i, player: { mode: 'walk' }, game: { hud: { catchOpen: true }, endLanding() { dismissed ++; this.hud.catchOpen = false; } } };
	routeFrameMenus( app );
	press( 'Space' );
	routeFrameMenus( app );
	assert.equal( dismissed, 1, 'Space dismisses catch card' );

	const pressure = newPressure();
	pressure.sections[ 1 ].hp = 260; // below 410 after tough boss fight
	const raid = {
		active: true, finished: true, parts: 0, networkRaid: false, app: {},
		cameraMode: 'interior', interior: { p: { x: 0, z: 0 }, station: null },
		pressure, pos: new Vector3( 0, -15, 0 ), speed: 0, diveVelocity: 0, pitch: 0, subRoll: 0,
	};
	assert.equal( canOpenHatch( raid ), true, 'victory hatch does not soft-lock when 0 parts remain' );

	const terrain = { heightAt: () => DEEP_LAKE.surface - 0.65 };
	assert.equal( lakeCastStart( terrain, { x: DEEP_LAKE.x + DEEP_LAKE.rx * 0.9, y: DEEP_LAKE.surface + 1.0, z: DEEP_LAKE.z } ), true, 'wading 0.65m into underground lake still counts as lakeCastStart' );

	const lift = new MineLiftV81( new Group(), new Colliders() );
	const dir = new LandInteractionDirector();
	dir.beginFrame();
	const p = { mode: 'walk', position: lift.lower.clone(), getViewDir: v => v.set( 0, 0, -1 ) };
	lift.register( dir, p, { app: {}, _message() {} } );
	assert.match( dir.select().label, /已在本层/, 'docked lower lift shows already-here prompt instead of call' );
	delete globalThis.document;
	delete globalThis.window;
} );

test( 'Underground CC0 GLB models parse cleanly with single skin and mapped actions', async () => {
	delete globalThis.document;
	delete globalThis.window;
	const dir = path.resolve( 'public/models/underground' );
	const manifest = JSON.parse( fs.readFileSync( path.join( dir, 'manifest.json' ), 'utf8' ) );
	assert.deepEqual( Object.keys( manifest.actors ).sort(), [ 'corsair', 'golem', 'lurker', 'scorpion', 'sentinel', 'serpent', 'skeleton', 'spider' ] );
	for ( const [ kind, entry ] of Object.entries( manifest.actors ) ) {
		assert.equal( entry.license, 'CC0', `${ kind } must be CC0` );
		assert.ok( UNDERGROUND_SPECS[ kind ], `${ kind } spec registered` );
		if ( entry.collection === 'underground' ) {
			const buf = fs.readFileSync( path.join( dir, entry.file ) );
			const ab = buf.buffer.slice( buf.byteOffset, buf.byteOffset + buf.byteLength );
			const gltf = parseGLB( ab );
			assert.equal( gltf.skins.length, 1, `${ entry.file } must have exactly 1 skin for SkinnedModel` );
			const linked = gltf.nodes.filter( n => n.mesh !== undefined && n.skin === 0 );
			assert.ok( linked.length >= 1, `${ entry.file } must link meshes to skin 0` );
			const actions = assignUndergroundActions( gltf.animations.map( a => a.name ) );
			assert.ok( actions.idle, `${ entry.file } missing idle clip` );
			assert.ok( actions.attack, `${ entry.file } missing attack clip` );
		} else {
			const actions = assignUndergroundActions( entry.clips );
			assert.ok( actions.idle && actions.attack && actions.death, `${ kind } missing expected actions` );
		}
	}
	for ( const [ propKey, prop ] of Object.entries( manifest.props ) ) {
		assert.equal( prop.license, 'CC0', `${ propKey } must be CC0` );
		const buf = fs.readFileSync( path.join( dir, prop.file ) );
		const gltf = parseGLB( buf.buffer.slice( buf.byteOffset, buf.byteOffset + buf.byteLength ) );
		assert.ok( gltf.meshes.length >= 1, `${ prop.file } must contain meshes` );
	}
	assert.equal( await loadUndergroundActor( 'spider' ), null, 'headless Node returns null cleanly' );
	const played = [];
	const mockActor = {
		rig: {
			current: null,
			clipDuration: () => 0.8,
			play( name ) { this.current = name; played.push( name ); return { time: 0, ended: false }; },
			update() {},
		},
		actions: { idle: 'Idle', walk: 'Walk', attack: 'Attack', heavy: 'Jump', death: 'Death' },
		_lastAttackSerial: -1,
		_oneShotRemaining: 0,
		_deadPlayed: false,
	};
	syncUndergroundRig( mockActor, 0.016, { moving: true } );
	syncUndergroundRig( mockActor, 0.016, { attacking: true, attackSerial: 1 } );
	syncUndergroundRig( mockActor, 0.016, { dead: true } );
	assert.deepEqual( played, [ 'Walk', 'Attack', 'Death' ] );
} );

import { canCreaturePerceive, stepInertialYaw, stepInertialVelocity } from '../src/land/CreatureKinematicsV88.js';
test( 'V88: default heritage 3D Dutch ship enabled; creatures obey FOV cone, LOS occlusion, and smooth angular/linear inertia', () => {
	const appSource = fs.readFileSync( path.resolve( 'src/App.js' ), 'utf8' );
	assert.match( appSource, /legacyShip.*heritage/, 'App.js must default to heritage 22m 3D Dutch ship' );

	const guard = { x: 0, z: 0, yaw: 0, yawRate: 0, vx: 0, vz: 0 };
	// Forward gaze (+Z): visible at 14m when unblocked, invisible when blocked by wall/pillar
	assert.equal( canCreaturePerceive( guard, { x: 0, z: 14 }, 20, { lineBlocked: false } ), true );
	assert.equal( canCreaturePerceive( guard, { x: 0, z: 14 }, 20, { lineBlocked: true } ), false );
	// Rear blindspot (-Z at 10m): unseen while sneaking behind back!
	assert.equal( canCreaturePerceive( guard, { x: 0, z: -10 }, 20, { lineBlocked: false, targetSpeed: 1.2 } ), false );
	// Close footstep hearing behind back (-Z at 2.5m): heard!
	assert.equal( canCreaturePerceive( guard, { x: 0, z: -2.5 }, 20, { lineBlocked: false, targetSpeed: 2.0 } ), true );

	// 180-degree rear target must turn smoothly over time (never snap in 1 frame!)
	stepInertialYaw( guard, Math.PI, 1 / 60, { maxTurnRate: 2.6, angularAccel: 10.5 } );
	assert.ok( Math.abs( guard.yaw ) < 0.01, `Yaw must accelerate smoothly from rest, got ${ guard.yaw }` );
	for ( let i = 0; i < 90; i ++ ) stepInertialYaw( guard, Math.PI, 1 / 60, { maxTurnRate: 2.6, angularAccel: 10.5 } );
	assert.ok( Math.abs( Math.abs( guard.yaw ) - Math.PI ) < 0.15, `Yaw must converge smoothly to PI, got ${ guard.yaw }` );

	// Linear velocity accelerates smoothly without single-frame jump
	const spd1 = stepInertialVelocity( guard, 0, 4.0, 1 / 60, { accel: 9.0, brake: 12.0 } );
	assert.ok( spd1 > 0 && spd1 < 0.25, `Velocity must ramp smoothly without blinking, got ${ spd1 }` );
} );

import { DEFENSE_DEMO_ACTS, TOTAL_DEMO_SECONDS } from '../src/course/DefenseDemoDirectorV89.js';
import { PirateThemeSynthV89 } from '../src/course/PirateThemeSynthV89.js';
test( 'V89: 14-act defense demo director timeline covers 456s contiguously and PirateThemeSynth score builds 36 bars', () => {
	assert.equal( DEFENSE_DEMO_ACTS.length, 14 );
	assert.equal( TOTAL_DEMO_SECONDS, 456 );
	assert.equal( DEFENSE_DEMO_ACTS[ 0 ].start, 0 );
	assert.equal( DEFENSE_DEMO_ACTS.at( -1 ).end, TOTAL_DEMO_SECONDS );
	for ( let i = 0; i < DEFENSE_DEMO_ACTS.length; i ++ ) {
		const act = DEFENSE_DEMO_ACTS[ i ];
		assert.ok( act.badge && act.badge.length >= 8, `Act ${ act.id } must have a clear untruncated badge` );
		if ( i > 0 ) assert.equal( act.start, DEFENSE_DEMO_ACTS[ i - 1 ].end, `Act ${ act.id } must follow previous act contiguously` );
		assert.ok( act.lines.length >= 2, `Act ${ act.id } must have synchronized teleprompter lines` );
	}
	const bgm = new PirateThemeSynthV89();
	assert.equal( bgm.score.totalBars, 36 );
	assert.ok( bgm.score.melody.length > 90, 'Pirate theme melody notes populated' );
} );
