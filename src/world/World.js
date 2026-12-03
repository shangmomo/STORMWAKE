// Composition root of the game world: registers every system in its phase.
// Each later phase (ocean, sky, island, ship, fishing, voyages, titans, land…)
// adds its systems here, so the frame order is readable in one place.

import { DevScene } from './DevScene.js';

export function buildWorld( game ) {

	const { systems } = game;
	// P2: engine test scene (sky, sun, placeholder sea, a compressed model).
	// Replaced system by system from P3 onward.
	systems.add( new DevScene(), { name: 'devScene', phase: 'world', order: 0 } );

}
