import test from 'node:test';
import assert from 'node:assert/strict';
import { TITAN_DEFS, TitanSystem } from '../src/actors/titans/TitanSystem.js';
import { AbyssZone } from '../src/zones/abyss/AbyssZone.js';
import { SaveStore } from '../src/core/SaveStore.js';
import { EventBus } from '../src/core/EventBus.js';

function fakeGame() {

	const bus = new EventBus();
	const save = new SaveStore( { storage: { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 }, bus } );
	let money = 0;
	const targets = [];
	return {
		bus,
		save,
		time: 0,
		mapMarkers: [],
		scene: { add() {}, remove() {} },
		ui: { hud: { append() {} }, toast() {} },
		state: { is: () => true },
		modals: { open: false },
		economy: { addMoney( n ) { money += n; }, get money() { return money; } },
		cannons: { registerTarget( t ) { targets.push( t ); }, fire() {} },
		interactions: { register() {}, unregister() {} },
		assets: { has: () => false },
		targets,
	};

}

test( 'TitanSystem registers all 6 sea titans and pays bounties on defeat', () => {

	assert.equal( TITAN_DEFS.length, 6 );
	const game = fakeGame();
	const sys = new TitanSystem();
	sys.init( game );
	assert.equal( game.targets.length, 6 );
	assert.equal( game.mapMarkers.length, 6 );

	// defeat the Megalodon shark
	const sharkTarget = game.targets.find( ( t ) => t.id === 'titan:shark' );
	sharkTarget.onHit( 999 );
	assert.equal( game.economy.money, 180 );
	assert.ok( game.save.get( 'systems.titans.slain' ).includes( 'shark' ) );

} );

test( 'AbyssZone registers Nautilus & Demon Whale boss and pays 580G on torpedo kill', () => {

	const game = fakeGame();
	const abyss = new AbyssZone();
	abyss.init( game );
	const whale = game.targets.find( ( t ) => t.id === 'abyss:demon-whale' );
	assert.ok( whale );
	whale.onHit( 500 );
	assert.equal( game.economy.money, 580 );

} );
