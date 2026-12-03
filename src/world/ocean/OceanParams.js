// Ocean tunables and sea-state presets.
//
// FFT core adapted from iodiot/webgpu-ocean (MIT, https://github.com/iodiot/webgpu-ocean).
// The FFT kernel is specialised for N = 256 (8 radix-2 Stockham stages).

export const FFT_SIZE = 256;
export const FFT_LOG2 = 8;

/**
 * Three cascades of different patch sizes, summed to hide tiling and cover
 * ~250 m swell down to ~5 cm ripples. Non-integer ratios so repeats never align.
 */
export const CASCADE_SIZES = [ 250, 37, 7.3 ];
export const CASCADES = CASCADE_SIZES.length;

/** Wavenumber band [kMin, kMax) owned by each cascade, so every wave is simulated once. */
export function cascadeBands() {

	const bands = [];
	for ( let i = 0; i < CASCADES; i ++ ) {

		const kMin = i === 0 ? 0 : ( 6 * 2 * Math.PI ) / CASCADE_SIZES[ i ];
		const kMax = i === CASCADES - 1 ? 1e9 : ( 6 * 2 * Math.PI ) / CASCADE_SIZES[ i + 1 ];
		bands.push( [ kMin, kMax ] );

	}

	return bands;

}

/**
 * Sea states driven by the weather system (P4). Values interpolate smoothly
 * between presets; spectrum keys trigger a cheap GPU re-bake of h0.
 */
export const SEA_STATES = {
	calm: { windSpeed: 4, fetch: 40, waveScale: 0.9, spread: 0.25, choppiness: 0.75, foamAmount: 0.12, foamDecay: 1.6 },
	breeze: { windSpeed: 8.5, fetch: 120, waveScale: 1, spread: 0.2, choppiness: 1, foamAmount: 0.4, foamDecay: 1.0 },
	rough: { windSpeed: 14, fetch: 250, waveScale: 1, spread: 0.16, choppiness: 1.15, foamAmount: 0.55, foamDecay: 0.8 },
	storm: { windSpeed: 21, fetch: 400, waveScale: 1, spread: 0.12, choppiness: 1.25, foamAmount: 0.65, foamDecay: 0.6 },
};

export const SPECTRUM_KEYS = [ 'windSpeed', 'windDirection', 'fetch', 'waveScale', 'spread' ];

export function defaultOceanParams() {

	return { windDirection: 30, ...SEA_STATES.breeze };

}

/** Water optics shared by the surface, underwater fog and caustics. */
export const WATER_OPTICS = {
	deep: [ 0.004, 0.03, 0.05 ], // body colour of deep water (linear)
	scatter: [ 0.02, 0.2, 0.17 ], // subsurface scattering tint on lit crests
	shallow: [ 0.1, 0.55, 0.5 ], // tint of thin water over sand
	absorption: [ 0.45, 0.09, 0.06 ], // Beer–Lambert extinction per metre (red dies first)
	foam: [ 0.86, 0.9, 0.92 ],
};
