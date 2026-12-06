// Pure logic tests for P3/P4 world systems (ocean waves, clock, weather).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cascadeBands, SEA_STATES } from '../src/world/ocean/OceanParams.js';
import { buildWaves, GerstnerSampler, WAVE_COUNT } from '../src/world/ocean/GerstnerWaves.js';
import { TimeOfDay } from '../src/world/sky/TimeOfDay.js';
import { WEATHER_PRESETS } from '../src/world/weather/Weather.js';
import { ridgeEnvelope } from '../src/world/island/IslandShape.js';
import { Colliders } from '../src/world/Colliders.js';
import { Vector3 } from 'three/webgpu';

test( 'OceanParams: cascade wavenumber bands tile cleanly without gaps or overlap', () => {

	const bands = cascadeBands();
	assert.equal( bands.length, 3 );
	assert.equal( bands[ 0 ][ 0 ], 0 );
	assert.equal( bands[ 0 ][ 1 ], bands[ 1 ][ 0 ] );
	assert.equal( bands[ 1 ][ 1 ], bands[ 2 ][ 0 ] );
	assert.ok( bands[ 2 ][ 1 ] > 1e6 );
	assert.ok( SEA_STATES.storm.windSpeed > SEA_STATES.breeze.windSpeed );

} );

test( 'GerstnerSampler: builds bounded waves and returns finite displacements', () => {

	const waves = buildWaves( SEA_STATES.storm );
	assert.equal( waves.length, WAVE_COUNT );
	for ( const w of waves ) {

		assert.ok( Number.isFinite( w.amp ) && w.amp > 0 );
		assert.ok( w.k * w.amp <= 0.141 ); // steepness cap

	}

	const s = new GerstnerSampler( SEA_STATES.breeze );
	const d0 = s.displacement( 12, - 34, 0, [ 0, 0, 0 ] );
	const d1 = s.displacement( 12, - 34, 2.5, [ 0, 0, 0 ] );
	assert.ok( d0.every( Number.isFinite ) && d1.every( Number.isFinite ) );
	assert.notEqual( d0[ 1 ], d1[ 1 ] );

} );

test( 'TimeOfDay: sun arcs across sunrise, noon, sunset and midnight', () => {

	assert.ok( Math.abs( TimeOfDay.sunAt( 6 ).elevation ) < 0.01 );
	assert.ok( TimeOfDay.sunAt( 12 ).elevation > 65 );
	assert.ok( Math.abs( TimeOfDay.sunAt( 18 ).elevation ) < 0.01 );
	assert.ok( TimeOfDay.sunAt( 0 ).elevation < - 65 );

} );

test( 'Weather presets: clear/fair/cloudy stay dry, storm is heaviest', () => {

	assert.equal( WEATHER_PRESETS.clear.rain, 0 );
	assert.equal( WEATHER_PRESETS.fair.rain, 0 );
	assert.equal( WEATHER_PRESETS.cloudy.rain, 0 );
	assert.ok( WEATHER_PRESETS.storm.rain > WEATHER_PRESETS.rain.rain );
	assert.ok( WEATHER_PRESETS.storm.lightning > 0 );

} );

test( 'IslandShape: summit ridge rises over 180 m while open sea is zero', () => {

	assert.ok( ridgeEnvelope( - 35, - 510 ) > 180 );
	assert.equal( ridgeEnvelope( 0, 500 ), 0 );

} );

test( 'Colliders: walkable deck provides ground height and solid box pushes capsule out', () => {

	const c = new Colliders();
	c.addBox( new Vector3( 0, 2, 0 ), new Vector3( 2, 0.3, 4 ), 0, { walkable: true, solid: true, tag: 'pierDeck' } );
	assert.ok( Math.abs( c.groundHeightAt( 0, 0, 3 ) - 2.3 ) < 1e-6 );
	assert.equal( c.groundHeightAt( 10, 10, 3 ), - Infinity );
	const pos = new Vector3( 1.9, 1.5, 0 );
	assert.equal( c.resolveCapsule( pos, 0.4, 1.7 ), true );
	assert.ok( pos.x >= 2.39 );

} );
