// Composition root of the game world: registers every system in its phase.
// Each later phase (island, ship, fishing, voyages, titans, land…) adds its
// systems here, so the frame order is readable in one place.

import { Sky } from './sky/Sky.js';
import { Ocean } from './ocean/Ocean.js';
import { DevScene } from './DevScene.js';

export function buildWorld( game ) {

	const { systems } = game;
	systems.add( new Sky(), { name: 'sky', phase: 'world', order: 0 } );
	systems.add( new Ocean(), { name: 'ocean', phase: 'world', order: 10 } );
	// interim orbit camera + floating showcase until the player and ship land (P6)
	systems.add( new DevScene(), { name: 'devScene', phase: 'camera', order: 0 } );

}
