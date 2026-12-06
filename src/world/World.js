// Composition root of the game world: registers every system in its phase.
// Each later phase (island, ship, fishing, voyages, titans, land…) adds its
// systems here, so the frame order is readable in one place.
//
// Note: init() runs in the same order as update(), so a system may only touch
// systems registered before it during init (later ones only from update()).

import { Sky } from './sky/Sky.js';
import { TimeOfDay } from './sky/TimeOfDay.js';
import { NightSky } from './sky/NightSky.js';
import { Weather } from './weather/Weather.js';
import { Ocean } from './ocean/Ocean.js';
import { DevScene } from './DevScene.js';

export function buildWorld( game ) {

	const { systems } = game;
	// world: environment first (clock → sky → weather), then the sea
	systems.add( new Sky(), { name: 'sky', phase: 'world', order: 0 } );
	systems.add( new TimeOfDay(), { name: 'time', phase: 'world', order: 1 } );
	systems.add( new NightSky(), { name: 'nightSky', phase: 'world', order: 2 } );
	systems.add( new Ocean(), { name: 'ocean', phase: 'world', order: 10 } );
	systems.add( new Weather(), { name: 'weather', phase: 'world', order: 11 } );
	// interim orbit camera + floating showcase until the player and ship land (P6)
	systems.add( new DevScene(), { name: 'devScene', phase: 'camera', order: 0 } );

}
