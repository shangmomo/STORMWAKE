// Clean, version-free consolidation of the island's authored land-expedition
// routes, cavern / underground lake / mine reservoir grading, fossil valley
// and offshore cartographer islet (replaces ExpeditionTerrain, AdventureIslet,
// MineReservoirV80, UndergroundHallV84 and ScenerySitesV76).

import { WORLD } from '../WorldLayout.js';

const smooth = ( t ) => {

	const c = Math.max( 0, Math.min( 1, t ) );
	return c * c * ( 3 - 2 * c );

};

export const EXPEDITION_ROUTES = Object.freeze( [
	[ [ 90, - 150, 6 ], [ 160, - 200, 15 ], [ 200, - 230, 28 ], [ 240, - 255, 41 ], [ 290, - 300, 54 ], [ 350, - 350, 62 ], [ 390, - 410, 62 ], [ 390, - 445, 56 ], [ 390, - 500, 49 ], [ 390, - 540, 49 ] ],
	[ [ 390, - 410, 62 ], [ 430, - 440, 62 ], [ 435, - 530, 52 ], [ 385, - 610, 45 ], [ 378, - 636, 46 ], [ 371, - 651, 46 ], [ 337, - 656, 46 ], [ 310, - 650, 46 ] ],
] );

export const CAVE = Object.freeze( { x: 390, z: - 500, front: - 445, back: - 626, halfWidth: 21, arenaRadius: 16, floor: 49 } );
export const DEEP_SURVEY = Object.freeze( { x: 346, z: - 592, name: '沉岩洞 · 深层岩心' } );
export const DEEP_LAKE = Object.freeze( { x: 350, z: - 551, rx: 10, rz: 13, surface: 43.4, depth: 6 } );
export const LAKE_LOOKOUT = Object.freeze( { x: 364, z: - 549 } );
export const RESERVOIR = Object.freeze( { x: 353, z: - 614, rx: 4.8, rz: 6.2, surface: 36.55, depth: 2.8 } );
export const FOSSIL = Object.freeze( { x: 310, z: - 650, r: 33, y: 46 } );
export const GROTTO_SITE = Object.freeze( { x: 448, z: - 475, y: 58.5, offsetY: 3.1, scale: 2, rx: 6, rz: 18 } );
const GROTTO_SPUR = [ [ 431, - 458, 60 ], [ 448, - 458, 58.5 ], [ 448, - 475, 58.5 ] ];

export const ART_SITES = Object.freeze( [
	{ id: 'house', file: 'land/house.glb', name: '东部古道 · 石木旅舍', x: 113, z: - 112, y: 5, scale: 0.9, rx: 13, rz: 13 },
	{ id: 'interior', file: 'land/interior.glb', name: '古道远征会馆', x: 190, z: - 190, y: 18, scale: 0.8, rx: 18, rz: 10 },
] );

export const ROCK_SITES = Object.freeze( [
	{ id: 'east-ridge', x: 355, z: - 330, scale: 1.55, yaw: 0.36, sink: 1.65 },
	{ id: 'high-pass', x: 402, z: - 394, scale: 1.65, yaw: 2.0, sink: 1.5 },
	{ id: 'north-pass', x: 431, z: - 424, scale: 1.3, yaw: 1.05, sink: 1.65 },
	{ id: 'fossil-approach', x: 410, z: - 595, scale: 1.4, yaw: - 0.64, sink: 1.55 },
	{ id: 'fossil-ridge', x: 348, z: - 644, scale: 1.45, yaw: 2.68, sink: 0.65 },
] );

export const SCENERY_SITES = Object.freeze( [
	{ id: 'rock-east', file: 'expedition/rock02.glb', x: 272, z: - 253, scale: 2.1, yaw: 1.1, offset: - 0.6, range: 125 },
	{ id: 'rock-pass', file: 'expedition/rock02.glb', x: 371, z: - 368, scale: 2.0, yaw: - 0.7, offset: - 0.6, range: 125 },
	{ id: 'rock-north', file: 'expedition/rock02.glb', x: 461, z: - 528, scale: 2.2, yaw: 2.4, offset: - 0.7, range: 125 },
	{ id: 'rock-valley', file: 'expedition/rock02.glb', x: 355, z: - 666, scale: 2.2, yaw: 0.7, offset: - 0.7, range: 125 },
	{ id: 'mountain-east', file: 'expedition/mountain.glb', x: 321, z: - 281, scale: 2.1, yaw: 0.6, offset: - 2.8, range: 230 },
	{ id: 'mountain-north', file: 'expedition/mountain.glb', x: 464, z: - 570, scale: 1.65, yaw: 2.0, offset: - 2.0, range: 215 },
	{ id: 'tavern', file: 'expedition/tavern.glb', x: 125, z: - 190, scale: 20, floor: 10, offset: 3.62, range: 95, service: { x: 125, y: 10.2, z: - 192 } },
	{ id: 'forge', file: 'expedition/forge.glb', x: 155, z: - 230, scale: 0.30, floor: 13, offset: 1.40, range: 95, service: { x: 157, y: 13.15, z: - 228 } },
] );

