// Tiny synchronous publish/subscribe hub shared by every system.
//
//   bus.on( 'catch:landed', ( fish ) => ... )   // returns an unsubscribe function
//   bus.emit( 'catch:landed', fish )
//
// Event names use "domain:verb" (e.g. "state:change", "settings:change").

export class EventBus {

	constructor() {

		this._handlers = new Map();

	}

	on( type, fn ) {

		let set = this._handlers.get( type );
		if ( ! set ) this._handlers.set( type, set = new Set() );
		set.add( fn );
		return () => this.off( type, fn );

	}

	once( type, fn ) {

		const off = this.on( type, ( ...args ) => {

			off();
			fn( ...args );

		} );
		return off;

	}

	off( type, fn ) {

		this._handlers.get( type )?.delete( fn );

	}

	emit( type, ...args ) {

		const set = this._handlers.get( type );
		if ( ! set ) return;
		for ( const fn of [ ...set ] ) {

			try {

				fn( ...args );

			} catch ( e ) {

				console.error( `[EventBus] handler for "${type}" failed`, e );

			}

		}

	}

	clear() {

		this._handlers.clear();

	}

}
