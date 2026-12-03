// three.js WebGPURenderer setup with automatic WebGL2 fallback.
//
// WebGPU is used when the browser exposes an adapter; otherwise (or with
// ?webgl in the URL) the same TSL materials compile to WebGL2.

import * as THREE from 'three/webgpu';
import { PostFX } from './PostFX.js';
import { QUALITY_PRESETS, resolveQuality, isMobileDevice } from './Quality.js';

async function hasWebGPU() {

	if ( typeof navigator === 'undefined' || ! navigator.gpu ) return false;
	try {

		return !! ( await navigator.gpu.requestAdapter( { powerPreference: 'high-performance' } ) );

	} catch {

		return false;

	}

}

export class RenderContext {

	constructor( container, bus ) {

		this.container = container;
		this.bus = bus;
		this.renderer = null;
		this.post = null;
		this.backend = 'none';
		this.qualityName = 'medium';
		this.quality = QUALITY_PRESETS.medium;
		this.scene = null;
		this.camera = null;
		this._onResize = () => this.resize();

	}

	async init( { forceWebGL = false, qualitySetting = 'auto' } = {} ) {

		const webgpu = ! forceWebGL && await hasWebGPU();
		const renderer = new THREE.WebGPURenderer( {
			antialias: false,
			forceWebGL: ! webgpu,
			powerPreference: 'high-performance',
		} );
		await renderer.init();

		renderer.toneMapping = THREE.ACESFilmicToneMapping;
		// the physically based sky outputs HDR radiance; 0.5 matches three's sky references
		renderer.toneMappingExposure = 0.5;
		renderer.outputColorSpace = THREE.SRGBColorSpace;
		renderer.shadowMap.enabled = true;
		renderer.shadowMap.type = THREE.PCFSoftShadowMap;
		renderer.domElement.classList.add( 'game-canvas' );
		renderer.domElement.tabIndex = 0;
		this.container.prepend( renderer.domElement );

		this.renderer = renderer;
		this.backend = renderer.backend?.isWebGPUBackend ? 'webgpu' : 'webgl2';
		this.post = new PostFX( renderer );
		this.setQuality( qualitySetting );
		addEventListener( 'resize', this._onResize );
		this.resize();
		return this;

	}

	get canvas() {

		return this.renderer.domElement;

	}

	setQuality( setting ) {

		this.qualityName = resolveQuality( setting, { backend: this.backend, mobile: isMobileDevice() } );
		this.quality = QUALITY_PRESETS[ this.qualityName ];
		this.renderer.shadowMap.enabled = this.quality.shadows;
		this.resize();
		if ( this.scene && this.camera ) this.post.setup( this.scene, this.camera, this.quality );
		this.bus?.emit( 'render:quality', this.qualityName, this.quality );

	}

	/** Set the scene and camera that the post chain renders. */
	setView( scene, camera ) {

		this.scene = scene;
		this.camera = camera;
		this.post.setup( scene, camera, this.quality );
		this.resize();

	}

	resize() {

		if ( ! this.renderer ) return;
		const w = this.container.clientWidth || innerWidth || 1;
		const h = this.container.clientHeight || innerHeight || 1;
		if ( w < 2 || h < 2 ) return; // hidden / zero-size container: keep the last valid size
		const ratio = Math.min( devicePixelRatio || 1, this.quality.maxPixelRatio ) * this.quality.renderScale;
		this.renderer.setPixelRatio( ratio );
		this.renderer.setSize( w, h, false );
		this.renderer.domElement.style.width = '100%';
		this.renderer.domElement.style.height = '100%';
		if ( this.camera?.isPerspectiveCamera ) {

			this.camera.aspect = w / h;
			this.camera.updateProjectionMatrix();

		}

		this.bus?.emit( 'render:resize', w, h );

	}

	/** Compile every pipeline in the scene up front (avoids hitches on first sight). */
	async precompile() {

		if ( this.scene && this.camera ) await this.renderer.compileAsync( this.scene, this.camera );

	}

	render() {

		if ( this.scene && this.camera ) this.post.render();

	}

	setAnimationLoop( fn ) {

		this.renderer.setAnimationLoop( fn );

	}

	get info() {

		const i = this.renderer.info;
		return { backend: this.backend, quality: this.qualityName, calls: i.render.drawCalls ?? i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures };

	}

	dispose() {

		removeEventListener( 'resize', this._onResize );
		this.post?.dispose();
		this.renderer?.dispose();

	}

}