export const SERVICE_PADS = Object.freeze( [
	{ x: 125, z: - 190, y: 10, rx: 10, rz: 11 },
	{ x: 155, z: - 230, y: 13, rx: 9, rz: 9 },
] );

export const SERVICE_SPURS = Object.freeze( [
	[ [ 160, - 200, 15 ], [ 142, - 203, 12 ], [ 125, - 203, 10 ], [ 125, - 198, 10 ] ],
	[ [ 160, - 200, 15 ], [ 155, - 215, 13 ], [ 155, - 224, 13 ] ],
] );

export function caveProfile( z ) {

	const u = Math.max( 0, Math.min( 1, ( - z - 533 ) / 58 ) );
	const bend = u * u * ( 3 - 2 * u );
	const depth = Math.max( 0, Math.min( 1, ( - z - 535 ) / 56 ) );
	const width = z >= - 530 ? 20.5 : 20.5 - 11.5 * Math.sin( Math.PI * Math.min( 1, ( - z - 530 ) / 73 ) * 0.78 ) + ( z < - 603 ? Math.min( 2, ( - z - 603 ) * 0.15 ) : 0 );
	const base = {
		x: 390 - 44 * bend,
		width,
		floor: z >= - 500 ? 49 + 7 * Math.max( 0, Math.min( 1, ( z + 500 ) / 55 ) ) : 49 - 12 * depth,
		high: z >= - 530 ? 14 : 10 + 2 * Math.cos( ( - z - 530 ) * 0.085 ),
	};
	const f = smooth( ( - z - 524 ) / 13 ) * smooth( ( z + 579 ) / 13 );
	const ext = 36 * f;
	return { ...base, x: base.x - ext * 0.5, width: base.width + ext * 0.5, high: base.high + 9 * f };

}

export function poolDistance( x, z, pool ) {

	return Math.hypot( ( x - pool.x ) / pool.rx, ( z - pool.z ) / pool.rz );

}

export function localWaterPool( x, y, z, terrain = null ) {

	if ( ! [ x, y, z ].every( Number.isFinite ) ) return null;
	return [ RESERVOIR, DEEP_LAKE ].find( ( pool ) => y < pool.surface + 4 && poolDistance( x, z, pool ) < 1.1 && ( ! terrain || terrain.heightAt( x, z ) < pool.surface ) ) ?? null;

}

export function localWaterAt( x, y, z, terrain = null ) {

	return localWaterPool( x, y, z, terrain )?.surface ?? null;

}

function nearestOnRoute( x, z, route ) {

	let best = Infinity, y = 0;
	for ( let i = 1; i < route.length; i ++ ) {

		const a = route[ i - 1 ], b = route[ i ];
		const dx = b[ 0 ] - a[ 0 ], dz = b[ 1 ] - a[ 1 ];
		const t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * dx + ( z - a[ 1 ] ) * dz ) / ( dx * dx + dz * dz ) ) );
		const d = Math.hypot( x - a[ 0 ] - dx * t, z - a[ 1 ] - dz * t );
		if ( d < best ) {

			best = d;
			y = a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t;

		}

	}

	return { d: best, y };

}

