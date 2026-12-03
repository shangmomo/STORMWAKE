// Keyboard + mouse input mapped to named actions.
//
// Bindings are data (see DEFAULT_BINDINGS) so they can be shown in the help
// overlay and remapped in settings. Systems query actions, never raw keys:
//
//   input.down( 'forward' )      held this frame
//   input.pressed( 'interact' )  went down this frame (edge)
//   input.released( 'primary' )  went up this frame
//   input.look                   accumulated mouse delta {x, y} this frame
//
// The legacy game bound ~30 keys (E alone had 29 call sites); STORMWAKE 2.0
// keeps 15 actions and lets the InteractionSystem decide what "interact" means.

export const DEFAULT_BINDINGS = {
	forward: [ 'KeyW', 'ArrowUp' ],
	back: [ 'KeyS', 'ArrowDown' ],
	left: [ 'KeyA', 'ArrowLeft' ],
	right: [ 'KeyD', 'ArrowRight' ],
	sprint: [ 'ShiftLeft', 'ShiftRight' ],
	jump: [ 'Space' ],
	interact: [ 'KeyE' ],
	primary: [ 'Mouse0' ], // cast / fire / attack
	secondary: [ 'Mouse2' ], // aim
	rod: [ 'KeyR' ],
	inventory: [ 'Tab', 'KeyI' ],
	map: [ 'KeyM' ],
	journal: [ 'KeyJ' ],
	camera: [ 'KeyV' ],
	menu: [ 'Escape' ],
};

const KEY_LABELS = { Mouse0: '左键', Mouse2: '右键', Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift', Escape: 'Esc', Tab: 'Tab', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };

export class Input {

	constructor( element, bus, bindings = DEFAULT_BINDINGS ) {

		this.element = element;
		this.bus = bus;
		this.enabled = true;
		this.sensitivity = 1;
		this.invertY = false;
		this.look = { x: 0, y: 0 };
		this.wheel = 0;
		this._codes = new Set();
		this._pressed = new Set();
		this._released = new Set();
		this.setBindings( bindings );

		this._onKeyDown = ( e ) => {

			if ( isTyping( e ) ) return;
			if ( e.code === 'Tab' || e.code === 'Space' ) e.preventDefault();
			if ( ! e.repeat ) this._press( e.code );

		};
		this._onKeyUp = ( e ) => this._release( e.code );
		this._onMouseDown = ( e ) => {

			if ( e.target === element ) this._press( 'Mouse' + e.button );

		};
		this._onMouseUp = ( e ) => this._release( 'Mouse' + e.button );
		this._onMouseMove = ( e ) => {

			if ( ! this.locked ) return;
			this.look.x += e.movementX * this.sensitivity;
			this.look.y += e.movementY * this.sensitivity * ( this.invertY ? - 1 : 1 );

		};
		this._onWheel = ( e ) => {

			this.wheel += Math.sign( e.deltaY );

		};
		this._onBlur = () => {

			for ( const c of this._codes ) this._released.add( c );
			this._codes.clear();

		};
		this._onLockChange = () => bus?.emit( 'input:lock', this.locked );
		this._onContext = ( e ) => e.preventDefault();

		addEventListener( 'keydown', this._onKeyDown );
		addEventListener( 'keyup', this._onKeyUp );
		addEventListener( 'mousedown', this._onMouseDown );
		addEventListener( 'mouseup', this._onMouseUp );
		addEventListener( 'mousemove', this._onMouseMove );
		addEventListener( 'blur', this._onBlur );
		element.addEventListener( 'wheel', this._onWheel, { passive: true } );
		element.addEventListener( 'contextmenu', this._onContext );
		document.addEventListener( 'pointerlockchange', this._onLockChange );

	}

	setBindings( bindings ) {

		this.bindings = bindings;
		this._actionsByCode = new Map();
		for ( const [ action, codes ] of Object.entries( bindings ) ) {

			for ( const c of codes ) {

				if ( ! this._actionsByCode.has( c ) ) this._actionsByCode.set( c, [] );
				this._actionsByCode.get( c ).push( action );

			}

		}

	}

	_press( code ) {

		if ( this._codes.has( code ) ) return;
		this._codes.add( code );
		this._pressed.add( code );
		// emitted even while gameplay input is disabled: the menu key must always work
		const actions = this._actionsByCode.get( code );
		if ( actions ) for ( const a of actions ) this.bus?.emit( 'input:action', a );

	}

	_release( code ) {

		if ( this._codes.delete( code ) ) this._released.add( code );

	}

	_any( action, set ) {

		if ( ! this.enabled && action !== 'menu' ) return false;
		const codes = this.bindings[ action ];
		return !! codes && codes.some( ( c ) => set.has( c ) );

	}

	down( action ) {

		return this._any( action, this._codes );

	}

	pressed( action ) {

		return this._any( action, this._pressed );

	}

	released( action ) {

		return this._any( action, this._released );

	}

	/** -1..1 movement axes from the four direction actions. */
	axis() {

		return {
			x: ( this.down( 'right' ) ? 1 : 0 ) - ( this.down( 'left' ) ? 1 : 0 ),
			y: ( this.down( 'forward' ) ? 1 : 0 ) - ( this.down( 'back' ) ? 1 : 0 ),
		};

	}

	/** Human-readable key label for an action, used by prompts ("按 E 交互"). */
	label( action ) {

		const c = this.bindings[ action ]?.[ 0 ] || '';
		if ( KEY_LABELS[ c ] ) return KEY_LABELS[ c ];
		if ( c.startsWith( 'Key' ) ) return c.slice( 3 );
		if ( c.startsWith( 'Digit' ) ) return c.slice( 5 );
		return c;

	}

	get locked() {

		return document.pointerLockElement === this.element;

	}

	requestLock() {

		if ( this.locked ) return;
		try {

			this.element.requestPointerLock?.()?.catch?.( () => {} );

		} catch { /* not allowed without a user gesture */ }

	}

	exitLock() {

		if ( this.locked ) document.exitPointerLock();

	}

	/** Call once at the end of every frame. */
	endFrame() {

		this._pressed.clear();
		this._released.clear();
		this.look.x = this.look.y = 0;
		this.wheel = 0;

	}

	dispose() {

		removeEventListener( 'keydown', this._onKeyDown );
		removeEventListener( 'keyup', this._onKeyUp );
		removeEventListener( 'mousedown', this._onMouseDown );
		removeEventListener( 'mouseup', this._onMouseUp );
		removeEventListener( 'mousemove', this._onMouseMove );
		removeEventListener( 'blur', this._onBlur );
		this.element.removeEventListener( 'wheel', this._onWheel );
		this.element.removeEventListener( 'contextmenu', this._onContext );
		document.removeEventListener( 'pointerlockchange', this._onLockChange );

	}

}

function isTyping( e ) {

	const t = e.target;
	return !! t && ( t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable );

}
