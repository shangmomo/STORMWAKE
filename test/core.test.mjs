// Core engine-agnostic modules: run with `npm test` (node --test).
import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { StateMachine, ModalStack } from '../src/core/StateMachine.js';
import { SystemRegistry } from '../src/core/SystemRegistry.js';
import { SaveStore, SAVE_KEY } from '../src/core/SaveStore.js';
import { Settings } from '../src/core/Settings.js';
import { t, setLanguage, list } from '../src/core/i18n.js';
import { resolveQuality, QUALITY_PRESETS } from '../src/render/Quality.js';

function memory( seed = {} ) {

	const m = new Map( Object.entries( seed ) );
	return {
		getItem: ( k ) => ( m.has( k ) ? m.get( k ) : null ),
		setItem: ( k, v ) => m.set( k, String( v ) ),
		removeItem: ( k ) => m.delete( k ),
		key: ( i ) => [ ...m.keys() ][ i ] ?? null,
		get length() {

			return m.size;

		},
		_map: m,
	};

}

test( 'EventBus: on/emit/off/once and handler isolation', () => {

	const bus = new EventBus();
	const got = [];
	const off = bus.on( 'a', ( x ) => got.push( x ) );
	bus.once( 'a', ( x ) => got.push( 'once' + x ) );
	bus.on( 'a', () => {

		throw new Error( 'boom' );

	} );
	const err = console.error;
	console.error = () => {};
	bus.emit( 'a', 1 );
	bus.emit( 'a', 2 );
	console.error = err;
	off();
	bus.emit( 'a', 3 );
	assert.deepEqual( got, [ 1, 'once1', 2 ] );

} );

test( 'StateMachine: enter/exit order, events and unknown states', () => {

	const bus = new EventBus();
	const log = [];
	const sm = new StateMachine( 'game', bus )
		.add( 'menu', { enter: ( d, from ) => log.push( `enter menu from ${from}` ), exit: ( to ) => log.push( `exit menu to ${to}` ) } )
		.add( 'playing', { enter: ( d ) => log.push( `enter playing ${d?.fresh}` ), update: ( dt ) => log.push( `tick ${dt}` ) } );
	bus.on( 'game:change', ( to, from ) => log.push( `event ${from}->${to}` ) );
	sm.set( 'menu' );
	sm.set( 'playing', { fresh: true } );
	sm.update( 0.5 );
	assert.equal( sm.set( 'playing' ), false );
	assert.ok( sm.is( 'playing' ) );
	assert.equal( sm.time, 0.5 );
	assert.throws( () => sm.set( 'nope' ) );
	assert.deepEqual( log, [ 'enter menu from null', 'event null->menu', 'exit menu to playing', 'enter playing true', 'event menu->playing', 'tick 0.5' ] );

} );

test( 'ModalStack: push/pop/toggle keep a single source of truth', () => {

	const bus = new EventBus();
	const tops = [];
	bus.on( 'modal:change', ( top ) => tops.push( top ) );
	const m = new ModalStack( bus );
	let closed = 0;
	assert.equal( m.open, false );
	m.push( 'pause', { close: () => closed ++ } );
	m.push( 'settings' );
	assert.equal( m.push( 'settings' ), false );
	assert.equal( m.top.id, 'settings' );
	m.pop();
	m.toggle( 'pause' );
	assert.equal( m.open, false );
	assert.equal( closed, 1 );
	assert.deepEqual( tops, [ 'pause', 'settings', 'pause', null ] );

} );

test( 'SystemRegistry: phase ordering, init, active predicate, disabled', async () => {

	const reg = new SystemRegistry();
	const log = [];
	const sys = ( name, extra = {} ) => ( { init: () => log.push( 'init ' + name ), update: () => log.push( name ), ...extra } );
	reg.add( sys( 'ui' ), { name: 'ui', phase: 'ui' } );
	reg.add( sys( 'ocean' ), { name: 'ocean', phase: 'world', order: 5 } );
	reg.add( sys( 'sky' ), { name: 'sky', phase: 'world', order: 1 } );
	reg.add( sys( 'helm', { active: ( ctx ) => ctx.atHelm } ), { name: 'helm', phase: 'actors' } );
	reg.add( sys( 'off', { enabled: false } ), { name: 'off', phase: 'input' } );
	assert.throws( () => reg.add( sys( 'sky' ), { name: 'sky', phase: 'world' } ) );
	assert.throws( () => reg.add( sys( 'x' ), { name: 'x', phase: 'nope' } ) );
	await reg.init( {} );
	log.length = 0;
	reg.update( 0.016, { atHelm: false } );
	assert.deepEqual( log, [ 'sky', 'ocean', 'ui' ] );
	log.length = 0;
	reg.update( 0.016, { atHelm: true } );
	assert.deepEqual( log, [ 'sky', 'ocean', 'helm', 'ui' ] );

} );

