import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3, Quaternion } from '../src/engine/index.js';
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
} );
