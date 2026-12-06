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
import { TitanSystem } from '../actors/titans/TitanSystem.js';
import { AbyssZone } from '../zones/abyss/AbyssZone.js';
import { LandAdventure } from '../zones/land/LandAdventure.js';
import { UndergroundZone } from '../zones/underground/UndergroundZone.js';
import { Player } from '../actors/player/Player.js';
import { Economy } from '../gameplay/economy/Economy.js';
import { FishingSystem } from '../gameplay/fishing/FishingSystem.js';
import { HarbourNPCs } from '../gameplay/economy/HarbourNPCs.js';
import { OffshoreEvents } from './offshore/OffshoreEvents.js';
import { VoyageDirector } from '../gameplay/voyage/VoyageDirector.js';
import { SoundScape } from '../audio/SoundScape.js';
import { Tutorial } from '../gameplay/tutorial/Tutorial.js';
import { Companion } from '../gameplay/companion/Companion.js';
import { SeaChart } from '../ui/menus/SeaChart.js';
import { InventoryModal } from '../ui/menus/InventoryModal.js';
import { LogbookModal } from '../ui/menus/LogbookModal.js';
import { PlayHUD } from '../ui/hud/PlayHUD.js';

export function buildWorld( game ) {

	const { systems } = game;
	game.mapMarkers = [];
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

	// economy, interactions & naval combat (P6–P7)
	systems.add( new Economy(), { name: 'economy', phase: 'simulation', order: - 5 } );
	const interactions = new InteractionSystem();
	game.interactions = interactions;
	systems.add( new CannonSystem(), { name: 'cannons', phase: 'simulation', order: 0 } );

	// actors & zones (P6, P9, P10)
	systems.add( new Ship(), { name: 'ship', phase: 'actors', order: 0 } );
	systems.add( new EnemyShips(), { name: 'enemyShips', phase: 'actors', order: 5 } );
	systems.add( new TitanSystem(), { name: 'titans', phase: 'actors', order: 8 } );
	systems.add( new AbyssZone(), { name: 'abyss', phase: 'actors', order: 9 } );
	systems.add( new Wildlife(), { name: 'wildlife', phase: 'actors', order: 10 } );
	systems.add( new LandAdventure(), { name: 'land', phase: 'actors', order: 12 } );
	systems.add( new UndergroundZone(), { name: 'underground', phase: 'actors', order: 14 } );
	systems.add( new Player(), { name: 'player', phase: 'actors', order: 20 } );

	// gameplay systems (P7–P11)
	systems.add( new SoundScape(), { name: 'audio', phase: 'gameplay', order: - 10 } );
	systems.add( new FishingSystem(), { name: 'fishing', phase: 'gameplay', order: - 5 } );
	systems.add( new HarbourNPCs(), { name: 'npcs', phase: 'gameplay', order: - 2 } );
	systems.add( new OffshoreEvents(), { name: 'offshore', phase: 'gameplay', order: - 1 } );
	systems.add( new VoyageDirector(), { name: 'voyage', phase: 'gameplay', order: - 1 } );
	systems.add( new Companion(), { name: 'companion', phase: 'gameplay', order: - 1 } );
	systems.add( interactions, { name: 'interactions', phase: 'gameplay', order: 0 } );

	// UI & modals
	systems.add( new PlayHUD(), { name: 'playHud', phase: 'ui', order: 0 } );
	systems.add( new Tutorial(), { name: 'tutorial', phase: 'ui', order: 2 } );
	systems.add( new SeaChart(), { name: 'seaChart', phase: 'ui', order: 5 } );
	systems.add( new InventoryModal(), { name: 'inventory', phase: 'ui', order: 6 } );
	systems.add( new LogbookModal(), { name: 'logbook', phase: 'ui', order: 7 } );

}
