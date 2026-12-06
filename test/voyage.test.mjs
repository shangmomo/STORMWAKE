import test from 'node:test';
import assert from 'node:assert/strict';
import { VOYAGE_QUESTS, getQuest } from '../src/gameplay/voyage/VoyageDefs.js';
import { VoyageDirector } from '../src/gameplay/voyage/VoyageDirector.js';
import { SaveStore } from '../src/core/SaveStore.js';
import { EventBus } from '../src/core/EventBus.js';

function fakeGame() {

	const bus = new EventBus();
	const save = new SaveStore( { storage: { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 }, bus } );
	let money = 0;
	let weather = 'fair';
	return {
		bus,
		save,
		mapMarkers: [],
		scene: { add() {}, remove() {} },
		ui: { hud: { append() {} }, toast() {} },
		settings: { get: () => 'full' },
		state: { is: () => true },
		economy: { addMoney( n ) { money += n; }, get money() { return money; } },
		weather: { setPreset( p ) { weather = p; }, get preset() { return weather; } },
		interactions: { register() {}, unregister() {} },
	};

}

test( 'VOYAGE_QUESTS defines 7 localized multi-stage & offshore quests', () => {

	assert.equal( VOYAGE_QUESTS.length, 7 );
	for ( const q of VOYAGE_QUESTS ) {

		assert.ok( q.id && q.zh && q.en && q.reward > 0 );
		assert.ok( q.stages.length >= 1 );

	}

	assert.equal( getQuest( 'storm_beacon' ).weather, 'storm' );

} );

test( 'VoyageDirector accepts, advances stages, triggers storm weather and pays rewards', () => {

	const game = fakeGame();
	const dir = new VoyageDirector();
	dir.init( game );

	// accept 2-stage Gold Tide quest
	assert.equal( dir.accept( 'gold_moss' ), true );
	assert.equal( dir.activeQuest.id, 'gold_moss' );
	assert.equal( game.mapMarkers.length, 1 );

	dir.advanceStage();
	assert.equal( dir.activeQuest.id, 'gold_moss' );
	dir.advanceStage();
	assert.equal( dir.activeQuest, null );
	assert.equal( game.economy.money, 140 );
	assert.equal( dir.reputation, 1 );
	assert.ok( dir.completed.includes( 'gold_moss' ) );

	// storm beacon activates storm weather and restores fair weather on completion
	dir.accept( 'storm_beacon' );
	assert.equal( game.weather.preset, 'storm' );
	dir.advanceStage();
	assert.equal( game.weather.preset, 'fair' );
	assert.equal( game.economy.money, 140 + 240 );

} );
