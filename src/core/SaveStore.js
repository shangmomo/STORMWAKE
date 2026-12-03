// The single save file. Replaces 12+ legacy localStorage keys
// (tidewater.save.v1, stormwake.voyage.v1, tidewater.hunt.v13, ...).
//
//   save.get( 'profile.money', 0 )
//   save.set( 'profile.money', 120 )      // persisted (debounced)
//   save.legacy( 'tidewater.save.v1' )    // raw V86 data, for systems that migrate it
//
// On first run the legacy keys are copied (never deleted) into `legacy` so each
// ported system can import its old progress.

export const SAVE_KEY = 'stormwake.save.v2';
export const SAVE_VERSION = 2;
const LEGACY_KEY = /^(tidewater|stormwake)[.:]/;

function memoryStorage() {

	const m = new Map();
	return {
		getItem: ( k ) => ( m.has( k ) ? m.get( k ) : null ),
		setItem: ( k, v ) => m.set( k, String( v ) ),
		removeItem: ( k ) => m.delete( k ),
		key: ( i ) => [ ...m.keys() ][ i ] ?? null,
		get length() {

			return m.size;

		},
	};

}

function resolveStorage( storage ) {

	if ( storage ) return storage;
	try {

		const s = globalThis.localStorage;
		const probe = '__stormwake_probe__';
		s.setItem( probe, '1' );
		s.removeItem( probe );
		return s;

	} catch {

		return memoryStorage(); // private mode / disabled storage: play without saving

	}

}

export class SaveStore {

	constructor( { storage, bus, debounceMs = 400 } = {} ) {

		this.storage = resolveStorage( storage );
		this.bus = bus;
		this.debounceMs = debounceMs;
		this._timer = null;
		this.data = this._load();

	}

	_fresh() {

		return { version: SAVE_VERSION, created: Date.now(), updated: Date.now(), settings: {}, profile: {}, systems: {}, legacy: {} };

	}

	_load() {

		let data = null;
		try {

			data = JSON.parse( this.storage.getItem( SAVE_KEY ) || 'null' );

		} catch ( e ) {

			console.warn( '[SaveStore] corrupt save, starting fresh', e );

		}

		if ( ! data || typeof data !== 'object' ) {

			data = this._fresh();
			data.legacy = this._collectLegacy();
			this.migratedLegacy = Object.keys( data.legacy ).length > 0;

		}

		data.version = SAVE_VERSION;
		for ( const k of [ 'settings', 'profile', 'systems', 'legacy' ] ) data[ k ] ||= {};
		return data;

	}

	_collectLegacy() {

		const out = {};
		for ( let i = 0; i < this.storage.length; i ++ ) {

			const key = this.storage.key( i );
			if ( ! key || key === SAVE_KEY || ! LEGACY_KEY.test( key ) ) continue;
			const raw = this.storage.getItem( key );
			try {

				out[ key ] = JSON.parse( raw );

			} catch {

				out[ key ] = raw;

			}

		}

		return out;

	}

	get( path, fallback = undefined ) {

		let o = this.data;
		for ( const part of path.split( '.' ) ) {

			if ( o == null || typeof o !== 'object' || ! ( part in o ) ) return fallback;
			o = o[ part ];

		}

		return o === undefined ? fallback : o;

	}

	set( path, value ) {

		const parts = path.split( '.' );
		let o = this.data;
		for ( let i = 0; i < parts.length - 1; i ++ ) {

			if ( o[ parts[ i ] ] == null || typeof o[ parts[ i ] ] !== 'object' ) o[ parts[ i ] ] = {};
			o = o[ parts[ i ] ];

		}

		o[ parts[ parts.length - 1 ] ] = value;
		this.bus?.emit( 'save:set', path, value );
		this.schedule();
		return value;

	}

	legacy( key ) {

		return this.data.legacy[ key ];

	}

	schedule() {

		clearTimeout( this._timer );
		this._timer = setTimeout( () => this.flush(), this.debounceMs );

	}

	flush() {

		clearTimeout( this._timer );
		this._timer = null;
		this.data.updated = Date.now();
		try {

			this.storage.setItem( SAVE_KEY, JSON.stringify( this.data ) );

		} catch ( e ) {

			console.warn( '[SaveStore] could not persist', e );

		}

	}

	/** Wipe progress but keep settings and the legacy snapshot. */
	resetProgress() {

		const { settings, legacy } = this.data;
		this.data = { ...this._fresh(), settings, legacy };
		this.flush();
		this.bus?.emit( 'save:reset' );

	}

	get hasProgress() {

		return Object.keys( this.data.profile ).length > 0 || Object.keys( this.data.systems ).length > 0;

	}

}
