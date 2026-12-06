// Ordered registry of game systems. Replaces the legacy hand-ordered 25-call
// App._frame: every system declares its own phase and order once.
//
//   registry.add( oceanSystem, { phase: 'world', order: 10 } );
//
// A system is any object with optional hooks:
//   init( ctx )            once, awaited, before the first update
//   update( dt, ctx )      every frame while enabled and active()
//   lateUpdate( dt, ctx )  after every update (camera, audio listener, HUD)
//   dispose()
//   enabled                boolean (default true)
//   active( ctx )          optional predicate, e.g. only while at the helm
//
// Phases run in this order: input → simulation → world → actors → gameplay → camera → ui.

export const PHASES = [ 'input', 'simulation', 'world', 'actors', 'gameplay', 'camera', 'ui' ];

export class SystemRegistry {

	constructor() {

		this.entries = [];
		this.byName = new Map();
		this.timings = new Map(); // name -> smoothed ms, for the debug overlay
		this._sorted = true;

	}

	add( system, { name = system.constructor?.name || 'system', phase = 'gameplay', order = 0 } = {} ) {

		if ( ! PHASES.includes( phase ) ) throw new Error( `unknown phase "${phase}" for ${name}` );
		if ( this.byName.has( name ) ) throw new Error( `system "${name}" registered twice` );
		const entry = { system, name, phase, order, rank: PHASES.indexOf( phase ) * 1000 + order, initialized: false };
		this.entries.push( entry );
		this.byName.set( name, system );
		this._sorted = false;
		return system;

	}

	get( name ) {

		return this.byName.get( name ) || null;

	}

	remove( name ) {

		const i = this.entries.findIndex( ( e ) => e.name === name );
		if ( i < 0 ) return;
		this.entries[ i ].system.dispose?.();
		this.entries.splice( i, 1 );
		this.byName.delete( name );

	}

	_sort() {

		if ( this._sorted ) return;
		this.entries.sort( ( a, b ) => a.rank - b.rank );
		this._sorted = true;

	}

	async init( ctx, onProgress ) {

		this._sort();
		const pending = this.entries.filter( ( e ) => ! e.initialized );
		let done = 0;
		for ( const e of pending ) {

			await e.system.init?.( ctx );
			e.initialized = true;
			onProgress?.( ++ done / pending.length, e.name );

		}

	}

	update( dt, ctx, profile = false ) {

		this._sort();
		for ( const e of this.entries ) this._run( e, 'update', dt, ctx, profile );
		for ( const e of this.entries ) this._run( e, 'lateUpdate', dt, ctx, profile );

	}

	_run( e, hook, dt, ctx, profile ) {

		const s = e.system;
		if ( ! e.initialized || s.enabled === false || ! s[ hook ] ) return;
		if ( typeof s.active === 'function' && ! s.active( ctx ) ) return;
		if ( ! profile ) {

			s[ hook ]( dt, ctx );
			return;

		}

		const t0 = performance.now();
		s[ hook ]( dt, ctx );
		const ms = performance.now() - t0;
		const key = hook === 'update' ? e.name : e.name + ':late';
		this.timings.set( key, ( this.timings.get( key ) ?? ms ) * 0.9 + ms * 0.1 );

	}

	dispose() {

		for ( const e of this.entries ) e.system.dispose?.();
		this.entries.length = 0;
		this.byName.clear();

	}

}
