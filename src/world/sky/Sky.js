// Sky dome, sun light, image-based lighting and fog.
//
// P3 scope: physically based sky (three.js SkyMesh, TSL), a shadow-casting sun
// that follows the camera, PMREM environment re-baked only when the sun or
// weather actually changes, and exponential fog matched to the horizon.
// P4 extends this with the day/night cycle, moon and stars, clouds and weather.

import * as THREE from 'three/webgpu';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import { atmosphere, updateAtmosphere, sunDirection } from './Atmosphere.js';

const ENV_SIZE = 256;

export class Sky {

	constructor( { elevation = 22, azimuth = 210 } = {} ) {

		this.elevation = elevation;
		this.azimuth = azimuth;
		this.overcast = 0;
		this.sunDir = new THREE.Vector3();
		this._bakedDir = new THREE.Vector3( 0, - 1, 0 );
		this._bakedOvercast = - 1;
		this.focus = new THREE.Vector3();

	}

	init( game ) {

		const { scene, render } = game;
		this.game = game;

		this.sky = this._makeSky();
		this.sky.scale.setScalar( 25000 );
		scene.add( this.sky );

		// second dome in its own scene, used only to bake the environment map
		this.envScene = new THREE.Scene();
		this.envSky = this._makeSky();
		this.envSky.scale.setScalar( 900 );
		this.envScene.add( this.envSky );
		this.pmrem = new THREE.PMREMGenerator( render.renderer );
		this.envTarget = null;

		this.sun = new THREE.DirectionalLight( 0xffffff, 3 );
		this.sun.castShadow = true;
		this._configureShadow( render.quality );
		scene.add( this.sun, this.sun.target );

		this.hemi = new THREE.HemisphereLight( 0xbcd6ff, 0x1a2f3d, 0.35 );
		scene.add( this.hemi );

		scene.fog = new THREE.FogExp2( atmosphere.fogColor.value.getHex(), atmosphere.fogDensity.value );
		scene.environmentIntensity = 1;
		game.bus.on( 'render:quality', ( name, q ) => this._configureShadow( q ) );

		this.setSun( this.elevation, this.azimuth );
		this._bake();

	}

	_makeSky() {

		const sky = new SkyMesh();
		sky.turbidity.value = 3.5;
		sky.rayleigh.value = 1.4;
		sky.mieCoefficient.value = 0.004;
		sky.mieDirectionalG.value = 0.8;
		sky.cloudCoverage.value = 0.35;
		sky.cloudDensity.value = 0.45;
		return sky;

	}

	/** Copy the visible sky's parameters to the bake-only dome (no sun disc: glints come from the sun light). */
	_syncEnvSky() {

		for ( const k of [ 'turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG', 'cloudCoverage', 'cloudDensity', 'cloudScale', 'cloudSpeed', 'cloudElevation' ] ) {

			if ( this.sky[ k ] && this.envSky[ k ] ) this.envSky[ k ].value = this.sky[ k ].value;

		}

		this.envSky.sunPosition.value.copy( this.sky.sunPosition.value );
		this.envSky.showSunDisc.value = 0;

	}

	_configureShadow( q ) {

		const s = this.sun.shadow;
		s.mapSize.setScalar( q.shadowMapSize );
		const d = q.shadowDistance * 0.5;
		s.camera.left = s.camera.bottom = - d;
		s.camera.right = s.camera.top = d;
		s.camera.near = 1;
		s.camera.far = 600;
		s.bias = - 0.0003;
		s.normalBias = 0.02;
		s.camera.updateProjectionMatrix();
		s.map?.dispose();
		s.map = null;

	}

	setSun( elevation, azimuth ) {

		this.elevation = elevation;
		this.azimuth = azimuth;
		sunDirection( elevation, azimuth, this.sunDir );
		this.sky.sunPosition.value.copy( this.sunDir );
		updateAtmosphere( this.sunDir, this.overcast );

	}

	setOvercast( v ) {

		this.overcast = v;
		this.sky.turbidity.value = 3.5 + v * 6;
		this.sky.rayleigh.value = 1.4 * ( 1 - v * 0.6 );
		this.sky.cloudCoverage.value = 0.35 + v * 0.6;
		updateAtmosphere( this.sunDir, v );

	}

	_bake() {

		this._syncEnvSky();
		this.envTarget = this.pmrem.fromScene( this.envScene, 0, 0.1, 2000, { size: ENV_SIZE, renderTarget: this.envTarget } );
		this.game.scene.environment = this.envTarget.texture;
		this._bakedDir.copy( this.sunDir );
		this._bakedOvercast = this.overcast;

	}

	get envTexture() {

		return this.envTarget?.texture || null;

	}

	update( dt, game ) {

		// sun light + shadow frustum follow the camera
		const cam = game.camera.position;
		this.focus.set( Math.round( cam.x / 4 ) * 4, 0, Math.round( cam.z / 4 ) * 4 );
		this.sun.target.position.copy( this.focus );
		this.sun.position.copy( this.sunDir ).multiplyScalar( 300 ).add( this.focus );
		this.sun.color.copy( atmosphere.sunColor.value );
		this.sun.intensity = atmosphere.sunIntensity.value;
		this.hemi.intensity = 0.15 + 0.3 * ( 1 - atmosphere.night.value );

		const fog = game.scene.fog;
		fog.color.copy( atmosphere.fogColor.value );
		fog.density = atmosphere.fogDensity.value;

		if ( this.sunDir.angleTo( this._bakedDir ) > 0.01 || Math.abs( this.overcast - this._bakedOvercast ) > 0.03 ) this._bake();

	}

	dispose() {

		this.pmrem.dispose();
		this.envTarget?.dispose();

	}

}
