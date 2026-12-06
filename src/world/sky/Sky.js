// Sky dome, sun/moon light, image-based lighting and fog.
//
// Builds on three.js SkyMesh (TSL) and layers:
//   - warm twilight horizon scatter around sunrise/sunset
//   - moonlit indigo night sky + moon halo (so the baked PMREM keeps the night sea readable)
//   - brooding slate-grey storm darkening driven by overcast + internal lightning glow
//   - camera-following shadow light (sun by day, moon by night)

import * as THREE from 'three/webgpu';
import { Fn, cameraPosition, dot, float, max, mix, normalize, positionWorld, pow, saturate, smoothstep, vec3, vec4 } from 'three/tsl';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import { atmosphere, updateAtmosphere, sunDirection } from './Atmosphere.js';

const ENV_SIZE = 256;

function decorateSkyMaterial( sky ) {

	const baseNode = sky.material.colorNode;
	const { sunDir, moonDir, overcast, night, twilight, flash } = atmosphere;

	sky.material.colorNode = Fn( () => {

		const dir = normalize( positionWorld.sub( cameraPosition ) );
		const y = max( dir.y, 0 );
		const base = baseNode.rgb;

		// soften harsh noon brightness so tropical sky stays vivid blue instead of clipping white
		const noonTrim = mix( float( 1 ), float( 0.62 ), smoothstep( 0.25, 0.85, sunDir.y ) );
		let col = base.mul( noonTrim ).toVar();

		// warm golden/coral twilight horizon glow around sunrise & sunset
		const sunHoriz = saturate( dot( normalize( vec3( dir.x, 0, dir.z ) ), normalize( vec3( sunDir.x, 0, sunDir.z ) ) ) );
		const horizonBand = smoothstep( 0, 0.42, y ).oneMinus();
		const duskGlow = vec3( 1.25, 0.46, 0.16 ).mul( horizonBand ).mul( sunHoriz.pow( 2 ).mul( 0.85 ).add( 0.25 ) );
		col.addAssign( duskGlow.mul( twilight ).mul( overcast.mul( 0.7 ).oneMinus() ) );

		// moonlit indigo night sky (also populates the PMREM env map for night ocean reflections)
		const nightZenith = vec3( 0.016, 0.032, 0.075 );
		const nightHorizon = vec3( 0.045, 0.078, 0.145 );
		const nightDome = mix( nightHorizon, nightZenith, pow( y, 0.5 ) );
		const moonHalo = vec3( 0.2, 0.28, 0.44 ).mul( pow( saturate( dot( dir, moonDir ) ), 10 ).mul( 0.8 ) );
		col.assign( mix( col, nightDome.add( moonHalo ), night.mul( 0.94 ) ) );

		// storm / overcast darkening: blend away the bright white SkyMesh sheet into brooding clouds
		const dayLight = mix( float( 0.18 ), float( 1 ), night.oneMinus() );
		const stormZenith = vec3( 0.09, 0.12, 0.17 ).mul( dayLight );
		const stormHorizon = vec3( 0.24, 0.28, 0.34 ).mul( dayLight );
		const stormDome = mix( stormHorizon, stormZenith, pow( y, 0.45 ) );
		// keep subtle cloud texture contrast from the underlying SkyMesh luminance
		const luma = dot( base, vec3( 0.299, 0.587, 0.114 ) ).div( 4 ).clamp( 0.72, 1.25 );
		const overcastMask = smoothstep( 0.25, 0.95, overcast ).mul( 0.86 );
		col.assign( mix( col, stormDome.mul( luma ), overcastMask ) );

		// lightning illuminates the cloud canopy from within
		col.addAssign( vec3( 0.45, 0.55, 0.72 ).mul( flash ).mul( smoothstep( 0, 0.35, y ).mul( 0.7 ).add( 0.3 ) ) );

		return vec4( col, 1 );

	} )();

}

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

		// second dome in its own scene, used only to bake the PMREM environment map
		this.envScene = new THREE.Scene();
		this.envSky = this._makeSky();
		this.envSky.scale.setScalar( 900 );
		this.envScene.add( this.envSky );
		this.pmrem = new THREE.PMREMGenerator( render.renderer );
		this.envTarget = null;

		this.sun = new THREE.DirectionalLight( 0xffffff, 2.8 );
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

		// lightning briefly brightens the frame
		render.post.addStage( 'flash', ( color ) => vec4( color.rgb.mul( atmosphere.flash.mul( 0.85 ).add( 1 ) ), color.a ) );

	}

	_makeSky() {

		const sky = new SkyMesh();
		sky.turbidity.value = 3.2;
		sky.rayleigh.value = 1.6;
		sky.mieCoefficient.value = 0.004;
		sky.mieDirectionalG.value = 0.8;
		sky.cloudCoverage.value = 0.35;
		sky.cloudDensity.value = 0.45;
		decorateSkyMaterial( sky );
		return sky;

	}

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
		this.sky.turbidity.value = 3.2 + v * 5.5;
		this.sky.rayleigh.value = 1.6 * ( 1 - v * 0.65 );
		this.sky.cloudCoverage.value = 0.32 + v * 0.62;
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

		const cam = game.camera.position;
		const night = atmosphere.night.value;
		const flash = atmosphere.flash.value;
		this.focus.set( Math.round( cam.x / 4 ) * 4, 0, Math.round( cam.z / 4 ) * 4 );
		this.sun.target.position.copy( this.focus );

		if ( this.sunDir.y > - 0.02 ) {

			this.sun.position.copy( this.sunDir ).multiplyScalar( 300 ).add( this.focus );
			this.sun.color.copy( atmosphere.sunColor.value );
			this.sun.intensity = atmosphere.sunIntensity.value + flash * 4;

		} else {

			this.sun.position.copy( atmosphere.moonDir.value ).multiplyScalar( 300 ).add( this.focus );
			this.sun.color.setRGB( 0.6, 0.74, 1 );
			this.sun.intensity = 0.75 * night * ( 1 - this.overcast * 0.75 ) + flash * 4;

		}

		this.hemi.intensity = 0.22 + 0.28 * ( 1 - night ) + flash * 1.4;
		// eye adaptation: slightly lower at noon, gently raised at night & during storms
		const noon = Math.max( 0, this.sunDir.y );
		game.render.renderer.toneMappingExposure = 0.44 - noon * 0.06 + night * 0.55 + this.overcast * 0.1;

		const fog = game.scene.fog;
		fog.color.copy( atmosphere.fogColor.value );
		fog.density = atmosphere.fogDensity.value;

		if ( this.sunDir.angleTo( this._bakedDir ) > 0.02 || Math.abs( this.overcast - this._bakedOvercast ) > 0.03 ) this._bake();

	}

	dispose() {

		this.pmrem.dispose();
		this.envTarget?.dispose();

	}

}
