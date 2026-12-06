import test from 'node:test';
import assert from 'node:assert/strict';
import { LandAdventure } from '../src/zones/land/LandAdventure.js';
import { UndergroundZone } from '../src/zones/underground/UndergroundZone.js';
import { Colliders } from '../src/world/Colliders.js';
import { EventBus } from '../src/core/EventBus.js';

function fakeGame() {

	let money = 0;
	return {
		bus: new EventBus(),
		time: 0,
		mapMarkers: [],
		scene: { add() {}, remove() {} },
		ui: { toast() {} },
		state: { is: () => true },
		modals: { open: false },
		economy: { addMoney( n ) { money += n; }, get money() { return money; }, upgrades: { cannons: 0 } },
		interactions: { register() {}, unregister() {} },
		colliders: new Colliders(),
		assets: { has: () => false },
		player: { position: { x: 0, y: 0, z: 0, set( x, y, z ) { this.x = x; this.y = y; this.z = z; } }, yaw: 0, mode: { is: () => true, set() {} } },
	};

}

test( 'LandAdventure spawns Corsairs & Fossil Valley T-Rex and awards bounty on defeat', () => {

	const game = fakeGame();
	const land = new LandAdventure();
	land.init( game );
	assert.ok( land.rex );
	assert.equal( land.foes.length, 4 );

	land.damageFoe( land.rex, 999 );
	assert.equal( land.rex.alive, false );
	assert.equal( game.economy.money, 280 );

} );

test( 'UndergroundZone exposes lake for fishing and awards 1080G on clearing Deep Realm 3 halls', () => {

	const game = fakeGame();
	const land = new LandAdventure();
	land.init( game );
	const ug = new UndergroundZone();
	ug.init( game );

	ug.enterCavern();
	assert.equal( game.undergroundLake.contains( 82, - 168 ), true );

	ug.enterDeepRealm();
	assert.equal( ug.realmFoes.length, 9 ); // 6 guardians + 3 bosses
	for ( const f of ug.realmFoes ) land.damageFoe( f, 999 );

	assert.equal( ug.realmCleared, true );
	// 6 mobs (40+40+45+45+50+50 = 270) + 3 bosses (120+150+180 = 450) + 1080 grand reward = 1800
	assert.equal( game.economy.money, 1800 );

} );
