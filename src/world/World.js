// Composition root of the game world: registers every system in its phase.
// Each later phase (player/ship, fishing, voyages, titans, land…) adds its
// systems here, so the frame order is readable in one place.
//
// init() runs in phase+order sequence: Terrain before Village (Village flattens
// building pads), Village before Rocks/Vegetation (they avoid footprints).

import { Sky } from './sky/Sky.js';
import { TimeOfDay } from './sky/TimeOfDay.js';
import { NightSky } from './sky/NightSky.js';
import { Ocean } from './ocean/Ocean.js';
import { Weather } from './weather/Weather.js';
import { Terrain } from './island/Terrain.js';
import { Village } from './harbour/Village.js';
import { Rocks } from './island/Rocks.js';
import { Vegetation } from './island/Vegetation.js';
import { Reef } from './island/Reef.js';
import { Wildlife } from './wildlife/Wildlife.js';
import { DevScene } from './DevScene.js';

export function buildWorld( game ) {

	const { systems } = game;
	// world: atmosphere & sea
	systems.add( new Sky(), { name: 'sky', phase: 'world', order: 0 } );
	systems.add( new TimeOfDay(), { name: 'time', phase: 'world', order: 1 } );
	systems.add( new NightSky(), { name: 'nightSky', phase: 'world', order: 2 } );
	systems.add( new Ocean(), { name: 'ocean', phase: 'world', order: 10 } );
	systems.add( new Weather(), { name: 'weather', phase: 'world', order: 11 } );

	// island & harbour (P5)
	systems.add( new Terrain(), { name: 'terrain', phase: 'world', order: 20 } );
	systems.add( new Village(), { name: 'village', phase: 'world', order: 25 } );
	systems.add( new Rocks(), { name: 'rocks', phase: 'world', order: 30 } );
	systems.add( new Vegetation(), { name: 'vegetation', phase: 'world', order: 35 } );
	systems.add( new Reef(), { name: 'reef', phase: 'world', order: 40 } );
	systems.add( new Wildlife(), { name: 'wildlife', phase: 'actors', order: 10 } );

	// interim orbit camera + moored ship showcase until the player & ship land (P6)
	systems.add( new DevScene(), { name: 'devScene', phase: 'camera', order: 0 } );

}