export function expeditionClearance( x, z ) {

	if ( SERVICE_PADS.some( ( s ) => Math.abs( x - s.x ) < s.rx + 2 && Math.abs( z - s.z ) < s.rz + 2 ) ) return true;
	if ( SERVICE_SPURS.some( ( r ) => nearestOnRoute( x, z, r ).d < 5 ) ) return true;
	if ( SCENERY_SITES.some( ( s ) => ! s.service && Math.hypot( x - s.x, z - s.z ) < ( s.file.includes( 'mountain' ) ? 6 : 2.6 ) * s.scale ) ) return true;
	if ( ROCK_SITES.some( ( s ) => Math.hypot( x - s.x, z - s.z ) < 5 * s.scale + 1 ) ) return true;
	if ( ART_SITES.some( ( s ) => Math.abs( x - s.x ) < s.rx + 5 && Math.abs( z - s.z ) < s.rz + 5 ) ) return true;
	if ( ( Math.abs( x - GROTTO_SITE.x ) < 10 && Math.abs( z - GROTTO_SITE.z ) < 22 ) || nearestOnRoute( x, z, GROTTO_SPUR ).d < 5 ) return true;
	if ( x < 78 || x > 465 || z > - 138 || z < - 695 ) return false;
	const cp = caveProfile( z );
	const cave = Math.abs( x - cp.x ) < cp.width + 5 && z >= CAVE.back - 5 && z <= CAVE.front + 5;
	return cave || Math.hypot( x - FOSSIL.x, z - FOSSIL.z ) < FOSSIL.r + 2 || EXPEDITION_ROUTES.some( ( r ) => nearestOnRoute( x, z, r ).d < 7 );

}

export function bakeAdventureIslet( terrain ) {

	const c = WORLD.cartographerIslet;
	const { res, origin, texel } = terrain;
	const minX = Math.max( 0, Math.floor( ( c.x - c.radius - origin ) / texel ) );
	const maxX = Math.min( res - 1, Math.ceil( ( c.x + c.radius - origin ) / texel ) );
	const minZ = Math.max( 0, Math.floor( ( c.z - c.radius - origin ) / texel ) );
	const maxZ = Math.min( res - 1, Math.ceil( ( c.z + c.radius - origin ) / texel ) );
	for ( let j = minZ; j <= maxZ; j ++ ) for ( let i = minX; i <= maxX; i ++ ) {

		const x = origin + ( i + 0.5 ) * texel, z = origin + ( j + 0.5 ) * texel;
		const dx = x - c.x, dz = z - c.z;
		const top = 9 - 0.0045 * ( dx * dx + dz * dz ) + 0.65 * Math.sin( dx * 0.08 ) * Math.sin( dz * 0.1 );
		const idx = j * res + i;
		if ( top <= terrain.heights[ idx ] ) continue;
		terrain.heights[ idx ] = top;
		terrain.rock[ idx ] = top > 5 ? 0.2 : 0;
		terrain.sand[ idx ] = top < 5 ? 255 : 170;
		terrain.seagrass[ idx ] = top < - 1.5 && top > - 9 ? 120 : 0;
		terrain.rubble[ idx ] = 0;
		terrain.gully[ idx ] = 0;
		terrain.path[ idx ] = 0;

	}

}

function gradePool( x, z, h ) {

	// mine reservoir
	const rr = poolDistance( x, z, RESERVOIR );
	if ( rr < 1.16 ) {

		const w = smooth( ( 1.16 - rr ) / 0.76 );
		h -= ( h - ( RESERVOIR.surface - RESERVOIR.depth ) ) * w;

	}

	// deep lake chamber
	const lr = poolDistance( x, z, DEEP_LAKE );
	if ( lr < 1.45 ) {

		const bank = Math.max( h, DEEP_LAKE.surface + 0.9 );
		const land = h + ( bank - h ) * ( 1 - smooth( ( lr - 1.12 ) / 0.33 ) );
		const w = 1 - smooth( ( lr - 0.35 ) / 0.77 );
		h = land + ( DEEP_LAKE.surface - DEEP_LAKE.depth - land ) * w;

	}

	return h;

}