test( 'SaveStore: fresh save imports legacy keys without deleting them', () => {

	const storage = memory( { 'tidewater.save.v1': '{"money":250}', 'stormwake.voyage.v1': '{"done":["ghost"]}', 'stormwake:hud': 'minimal', 'other.app': '1' } );
	const save = new SaveStore( { storage, debounceMs: 0 } );
	assert.equal( save.migratedLegacy, true );
	assert.deepEqual( save.legacy( 'tidewater.save.v1' ), { money: 250 } );
	assert.equal( save.legacy( 'stormwake:hud' ), 'minimal' );
	assert.equal( save.legacy( 'other.app' ), undefined );
	assert.ok( storage.getItem( 'tidewater.save.v1' ) );
	save.set( 'profile.money', 300 );
	save.flush();
	const reloaded = new SaveStore( { storage } );
	assert.equal( reloaded.get( 'profile.money' ), 300 );
	assert.equal( reloaded.migratedLegacy, undefined );
	assert.equal( reloaded.hasProgress, true );
	reloaded.resetProgress();
	assert.equal( reloaded.get( 'profile.money', 0 ), 0 );
	assert.deepEqual( reloaded.legacy( 'tidewater.save.v1' ), { money: 250 } );

} );

test( 'SaveStore: corrupt data starts fresh', () => {

	const storage = memory( { [ SAVE_KEY ]: '{not json' } );
	const warn = console.warn;
	console.warn = () => {};
	const save = new SaveStore( { storage } );
	console.warn = warn;
	assert.equal( save.get( 'version' ), 2 );

} );

test( 'Settings: validation, persistence and change events', () => {

	const bus = new EventBus();
	const save = new SaveStore( { storage: memory(), bus, debounceMs: 0 } );
	const s = new Settings( save, bus );
	const changes = [];
	bus.on( 'settings:change', ( k, v ) => changes.push( [ k, v ] ) );
	s.set( 'quality', 'low' );
	s.set( 'quality', 'low' );
	assert.throws( () => s.set( 'quality', 'insane' ) );
	assert.throws( () => s.set( 'nope', 1 ) );
	assert.equal( save.get( 'settings.quality' ), 'low' );
	assert.deepEqual( changes, [ [ 'quality', 'low' ] ] );

} );

test( 'i18n: lookup, params, fallback and lists', () => {

	setLanguage( 'zh' );
	assert.equal( t( 'menu.start' ), '开始航行' );
	assert.equal( t( 'hud.money', { n: 42 } ), '金币 42' );
	assert.equal( t( 'missing.key' ), 'missing.key' );
	assert.ok( list( 'tips' ).length >= 5 );
	setLanguage( 'en' );
	assert.equal( t( 'menu.start' ), 'Set Sail' );
	setLanguage( 'zh' );

} );

test( 'i18n: zh and en define the same keys', async () => {

	const { default: zh } = await import( '../src/ui/locales/zh.json', { with: { type: 'json' } } );
	const { default: en } = await import( '../src/ui/locales/en.json', { with: { type: 'json' } } );
	const keys = ( o, p = '' ) => Object.entries( o ).flatMap( ( [ k, v ] ) => ( v && typeof v === 'object' && ! Array.isArray( v ) ? keys( v, p + k + '.' ) : [ p + k ] ) );
	assert.deepEqual( keys( en ).sort(), keys( zh ).sort() );

} );

test( 'Quality: auto resolves by backend and device', () => {

	assert.equal( resolveQuality( 'auto', { backend: 'webgpu' } ), 'high' );
	assert.equal( resolveQuality( 'auto', { backend: 'webgl2' } ), 'medium' );
	assert.equal( resolveQuality( 'auto', { mobile: true } ), 'low' );
	assert.equal( resolveQuality( 'ultra' ), 'ultra' );
	for ( const q of Object.values( QUALITY_PRESETS ) ) assert.ok( q.shadowMapSize >= 1024 );

} );
