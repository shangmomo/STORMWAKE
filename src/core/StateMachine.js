// Finite state machine plus a modal stack.
//
// StateMachine: exactly one active state. Each state is an object with optional
// enter( data, from ), exit( to ), update( dt ) hooks.
//
//   const sm = new StateMachine( 'game', bus );
//   sm.add( 'menu', { enter() {...} } ).add( 'playing', {...} );
//   sm.set( 'menu' );
//
// ModalStack: overlays that pause player control (dialog, pause menu, shop,
// inventory...). Replaces the legacy 20-flag "modalActive" OR-chain: anything
// that blocks input simply pushes itself.

export class StateMachine {

	constructor( name, bus = null ) {

		this.name = name;
		this.bus = bus;
		this.states = new Map();
		this.current = null;
		this.currentName = null;
		this.previousName = null;
		this.time = 0; // seconds spent in the current state

	}

	add( name, state = {} ) {

		this.states.set( name, state );
		return this;

	}

	is( ...names ) {

		return names.includes( this.currentName );

	}

	set( name, data ) {

		const next = this.states.get( name );
		if ( ! next ) throw new Error( `[${this.name}] unknown state "${name}"` );
		if ( name === this.currentName ) return false;
		const from = this.currentName;
		this.current?.exit?.( name );
		this.previousName = from;
		this.current = next;
		this.currentName = name;
		this.time = 0;
		next.enter?.( data, from );
		this.bus?.emit( `${this.name}:change`, name, from, data );
		return true;

	}

	update( dt ) {

		this.time += dt;
		this.current?.update?.( dt );

	}

}

export class ModalStack {

	constructor( bus = null ) {

		this.bus = bus;
		this.stack = [];

	}

	get open() {

		return this.stack.length > 0;

	}

	get top() {

		return this.stack[ this.stack.length - 1 ] || null;

	}

	has( id ) {

		return this.stack.some( ( m ) => m.id === id );

	}

	push( id, modal = {} ) {

		if ( this.has( id ) ) return false;
		const entry = { id, ...modal };
		this.stack.push( entry );
		entry.open?.();
		this.bus?.emit( 'modal:change', this.top?.id || null );
		return true;

	}

	pop( id = this.top?.id ) {

		const i = this.stack.findIndex( ( m ) => m.id === id );
		if ( i < 0 ) return false;
		const [ entry ] = this.stack.splice( i, 1 );
		entry.close?.();
		this.bus?.emit( 'modal:change', this.top?.id || null );
		return true;

	}

	toggle( id, modal ) {

		return this.has( id ) ? this.pop( id ) : this.push( id, modal );

	}

	clear() {

		while ( this.stack.length ) this.pop();

	}

}
