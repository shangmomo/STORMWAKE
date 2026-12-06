import test from 'node:test';
import assert from 'node:assert/strict';
import { Tutorial, TUTORIAL_STEPS } from '../src/gameplay/tutorial/Tutorial.js';
import { companionReply } from '../src/gameplay/companion/Companion.js';
import { SaveStore } from '../src/core/SaveStore.js';
import { EventBus } from '../src/core/EventBus.js';

function fakeGame() {

	const bus = new EventBus();
	const save = new SaveStore( { storage: { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 }, bus } );
	let money = 40;
	return {
		bus,
		save,
		state: { is: () => true },
		settings: { get: () => 'full' },
		ui: { toast() {} },
		economy: { addMoney( n ) { money += n; }, get money() { return money; }, holdWeight: () => 5.5 },
		weather: { preset: 'fair' },
	};

}

test( 'Tutorial completes all 5 onboarding milestones in order and awards +100G once', () => {

	const game = fakeGame();
	const tut = new Tutorial();
	tut.init( game );
	assert.equal( tut.nextStep.id, 'catch' );

	for ( const st of TUTORIAL_STEPS ) game.bus.emit( st.event );
	assert.equal( tut.nextStep, null );
	assert.equal( game.economy.money, 140 );

	// re-emitting doesn't double-reward
	game.bus.emit( 'ship:anchor' );
	assert.equal( game.economy.money, 140 );

} );

test( 'Companion gives contextual offline replies in Chinese and English', () => {

	const game = fakeGame();
	assert.match( companionReply( '钓鱼', game, 'zh' ), /5\.5 kg/ );
	assert.match( companionReply( 'submarine', game, 'en' ), /Nautilus/ );
	assert.match( companionReply( '深界地宫', game, 'zh' ), /1080/ );

} );
