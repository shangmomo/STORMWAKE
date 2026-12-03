// Shared atmosphere state (TSL uniforms + CPU mirror) used by the sky, the
// ocean, fog and later the weather and underwater systems, so every surface
// agrees on sun direction, light colour and horizon colour.

import { Color, Vector3 } from 'three/webgpu';
import { uniform } from 'three/tsl';

export const atmosphere = {
	sunDir: uniform( new Vector3( 0.3, 0.5, 0.8 ).normalize() ),
	sunColor: uniform( new Color( 1, 0.95, 0.85 ) ),
	sunIntensity: uniform( 3 ),
	overcast: uniform( 0 ), // 0 clear … 1 heavy overcast / storm
	fogColor: uniform( new Color( 0.6, 0.72, 0.85 ) ),
	fogDensity: uniform( 0.00022 ), // extinction per metre above water
	waterLevel: uniform( 0 ),
	night: uniform( 0 ), // 0 day … 1 full night
};

const smooth = ( a, b, x ) => {

	const t = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) );
	return t * t * ( 3 - 2 * t );

};

const tmp = new Color();
const DAY_HORIZON = new Color( 0.56, 0.7, 0.86 );
const SUNSET_HORIZON = new Color( 0.98, 0.58, 0.36 );
const NIGHT_HORIZON = new Color( 0.012, 0.02, 0.035 );
const STORM_HORIZON = new Color( 0.34, 0.38, 0.42 );
const SUN_DAY = new Color( 1, 0.96, 0.88 );
const SUN_LOW = new Color( 1, 0.55, 0.28 );

/**
 * Recompute derived colours from the sun direction and overcast amount.
 * Called by the sky whenever time of day or weather changes.
 */
export function updateAtmosphere( sunDir, overcast = atmosphere.overcast.value ) {

	atmosphere.sunDir.value.copy( sunDir );
	atmosphere.overcast.value = overcast;
	const h = sunDir.y;
	const day = smooth( - 0.08, 0.25, h );
	const low = 1 - smooth( 0.02, 0.32, h );
	atmosphere.night.value = 1 - smooth( - 0.12, 0.04, h );

	atmosphere.sunColor.value.copy( SUN_DAY ).lerp( SUN_LOW, low * day );
	atmosphere.sunIntensity.value = 3.2 * day * ( 1 - 0.8 * overcast );

	tmp.copy( DAY_HORIZON ).lerp( SUNSET_HORIZON, low * 0.85 ).multiplyScalar( 0.25 + 0.75 * day );
	tmp.lerp( NIGHT_HORIZON, atmosphere.night.value );
	tmp.lerp( STORM_HORIZON.clone().multiplyScalar( 0.2 + 0.8 * day ), overcast * 0.8 );
	atmosphere.fogColor.value.copy( tmp );
	atmosphere.fogDensity.value = 0.00018 + overcast * 0.0009;

}

export function sunDirection( elevationDeg, azimuthDeg, out = new Vector3() ) {

	const phi = ( ( 90 - elevationDeg ) * Math.PI ) / 180;
	const theta = ( azimuthDeg * Math.PI ) / 180;
	return out.setFromSphericalCoords( 1, phi, theta );

}
