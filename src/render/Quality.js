// Graphics quality presets. Every rendering system reads its knobs from here
// instead of scattering ?query flags (the legacy game had dozens).

export const QUALITY_PRESETS = {
	low: {
		maxPixelRatio: 1, renderScale: 0.75, aa: 'fxaa', bloom: false, ao: false,
		shadows: true, shadowMapSize: 1024, shadowDistance: 60,
		oceanResolution: 128, oceanCascades: 2, drawDistance: 1400,
		vegetationDensity: 0.35, cloudSteps: 24, maxLights: 4,
	},
	medium: {
		maxPixelRatio: 1, renderScale: 1, aa: 'traa', bloom: true, ao: false,
		shadows: true, shadowMapSize: 2048, shadowDistance: 90,
		oceanResolution: 256, oceanCascades: 3, drawDistance: 2200,
		vegetationDensity: 0.65, cloudSteps: 40, maxLights: 8,
	},
	high: {
		maxPixelRatio: 1.5, renderScale: 1, aa: 'traa', bloom: true, ao: true,
		shadows: true, shadowMapSize: 2048, shadowDistance: 140,
		oceanResolution: 256, oceanCascades: 4, drawDistance: 3000,
		vegetationDensity: 0.85, cloudSteps: 56, maxLights: 12,
	},
	ultra: {
		maxPixelRatio: 2, renderScale: 1, aa: 'traa', bloom: true, ao: true,
		shadows: true, shadowMapSize: 4096, shadowDistance: 200,
		oceanResolution: 512, oceanCascades: 4, drawDistance: 4000,
		vegetationDensity: 1, cloudSteps: 72, maxLights: 16,
	},
};

/** Resolve the 'auto' setting from the backend and device class. */
export function resolveQuality( setting, { backend = 'webgpu', mobile = false } = {} ) {

	if ( setting && setting !== 'auto' && QUALITY_PRESETS[ setting ] ) return setting;
	if ( mobile ) return 'low';
	return backend === 'webgpu' ? 'high' : 'medium';

}

export function isMobileDevice() {

	if ( typeof navigator === 'undefined' ) return false;
	return /Android|iPhone|iPad|iPod|Mobile/i.test( navigator.userAgent ) || ( navigator.maxTouchPoints > 1 && /Macintosh/.test( navigator.userAgent ) );

}
