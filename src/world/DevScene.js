// Interim camera + moored ship showcase used until the player & ship systems land (P6).
// Frames the tropical harbour, timber pier, painted cottages, beach and moored vessel.
// Supports ?view=bay|pier|beach|village|aerial|reef for quick camera inspection.

import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { WORLD } from './WorldLayout.js';
import { h } from '../ui/UIRoot.js';

const SHOWCASE_MODELS = [ 'ship/dutch-ship.glb', 'ship/quaternius-ship-large.glb', 'ship/sloop-large.glb' ];

const VIEWS = {
	bay: { pos: [ 115, 28, 95 ], target: [ 38, 6, - 45 ] },
	pier: { pos: [ 55, 4.4, - 42 ], target: [ 58, 2.5, 45 ] },
	beach: { pos: [ - 48, 3.2, - 38 ], target: [ 60, 8, - 110 ] },
	village: { pos: [ 48, 18, - 48 ], target: [ 40, 8, - 125 ] },
	aerial: { pos: [ 210, 145, 220 ], target: [ 10, 15, - 180 ] },
	reef: { pos: [ - 45, 16, 95 ], target: [ - 78, - 2, 58 ] },
};

export class DevScene {

	async init( game ) {

		const { scene, camera, render } = game;
		this.game = game;
		this.root = new THREE.Group();
		this.model = null;
		this.dock = WORLD.boatDock.position;
		this.root.position.set( this.dock.x, 0, this.dock.z );
		scene.add( this.root );

		const path = SHOWCASE_MODELS.find( ( m ) => game.assets.has( m ) );
		if ( path ) {

			try {

				const { scene: model } = await game.assets.instance( path );
				const box = new THREE.Box3().setFromObject( model );
				const size = box.getSize( new THREE.Vector3() );
				const s = 26 / Math.max( size.x, size.z );
				model.scale.setScalar( s );
				box.setFromObject( model );
				model.position.y = - box.min.y - size.y * s * 0.24;
				this.root.add( model );
				this.model = model;

			} catch ( e ) {

				console.warn( '[showcase] model failed', e );

			}

		}

		if ( ! this.model ) {

			// simple wooden sloop hull + mast placeholder when running without downloaded GLBs
			const woodMat = new THREE.MeshStandardNodeMaterial( { color: 0x5c3a21, roughness: 0.72 } );
			const sailMat = new THREE.MeshStandardNodeMaterial( { color: 0xefe6d2, roughness: 0.85, side: THREE.DoubleSide } );
			const hull = new THREE.Mesh( new THREE.BoxGeometry( 4.6, 2.2, 13 ), woodMat );
			hull.position.y = 0.4;
			hull.castShadow = true;
			const mast = new THREE.Mesh( new THREE.CylinderGeometry( 0.16, 0.22, 11, 10 ), woodMat );
			mast.position.set( 0, 6.2, 0.5 );
			mast.castShadow = true;
			const sail = new THREE.Mesh( new THREE.PlaneGeometry( 5.8, 7.2 ), sailMat );
			sail.position.set( 0, 6.8, 0.8 );
			sail.castShadow = true;
			this.root.add( hull, mast, sail );
			this.model = hull;

		}

		const v = VIEWS[ game.qs.get( 'view' ) ] || VIEWS.bay;
		camera.position.set( ...v.pos );
		this.controls = new OrbitControls( camera, render.canvas );
		this.controls.target.set( ...v.target );
		this.controls.enableDamping = true;
		this.controls.maxPolarAngle = Math.PI * 0.495;
		this.controls.minDistance = 4;
		this.controls.maxDistance = 1200;
		this.controls.autoRotate = ! game.qs.has( 'view' );
		this.controls.autoRotateSpeed = 0.22;

		game.bus.on( 'game:change', ( state ) => {

			this.controls.autoRotate = state === 'menu' && ! game.qs.has( 'view' );
			this._hint?.remove();
			if ( state === 'playing' ) {

				game.input.exitLock();
				this._hint = h( 'div.sw-hint-card.sw-panel', h( 'h4', { i18n: 'dev.scene' } ), h( 'div', { i18n: 'dev.hint' } ) );
				game.ui.hud.append( this._hint );

			}

		} );

		this._n = new THREE.Vector3();
		this._q = new THREE.Quaternion();
		this._up = new THREE.Vector3( 0, 1, 0 );

	}

	update( dt, game ) {

		// float the moored vessel gently on the water
		if ( game.water ) {

			const s = game.water.sample( this.dock.x, this.dock.z, { height: 0, normal: this._n }, 6 );
			this.root.position.y += ( s.height - this.root.position.y ) * Math.min( 1, dt * 3 );
			this._q.setFromUnitVectors( this._up, s.normal );
			this.root.quaternion.slerp( this._q, Math.min( 1, dt * 2 ) );

		}

		this.controls.update( dt );
		// keep camera above terrain and ocean swell
		const p = game.camera.position;
		let minY = - Infinity;
		if ( game.water && ! game.qs.has( 'dive' ) ) minY = Math.max( minY, game.water.heightAt( p.x, p.z ) + 1.0 );
		if ( game.terrain ) minY = Math.max( minY, game.terrain.heightAt( p.x, p.z ) + 1.0 );
		if ( p.y < minY ) p.y = minY;

	}

}
