import test from 'node:test';
import assert from 'node:assert/strict';
import { FISH_SPECIES, gearStats, rollCatch } from '../src/gameplay/fishing/FishData.js';
import { CatchMinigame } from '../src/gameplay/fishing/CatchMinigame.js';
import { Economy } from '../src/gameplay/economy/Economy.js';
import { SaveStore } from '../src/core/SaveStore.js';
import { EventBus } from '../src/core/EventBus.js';

function fakeGame() {

	const bus = new EventBus();
	const save = new SaveStore( { storage: { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 }, bus } );
	return { bus, save, ship: { shipClass: 'sloop', async setShipClass( c ) { this.shipClass = c; } } };

}

test( 'rollCatch picks valid species for every fishing zone', () => {

	for ( const cfg of [
		{ depth: 2 },
		{ depth: 7, nearReef: true },
		{ depth: 22 },
		{ depth: 6, isNight: true, rng: () => 0.1 },
		{ isLake: true },
	] ) {

		const c = rollCatch( cfg );
		assert.ok( FISH_SPECIES[ c.id ] );
		assert.ok( c.kg > 0 && c.value >= 5 );

	}

} );

test( 'CatchMinigame lands fish when reeling responsibly and snaps on continuous overload', () => {

	// feathering the reel catches a sardine reliably
	const easy = new CatchMinigame( { species: 'sardine', kg: 0.4, lineKg: 18, reelSpeed: 2.5, distance: 8, rng: () => 0.5 } );
	for ( let i = 0; i < 400 && easy.state === 'fighting'; i ++ ) {

		easy.update( 0.05, easy.tension < 0.75 );

	}

	assert.equal( easy.state, 'caught' );

	// holding reel nonstop against a 55kg blue marlin on 8lb line snaps it
	const hard = new CatchMinigame( { species: 'marlin', kg: 55, lineKg: 8, reelSpeed: 1.4, distance: 25, rng: () => 0.2 } );
	for ( let i = 0; i < 200 && hard.state === 'fighting'; i ++ ) hard.update( 0.05, true );
	assert.equal( hard.state, 'snapped' );

} );

test( 'Economy persists fish hold, decor bonus sales, upgrades, shipyard and collectibles', async () => {

	const game = fakeGame();
	const eco = new Economy();
	eco.init( game );
	assert.equal( eco.money, 40 );

	// catch & sell
	const res = eco.addCatch( { id: 'snapper', kg: 2.5, value: 45 } );
	assert.equal( res.stored, true );
	assert.equal( eco.speciesCount().found, 1 );
	const sold = eco.sellAllFish();
	assert.equal( sold.count, 1 );
	assert.equal( sold.total, 45 );
	assert.equal( eco.money, 85 );

	// buy rod upgrade (cost 75)
	const up = eco.buyUpgrade( 'rod' );
	assert.equal( up.ok, true );
	assert.equal( gearStats( eco.upgrades ).castM, 34 );
	assert.equal( eco.money, 10 );

	// collectible awards gold once
	assert.equal( eco.claimCollectible( 'shell_1', 30 ), true );
	assert.equal( eco.claimCollectible( 'shell_1', 30 ), false );
	assert.equal( eco.money, 40 );

	// decor increases sell multiplier
	eco.addMoney( 100 );
	assert.equal( eco.buyDecor( 'compassTable' ).ok, true );
	assert.ok( eco.sellMultiplier() > 1 );

	// shipyard unlock Dutch merchantman
	eco.addMoney( 600 );
	const sw = await eco.buyOrSelectShip( 'dutch' );
	assert.equal( sw.ok, true );
	assert.equal( game.ship.shipClass, 'dutch' );

} );
