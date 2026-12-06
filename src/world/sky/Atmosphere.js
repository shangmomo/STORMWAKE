// Shared atmosphere state (TSL uniforms + CPU mirror) used by the sky, the
// ocean, fog and later the weather and underwater systems, so every surface
// agrees on sun/moon direction, light colour and horizon colour.

import { Color, Vector3 } from 'three/webgpu';
import { uniform } from 'three/tsl';

export const atmosphere = {
	sunDir: uniform( new Vector3( 0.3, 0.5, 0.8 ).normalize() ),
	moonDir: uniform( new Vector3( - 0.3, 0.5, - 0.8 ).normalize() ),
	sunColor: uniform( new Color( 1, 0.95, 0.85 ) ),
	sunIntensity: uniform( 3 ),
	overcast: uniform( 0 ), // 0 clear … 1 heavy overcast / storm
	fogColor: uniform( new Color( 0.6, 0.72, 0.85 ) ),
	fogDensity: uniform( 0.00022 ), // extinction per metre above water
	waterLevel: uniform( 0 ),
	night: uniform( 0 ), // 0 day … 1 full night
	twilight: uniform( 0 ), // peaks around sunrise and sunset (0…1)
	flash: uniform( 0 ), // lightning flash 0…~1.4
};

const smooth = ( a, b, x ) => {

	const t = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) );
	return t * t * ( 3 - 2 * t );

};

const tmp = new Color();
const DAY_HORIZON = new Color( 0.48, 0.66, 0.84 );
const SUNSET_HORIZON = new Color( 0.96, 0.48, 0.24 );
const NIGHT_HORIZON = new Color( 0.04, 0.07, 0.13 );
const STORM_HORIZON = new Color( 0.2, 0.24, 0.29 );
const SUN_DAY = new Color( 1, 0.96, 0.88 );
const SUN_LOW = new Color( 1, 0.48, 0.22 );

/**
 * Recompute derived colours from the sun direction and overcast amount.
 * Called by the sky whenever time of day or weather changes.
 */
export function updateAtmosphere( sunDir, overcast = atmosphere.overcast.value ) {

	atmosphere.sunDir.value.copy( sunDir );
	atmosphere.overcast.value = overcast;
	// moon stays comfortably above the horizon at night so it illuminates the sea
	atmosphere.moonDir.value.set( - sunDir.x, Math.max( 0.32, - sunDir.y * 0.85 + 0.15 ), - sunDir.z + 0.25 ).normalize();

	const h = sunDir.y;
	const day = smooth( - 0.06, 0.24, h );
	const low = 1 - smooth( - 0.02, 0.32, h );
	const night = 1 - smooth( - 0.14, 0.04, h );
	// warm twilight band centred around the horizon (elevation -8° … +14°)
	const twilight = smooth( - 0.15, - 0.02, h ) * ( 1 - smooth( 0.04, 0.28, h ) );

	atmosphere.night.value = night;
	atmosphere.twilight.value = twilight;

	atmosphere.sunColor.value.copy( SUN_DAY ).lerp( SUN_LOW, Math.min( 1, low * 0.95 ) );
	atmosphere.sunIntensity.value = 2.8 * day * ( 1 - 0.82 * overcast );

	tmp.copy( DAY_HORIZON ).lerp( SUNSET_HORIZON, Math.min( 1, twilight * 1.15 ) );
	tmp.multiplyScalar( 0.35 + 0.65 * day );
	tmp.lerp( NIGHT_HORIZON, night * 0.92 );
	tmp.lerp( STORM_HORIZON.clone().multiplyScalar( 0.28 + 0.72 * day ), overcast * 0.85 );
	atmosphere.fogColor.value.copy( tmp );
	atmosphere.fogDensity.value = 0.00018 + overcast * 0.00085;

}

export function sunDirection( elevationDeg, azimuthDeg, out = new Vector3() ) {

	const phi = ( ( 90 - elevationDeg ) * Math.PI ) / 180;
	const theta = ( azimuthDeg * Math.PI ) / 180;
	return out.setFromSphericalCoords( 1, phi, theta );

}
