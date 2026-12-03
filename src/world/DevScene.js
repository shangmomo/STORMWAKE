// Interim camera + showcase used until the player and ship systems land (P6).
// Orbit camera around a compressed model that floats on the CPU water query, which
// visibly verifies that physics heights match the rendered waves.

import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { h } from '../ui/UIRoot.js';

const SHOWCASE_MODELS = [ 'ship/dutch-ship.glb', 'ship/quaternius-ship-large.glb', 'ship/sloop-large.glb' ];

export class DevScene {

	async init( game ) {

		const { scene, camera, render } = game;
		this.game = game;
		this.root = new THREE.Group();
		this.model = null;
		this.draft = 0;
		scene.add( this.root );

		const path = SHOWCASE_MODELS.find( ( m ) => game.assets.has( m ) );
		if ( path ) {

			try {

				const { scene: model } = await game.assets.instance( path );
				const box = new THREE.Box3().setFromObject( model );
				const size = box.getSize( new THREE.Vector3() );
				const s = 30 / Math.max( size.x, size.z );
				model.scale.setScalar( s );
				box.setFromObject( model );
				model.position.y = - box.min.y - size.y * s * 0.22; // sit in the water, not on it
				this.root.add( model );
				this.model = model;

			} catch ( e ) {

				console.warn( '[showcase] model failed', e );

			}

		}

		if ( ! this.model ) {

			const hull = new THREE.Mesh( new THREE.BoxGeometry( 6, 2.4, 16 ), new THREE.MeshStandardNodeMaterial( { color: 0x6b4a2b, roughness: 0.7 } ) );
			hull.position.y = 0.3;
			hull.castShadow = true;
			this.root.add( hull );
			this.model = hull;

		}

		camera.position.set( 38, 11, 42 );
		this.controls = new OrbitControls( camera, render.canvas );
		this.controls.target.set( 0, 3, 0 );
		this.controls.enableDamping = true;
		this.controls.maxPolarAngle = Math.PI * 0.5;
		this.controls.minDistance = 6;
		this.controls.maxDistance = 600;
		this.controls.autoRotate = true;
		this.controls.autoRotateSpeed = 0.3;

		game.bus.on( 'game:change', ( state ) => {

			this.controls.autoRotate = state === 'menu';
			this._hint?.remove();
			if ( state === 'playing' ) {

				game.input.exitLock(); // orbit controls, not mouse look
				this._hint = h( 'div.sw-hint-card.sw-panel', h( 'h4', { i18n: 'dev.scene' } ), h( 'div', { i18n: 'dev.hint' } ) );
				game.ui.hud.append( this._hint );

			}

		} );

		this._n = new THREE.Vector3();
		this._q = new THREE.Quaternion();
		this._up = new THREE.Vector3( 0, 1, 0 );

	}

	update( dt, game ) {

		// float on the water: height from the hull centre, tilt from a wide normal sample
		if ( game.water ) {

			const s = game.water.sample( 0, 0, { height: 0, normal: this._n }, 6 );
			this.root.position.y += ( s.height - this.root.position.y ) * Math.min( 1, dt * 3 );
			this._q.setFromUnitVectors( this._up, s.normal );
			this.root.quaternion.slerp( this._q, Math.min( 1, dt * 2 ) );

		}

		this.controls.update( dt );
		// keep the camera above the swell
		if ( game.water && ! game.qs.has( 'dive' ) ) {

			const p = game.camera.position;
			const minY = game.water.heightAt( p.x, p.z ) + 1.2;
			if ( p.y < minY ) p.y = minY;

		}

	}

}
