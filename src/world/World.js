// Composition root of the game world: registers every system in its phase.
// init() runs in phase+order sequence:
//   1. Atmosphere & sea (Sky, TimeOfDay, NightSky, Ocean, Weather)
//   2. Island & harbour (Terrain, Village, Rocks, Vegetation, Reef)
//   3. Interactions & combat (InteractionSystem, CannonSystem)
//   4. Actors (Ship, EnemyShips, Wildlife, Player)
//   5. Gameplay HUD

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
import { InteractionSystem } from '../core/InteractionSystem.js';
import { CannonSystem } from '../actors/ship/Cannons.js';
import { Ship } from '../actors/ship/Ship.js';
import { EnemyShips } from '../actors/ship/EnemyShips.js';
import { Player } from '../actors/player/Player.js';
import { PlayHUD } from '../ui/hud/PlayHUD.js';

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

	// interactions & naval combat (P6)
	const interactions = new InteractionSystem();
	game.interactions = interactions;
	systems.add( new CannonSystem(), { name: 'cannons', phase: 'simulation', order: 0 } );

	// actors (P6)
	systems.add( new Ship(), { name: 'ship', phase: 'actors', order: 0 } );
	systems.add( new EnemyShips(), { name: 'enemyShips', phase: 'actors', order: 5 } );
	systems.add( new Wildlife(), { name: 'wildlife', phase: 'actors', order: 10 } );
	systems.add( new Player(), { name: 'player', phase: 'actors', order: 20 } );

	// interaction prompt runs after Player moves; HUD renders last
	systems.add( interactions, { name: 'interactions', phase: 'gameplay', order: 0 } );
	systems.add( new PlayHUD(), { name: 'playHud', phase: 'ui', order: 0 } );

}
