// Top-level orchestrator: boot sequence, game state machine, frame loop.
//
//   loading ──► menu ──► playing ⇄ (modal overlays: pause, settings, dialogs…)
//
// Every gameplay feature is a system registered in `game.systems` (see
// world/World.js). Systems receive the Game instance as their context, so they
// can reach scene, camera, input, assets, save, settings, ui and bus.

import * as THREE from 'three/webgpu';
import { EventBus } from './EventBus.js';
import { StateMachine, ModalStack } from './StateMachine.js';
import { SystemRegistry } from './SystemRegistry.js';
import { SaveStore } from './SaveStore.js';
import { Settings } from './Settings.js';
import { Input } from './Input.js';
import { setLanguage, t } from './i18n.js';
import { RenderContext } from '../render/Renderer.js';
import { AssetManager } from '../render/AssetManager.js';
import { UIRoot } from '../ui/UIRoot.js';
import { buildWorld } from '../world/World.js';

const MAX_DT = 1 / 20; // clamp long frames (tab switch, GC) so physics stays stable

export class Game {

	constructor( container ) {

		this.container = container;
		this.qs = new URLSearchParams( location.search );
		this.bus = new EventBus();
		this.save = new SaveStore( { bus: this.bus } );
		this.settings = new Settings( this.save, this.bus );
		setLanguage( this.settings.get( 'language' ) );
		this.modals = new ModalStack( this.bus );
		this.ui = new UIRoot( container, { bus: this.bus, settings: this.settings, modals: this.modals } );
		this.state = new StateMachine( 'game', this.bus );
		this.systems = new SystemRegistry();
		this.time = 0; // seconds of unpaused game time
		this.dt = 0;
		this.paused = false;
		this._last = 0;
		this._fps = { frames: 0, time: 0 };
		if ( import.meta.env?.DEV ) window.__game = this;

	}

	async boot() {

		const ui = this.ui;
		ui.showLoader();
		ui.setLoading( 0.03, 'loader.renderer' );

		this.render = await new RenderContext( this.container, this.bus ).init( {
			forceWebGL: this.qs.has( 'webgl' ),
			qualitySetting: this.qs.get( 'quality' ) || this.settings.get( 'quality' ),
		} );
		ui.backendLabel = `${this.render.backend === 'webgpu' ? 'WebGPU' : 'WebGL2'} · ${t( 'settings.q_' + this.render.qualityName )}`;

		this.input = new Input( this.render.canvas, this.bus );
		this.input.sensitivity = this.settings.get( 'sensitivity' );
		this.input.invertY = this.settings.get( 'invertY' );

		ui.setLoading( 0.08, 'loader.assets' );
		this.assets = new AssetManager( this.render.renderer, this.bus );
		await this.assets.loadManifest();

		this.scene = new THREE.Scene();
		this.camera = new THREE.PerspectiveCamera( this.settings.get( 'fov' ), innerWidth / innerHeight, 0.1, 30000 );
		this.render.setView( this.scene, this.camera );

		this._wireStates();
		this._wireEvents();

		ui.setLoading( 0.12, 'loader.world' );
		buildWorld( this );
		await this.systems.init( this, ( p ) => ui.setLoading( 0.12 + 0.68 * p, 'loader.world' ) );

		ui.setLoading( 0.82, 'loader.shaders' );
		await this.render.precompile();

		ui.setLoading( 1, 'loader.ready' );
		this._last = performance.now();
		this.render.setAnimationLoop( ( now ) => this._frame( now ) );
		this.state.set( 'menu' );
		await ui.hideLoader();
		if ( this.save.migratedLegacy ) ui.toast( t( 'menu.migrated' ) );

	}

	_wireStates() {

		const { ui, input, modals } = this;
		this.state
			.add( 'menu', {
				enter: () => {

					input.enabled = false;
					input.exitLock();
					modals.clear();
					ui.hideClickToPlay();
					ui.showMainMenu( {
						hasProgress: this.save.hasProgress,
						onContinue: () => this.state.set( 'playing' ),
						onNew: () => {

							this.save.resetProgress();
							this.state.set( 'playing', { fresh: true } );

						},
					} );

				},
				exit: () => ui.hideMainMenu(),
			} )
			.add( 'playing', {
				enter: () => {

					this.paused = false;
					input.enabled = true;
					input.requestLock();

				},
				exit: () => {

					input.enabled = false;
					ui.setPrompt( null );

				},
			} );

	}

	_wireEvents() {

		const { bus, ui, input, modals, settings } = this;

		bus.on( 'input:action', ( action ) => {

			if ( action !== 'menu' ) return;
			if ( modals.open ) modals.pop();
			else if ( this.state.is( 'playing' ) ) ui.openPause( { onResume: () => {}, onQuit: () => this.state.set( 'menu' ) } );

		} );

		// any overlay pauses control; closing the last one hands control back
		bus.on( 'modal:change', ( top ) => {

			if ( ! this.state.is( 'playing' ) ) return;
			this.paused = modals.has( 'pause' );
			input.enabled = ! top;
			if ( top ) input.exitLock();
			else ui.showClickToPlay( () => input.requestLock() );

		} );

		// leaving pointer lock with Esc while playing opens the pause menu
		bus.on( 'input:lock', ( locked ) => {

			if ( locked ) ui.hideClickToPlay();
			else if ( this.state.is( 'playing' ) && ! modals.open ) ui.openPause( { onResume: () => {}, onQuit: () => this.state.set( 'menu' ) } );

		} );

		bus.on( 'settings:change', ( key, value ) => {

			if ( key === 'quality' ) this.render.setQuality( value );
			if ( key === 'fov' ) {

				this.camera.fov = value;
				this.camera.updateProjectionMatrix();

			}

			if ( key === 'sensitivity' ) input.sensitivity = value;
			if ( key === 'invertY' ) input.invertY = value;

		} );

		bus.on( 'render:quality', ( name ) => {

			ui.backendLabel = `${this.render.backend === 'webgpu' ? 'WebGPU' : 'WebGL2'} · ${t( 'settings.q_' + name )}`;

		} );

		addEventListener( 'beforeunload', () => this.save.flush() );
		document.addEventListener( 'visibilitychange', () => {

			if ( document.hidden ) this.save.flush();

		} );
		settings.get( 'language' ); // (language changes are applied by UIRoot)

	}

	_frame( now ) {

		const real = Math.min( ( now - this._last ) / 1000, 0.25 );
		this._last = now;
		const dt = this.paused ? 0 : Math.min( real, MAX_DT );
		this.dt = dt;
		this.time += dt;

		this.state.update( dt );
		this.systems.update( dt, this, this.qs.has( 'profile' ) );
		this.render.render();
		this.input.endFrame();

		const f = this._fps;
		f.frames ++;
		f.time += real;
		if ( f.time >= 0.5 ) {

			this.fps = Math.round( f.frames / f.time );
			this.ui.setFps( this.fps );
			f.frames = 0;
			f.time = 0;

		}

	}

}
