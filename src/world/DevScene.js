// P2 engine test scene: proves the three.js WebGPU pipeline end to end
// (TSL materials, shadows, sky, post chain, Meshopt/KTX2 model loading).
// It is removed once the ocean (P3), sky (P4) and island (P5) systems land.

import * as THREE from 'three/webgpu';
import { positionLocal, sin, cos, time, vec3, mix, color, smoothstep, length, positionWorld, cameraPosition } from 'three/tsl';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { h } from '../ui/UIRoot.js';

const SHOWCASE_MODELS = [ 'ship/dutch-ship.glb', 'ship/sloop-large.glb', 'ship/quaternius-ship-large.glb' ];

export class DevScene {

	async init( game ) {

		const { scene, camera, render } = game;
		this.game = game;

		// sky + sun
		this.sun = new THREE.Vector3();
		this.sky = new SkyMesh();
		this.sky.scale.setScalar( 20000 );
		this.sky.turbidity.value = 4;
		this.sky.rayleigh.value = 1.6;
		this.sky.mieCoefficient.value = 0.004;
		this.sky.mieDirectionalG.value = 0.82;
		scene.add( this.sky );

		this.light = new THREE.DirectionalLight( 0xfff1d6, 3.2 );
		this.light.castShadow = true;
		this.light.shadow.mapSize.setScalar( render.quality.shadowMapSize );
		this.light.shadow.camera.left = this.light.shadow.camera.bottom = - 40;
		this.light.shadow.camera.right = this.light.shadow.camera.top = 40;
		this.light.shadow.camera.far = 400;
		this.light.shadow.bias = - 0.0004;
		scene.add( this.light, this.light.target );
		scene.add( new THREE.HemisphereLight( 0xbfdcff, 0x1d3445, 1.1 ) );
		this.setSun( 14, 200 );

		// placeholder sea: TSL vertex swell + depth-tinted colour (real FFT ocean arrives in P3)
		const geo = new THREE.PlaneGeometry( 6000, 6000, 256, 256 );
		geo.rotateX( - Math.PI / 2 );
		const mat = new THREE.MeshPhysicalNodeMaterial( { roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 } );
		const p = positionLocal;
		const wave = sin( p.x.mul( 0.035 ).add( time.mul( 0.9 ) ) ).mul( 0.6 )
			.add( sin( p.z.mul( 0.05 ).sub( time.mul( 1.1 ) ) ).mul( 0.35 ) )
			.add( cos( p.x.add( p.z ).mul( 0.11 ).add( time.mul( 1.7 ) ) ).mul( 0.12 ) );
		mat.positionNode = vec3( p.x, p.y.add( wave ), p.z );
		const dist = length( positionWorld.xz.sub( cameraPosition.xz ) );
		mat.colorNode = mix( color( 0x0e5a6b ), color( 0x04223a ), smoothstep( 20, 900, dist ) );
		this.sea = new THREE.Mesh( geo, mat );
		this.sea.receiveShadow = true;
		scene.add( this.sea );

		// a compressed model from the cloud pipeline, if available
		this.focus = new THREE.Vector3( 0, 2, 0 );
		const path = SHOWCASE_MODELS.find( ( m ) => game.assets.has( m ) );
		if ( path ) {

			try {

				const { scene: model } = await game.assets.instance( path );
				const box = new THREE.Box3().setFromObject( model );
				const size = box.getSize( new THREE.Vector3() );
				const s = 24 / Math.max( size.x, size.y, size.z );
				model.scale.setScalar( s );
				box.setFromObject( model );
				model.position.y -= box.min.y + size.y * s * 0.28;
				scene.add( model );
				this.model = model;
				this.focus.set( 0, size.y * s * 0.35, 0 );

			} catch ( e ) {

				console.warn( '[DevScene] model failed', e );

			}

		}

		if ( ! this.model ) {

			const box = new THREE.Mesh( new THREE.BoxGeometry( 6, 3, 14 ), new THREE.MeshStandardNodeMaterial( { color: 0x6b4a2b, roughness: 0.7 } ) );
			box.position.y = 0.8;
			box.castShadow = true;
			scene.add( box );
			this.model = box;

		}

		camera.position.set( 32, 12, 34 );
		this.controls = new OrbitControls( camera, render.canvas );
		this.controls.target.copy( this.focus );
		this.controls.enableDamping = true;
		this.controls.maxPolarAngle = Math.PI * 0.49;
		this.controls.minDistance = 8;
		this.controls.maxDistance = 400;
		this.controls.autoRotate = true;
		this.controls.autoRotateSpeed = 0.35;

		game.bus.on( 'game:change', ( state ) => {

			this.controls.autoRotate = state === 'menu';
			this._hint?.remove();
			if ( state === 'playing' ) {

				game.input.exitLock(); // the test scene uses orbit controls, not mouse look
				this._hint = h( 'div.sw-hint-card.sw-panel', h( 'h4', { i18n: 'dev.scene' } ), h( 'div', { i18n: 'dev.hint' } ) );
				game.ui.hud.append( this._hint );

			}

		} );

	}

	setSun( elevationDeg, azimuthDeg ) {

		const phi = THREE.MathUtils.degToRad( 90 - elevationDeg );
		const theta = THREE.MathUtils.degToRad( azimuthDeg );
		this.sun.setFromSphericalCoords( 1, phi, theta );
		this.sky.sunPosition.value.copy( this.sun );
		this.light.position.copy( this.sun ).multiplyScalar( 200 );

	}

	update( dt ) {

		this.controls.update( dt );
		this.light.target.position.copy( this.controls.target );
		this.light.position.copy( this.sun ).multiplyScalar( 200 ).add( this.controls.target );

	}

}