export function bakeExpeditionTerrain( t ) {

	const { origin, res, texel, heights } = t;
	const j0 = Math.max( 0, Math.floor( ( - 705 - origin ) / texel ) ), j1 = Math.min( res, Math.ceil( ( - 90 - origin ) / texel ) );
	const i0 = Math.max( 0, Math.floor( ( 60 - origin ) / texel ) ), i1 = Math.min( res, Math.ceil( ( 475 - origin ) / texel ) );

	for ( let j = j0; j < j1; j ++ ) for ( let i = i0; i < i1; i ++ ) {

		const x = origin + ( i + 0.5 ) * texel, z = origin + ( j + 0.5 ) * texel, k = j * res + i;
		let h = heights[ k ];
		const a = nearestOnRoute( x, z, EXPEDITION_ROUTES[ 0 ] ), b = nearestOnRoute( x, z, EXPEDITION_ROUTES[ 1 ] );
		const s = a.d < b.d ? a : b;
		const w = 1 - smooth( ( s.d - 4 ) / 18 );
		if ( w > 0 ) {

			h += ( s.y - h ) * w;
			t.path[ k ] = Math.max( t.path[ k ], Math.round( 225 * ( 1 - smooth( ( s.d - 2 ) / 3 ) ) ) );
			t.rock[ k ] *= 1 - w * 0.7;

		}

		const cp = caveProfile( z );
		const xDist = Math.abs( x - cp.x );
		const zd = z < CAVE.back ? CAVE.back - z : z > CAVE.front ? z - CAVE.front : 0;
		const cw = ( 1 - smooth( ( xDist - cp.width ) / 12 ) ) * ( 1 - smooth( zd / 12 ) ) * ( z < - 540 ? smooth( ( b.d - 5 ) / 13 ) : 1 );
		if ( cw > 0 ) {

			h += ( cp.floor - h ) * cw;
			t.rock[ k ] = Math.max( t.rock[ k ], cw * 0.65 );
			t.path[ k ] = Math.max( t.path[ k ], Math.round( cw * 120 ) );

		}

		const fd = Math.hypot( x - FOSSIL.x, z - FOSSIL.z ), fw = 1 - smooth( ( fd - FOSSIL.r ) / 18 );
		if ( fw > 0 ) {

			h += ( FOSSIL.y + 1.1 * Math.sin( x * 0.09 ) * Math.sin( z * 0.07 ) - h ) * fw;
			t.rock[ k ] = Math.max( t.rock[ k ], fw * 0.38 );

		}

		const spur = nearestOnRoute( x, z, GROTTO_SPUR ), sw = 1 - smooth( ( spur.d - 3 ) / 7 );
		if ( sw > 0 ) {

			h += ( spur.y - h ) * sw;
			t.path[ k ] = Math.max( t.path[ k ], Math.round( 190 * sw ) );

		}

		for ( const site of [ ...ART_SITES, GROTTO_SITE ] ) {

			const ww = ( 1 - smooth( ( Math.abs( x - site.x ) - site.rx ) / 8 ) ) * ( 1 - smooth( ( Math.abs( z - site.z ) - site.rz ) / 8 ) );
			if ( ww > 0 ) {

				h += ( site.y - h ) * ww;
				t.rock[ k ] *= 1 - ww * 0.8;

			}

		}

		const oldHeight = h;
		for ( const r of SERVICE_SPURS ) {

			const n = nearestOnRoute( x, z, r ), rw = 1 - smooth( ( n.d - 2.5 ) / 8 );
			if ( rw > 0 ) {

				h += ( n.y - h ) * rw;
				t.path[ k ] = Math.max( t.path[ k ], Math.round( rw * 195 ) );

			}

		}

		for ( const site of SERVICE_PADS ) {

			const ww = ( 1 - smooth( ( Math.abs( x - site.x ) - site.rx ) / 8 ) ) * ( 1 - smooth( ( Math.abs( z - site.z ) - site.rz ) / 8 ) );
			if ( ww > 0 ) {

				h += ( site.y - h ) * ww;
				t.rock[ k ] *= 1 - ww * 0.8;

			}

		}

		h = oldHeight + ( h - oldHeight ) * smooth( ( s.d - 3 ) / 7 );
		if ( z < - 603 && z >= CAVE.back - 2 && xDist < cp.width ) {

			const ew = ( 1 - smooth( ( xDist - cp.width + 3 ) / 3 ) ) * smooth( ( - z - 603 ) / 4 ) * smooth( ( b.d - 5 ) / 10 );
			h += ( cp.floor - h ) * ew;

		}

		if ( z < - 618.5 && z >= CAVE.back - 2 && xDist < cp.width ) {

			const bank = smooth( ( - z - 618.5 ) / 2.5 ) * ( 1 - smooth( ( xDist - cp.width + 4 ) / 4 ) );
			h = Math.max( h, cp.floor + 7.5 * bank );

		}

		heights[ k ] = gradePool( x, z, h );

	}

	t.paths = [ ...t.paths, ...[ ...EXPEDITION_ROUTES, GROTTO_SPUR, ...SERVICE_SPURS ].map( ( r ) => ( { w: 4, pts: r.map( ( p ) => p.slice( 0, 2 ) ) } ) ) ];
	t.rockSites = t.rockSites.filter( ( s ) => ! expeditionClearance( s.x, s.z ) );

}
