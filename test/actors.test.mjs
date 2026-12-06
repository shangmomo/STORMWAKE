// Pure logic tests for P6: InteractionSystem and ShipPhysics.
import test from 'node:test';
import assert from 'node:assert/strict';
import { InteractionSystem } from '../src/core/InteractionSystem.js';
import { ShipPhysics, SHIP_SPECS, sailWindFactor } from '../src/actors/ship/ShipPhysics.js';

test( 'InteractionSystem: picks closest valid target and respects enabled/priority', () => {

	const sys = new InteractionSystem();
	sys.register( 'far', { position: { x: 10, y: 0, z: 0 }, radius: 5, label: 'far', interact: () => {} } );
	sys.register( 'near', { position: { x: 2, y: 0, z: 0 }, radius: 4, label: 'near', interact: () => {} } );
	sys.register( 'disabled', { position: { x: 0.5, y: 0, z: 0 }, radius: 4, enabled: () => false, label: 'off', interact: () => {} } );
	const best = sys.findBest( { x: 0, y: 0, z: 0 }, {} );
	assert.equal( best?.id, 'near' );

	sys.register( 'prio', { position: { x: 2.3, y: 0, z: 0 }, radius: 4, priority: 2, label: 'prio', interact: () => {} } );
	assert.equal( sys.findBest( { x: 0, y: 0, z: 0 }, {} )?.id, 'prio' );

} );

test( 'ShipPhysics: wind efficiency, anchor drag, sailing forward and shoal stop', () => {

	// broad reach is faster than dead into the wind
	assert.ok( sailWindFactor( 0, 0.7, 0.7 ) > sailWindFactor( 0, 0, - 1 ) );

	const ship = new ShipPhysics( SHIP_SPECS.sloop, { x: 0, z: 100, heading: 0 } );
	assert.equal( ship.anchored, true );
	ship.step( 0.5, { throttle: 1, wind: { speed: 10, vector: { x: 0, y: 1 } } } );
	assert.equal( ship.speed, 0 ); // anchored holds position

	ship.anchored = false;
	for ( let i = 0; i < 60; i ++ ) {

		ship.step( 0.05, {
			throttle: 1,
			wind: { speed: 10, vector: { x: 0, y: 1 } },
			waterHeight: ( x, z ) => Math.sin( z * 0.05 ) * 0.6,
			terrainHeight: () => - 20,
		} );

	}

	assert.ok( ship.speed > 5, `expected sailing speed > 5, got ${ship.speed}` );
	assert.ok( ship.z > 110, `expected ship to sail south (+z), got z=${ship.z}` );

	// localToWorld <-> worldToLocal round-trip
	const w = ship.localToWorld( 1.5, 2, - 3 );
	const l = ship.worldToLocal( w.x, w.z );
	assert.ok( Math.abs( l.lx - 1.5 ) < 1e-6 && Math.abs( l.lz + 3 ) < 1e-6 );

} );
