// Shared world layout. Coordinates in metres, y up, sea level y = 0.
// The open ocean lies to the south (+z); the island to the north (-z).
// Sun rises in the east (+x) and sets in the west (-x).

import { Vector2, Vector3 } from 'three/webgpu';

export const WORLD = {
	terrainSize: 2048,
	terrainRes: 2048,

	// Central sandy beach inside the bay, shoreline near z ≈ -42 at x = 0.
	beach: { xMin: - 150, xMax: 170 },

	pier: {
		x: 55,
		zStart: - 64,
		zEnd: 40,
		deckHeight: 2.3,
		width: 3.45,
		headOffsetX: 3.8,
		headWidth: 17,
		headDepth: 11,
	},

	// Where the boat is moored: east side of the pier head, bow pointing south.
	boatDock: { position: new Vector3( 69.8, 0, 36.5 ), heading: 0 },

	village: { center: new Vector3( 40, 0, - 118 ), radius: 95 },
	reef: { center: new Vector3( - 78, 0, 58 ), radius: 58 },

	spawn: { position: new Vector3( 18, 0, - 60 ), yaw: Math.PI },
	start: { position: new Vector3( 53.6, 0, - 77 ), yaw: Math.PI },

	swellDir: new Vector2( - 0.12, - 1 ).normalize(),

	// Offshore points of interest
	cartographerIslet: { x: - 430, z: 430, radius: 115 },
	deepTrench: { x: - 3180, z: 4900, radius: 1500, depth: 270 },
};

export function trenchDepthAt( x, z ) {

	const c = WORLD.deepTrench;
	const r = Math.hypot( x - c.x, z - c.z );
	const t = Math.max( 0, Math.min( 1, ( c.radius - r ) / 1000 ) );
	return c.depth * t * t * ( 3 - 2 * t );

}
