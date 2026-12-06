// DOM shell: loader, main menu, settings, pause, confirm dialogs, HUD basics,
// toasts and the fatal-error screen. Gameplay HUD widgets (compass, money,
// catch panel...) mount into `ui.hud` in later phases.

import { t, list, applyI18n, setLanguage, getLanguage, LANGUAGES } from '../core/i18n.js';
import { DEFAULT_BINDINGS } from '../core/Input.js';

const BASE = import.meta.env?.BASE_URL ?? './';

/** Minimal element helper: h( 'div.cls#id', { attrs }, ...children ). */
export function h( spec, attrs = {}, ...children ) {

	// allow h( 'div', child, child… ) without an attrs object
	if ( attrs && ( attrs.nodeType || typeof attrs === 'string' || Array.isArray( attrs ) ) ) {

		children.unshift( attrs );
		attrs = {};

	}

	const [ , tag = 'div', rest = '' ] = spec.match( /^([a-z0-9]+)?(.*)$/i );
	const el = document.createElement( tag );
	for ( const part of rest.match( /[.#][^.#]+/g ) || [] ) {

		if ( part[ 0 ] === '.' ) el.classList.add( part.slice( 1 ) );
		else el.id = part.slice( 1 );

	}

	for ( const [ k, v ] of Object.entries( attrs || {} ) ) {

		if ( v == null || v === false ) continue;
		if ( k.startsWith( 'on' ) ) el.addEventListener( k.slice( 2 ).toLowerCase(), v );
		else if ( k === 'i18n' ) {

			el.dataset.i18n = v;
			el.textContent = t( v );

		} else if ( k === 'text' ) el.textContent = v;
		else if ( k === 'html' ) el.innerHTML = v;
		else el.setAttribute( k, v === true ? '' : v );

	}

	for ( const c of children.flat() ) if ( c != null ) el.append( c.nodeType ? c : document.createTextNode( c ) );
	return el;

}

const LANGUAGE_NAMES = { zh: '中文', en: 'English' };

// settings panel schema: [ section, [ key, type, extra ] ]
const SETTINGS_SCHEMA = [
	[ 'interface', [ [ 'language', 'select', LANGUAGES ], [ 'hud', 'select', [ 'full', 'minimal', 'hidden' ] ], [ 'showFps', 'toggle' ], [ 'subtitles', 'toggle' ] ] ],
	[ 'graphics', [ [ 'quality', 'select', [ 'auto', 'low', 'medium', 'high', 'ultra' ] ], [ 'fov', 'range', [ 50, 90, 1 ] ] ] ],
	[ 'audio', [ [ 'masterVolume', 'range', [ 0, 1, 0.05 ] ], [ 'musicVolume', 'range', [ 0, 1, 0.05 ] ], [ 'sfxVolume', 'range', [ 0, 1, 0.05 ] ], [ 'ambienceVolume', 'range', [ 0, 1, 0.05 ] ] ] ],
	[ 'controls', [ [ 'sensitivity', 'range', [ 0.2, 3, 0.05 ] ], [ 'invertY', 'toggle' ] ] ],
];

const KEY_ROWS = [ [ 'move', [ 'forward', 'left', 'back', 'right' ] ], [ 'sprint', [ 'sprint' ] ], [ 'jump', [ 'jump' ] ], [ 'interact', [ 'interact' ] ], [ 'primary', [ 'primary' ] ], [ 'secondary', [ 'secondary' ] ], [ 'rod', [ 'rod' ] ], [ 'inventory', [ 'inventory' ] ], [ 'map', [ 'map' ] ], [ 'journal', [ 'journal' ] ], [ 'camera', [ 'camera' ] ], [ 'menu', [ 'menu' ] ] ];

export class UIRoot {

	constructor( root, { bus, settings, modals } ) {

		this.root = root;
		this.bus = bus;
		this.settings = settings;
		this.modals = modals;
		this.layer = h( 'div.sw-layer' );
		this.hud = h( 'div.sw-hud' );
		this.fps = h( 'div.sw-fps.sw-hidden' );
		this.prompt = h( 'div.sw-prompt.sw-hidden' );
		this.toasts = h( 'div.sw-toasts' );
		this.hud.append( this.fps, this.prompt, this.toasts );
		this.layer.append( this.hud );
		root.append( this.layer );
		this.backendLabel = '';
		this._tipTimer = null;

		bus.on( 'settings:change', ( key, value ) => {

			if ( key === 'language' ) setLanguage( value );
			if ( key === 'showFps' ) this.fps.classList.toggle( 'sw-hidden', ! value );
			if ( key === 'hud' ) this.hud.dataset.mode = value;

		} );
		this.fps.classList.toggle( 'sw-hidden', ! settings.get( 'showFps' ) );
		this.hud.dataset.mode = settings.get( 'hud' );

	}

	// ---------- loader ----------

	showLoader() {

		const art = h( 'img.sw-loader-art', { alt: '', decoding: 'async', src: BASE + 'assets/ui/keyart.jpg' } );
		art.addEventListener( 'load', () => art.classList.add( 'in' ) );
		art.addEventListener( 'error', () => art.remove() );
		this.loaderStatus = h( 'span', { i18n: 'loader.starting' } );
		this.loaderPct = h( 'span.sw-progress-pct', { text: '0%' } );
		this.loaderFill = h( 'div.sw-progress-fill' );
		this.loaderTip = h( 'div.sw-tip' );
		this.loader = h( 'div.sw-loader', { role: 'status', 'aria-live': 'polite' },
			art, h( 'div.sw-loader-scrim' ),
			h( 'div.sw-loader-inner',
				h( 'p.sw-brand-kicker', { text: 'WebGPU · three.js' } ),
				h( 'h1.sw-brand-name', { i18n: 'brand.name' } ),
				h( 'p.sw-brand-sub', { i18n: 'brand.subtitle' } ),
				h( 'p.sw-brand-tagline', { i18n: 'brand.tagline' } ),
				h( 'div.sw-progress-row', this.loaderStatus, this.loaderPct ),
				h( 'div.sw-progress', this.loaderFill ),
				h( 'div.sw-loader-note', { i18n: 'loader.note' } ),
				this.loaderTip ) );
		this.layer.append( this.loader );
		this._cycleTips();

	}

	_cycleTips() {

		const tips = list( 'tips' );
		if ( ! tips.length || ! this.loaderTip ) return;
		let i = Math.floor( Math.random() * tips.length );
		const show = () => {

			this.loaderTip.replaceChildren( h( 'b', { i18n: 'loader.tip' } ), tips[ i ++ % tips.length ] );

		};
		show();
		this._tipTimer = setInterval( show, 6000 );

	}

	setLoading( progress, statusKey ) {

		if ( ! this.loader ) return;
		const p = Math.max( 0, Math.min( 1, progress ) );
		this.loaderFill.style.width = ( p * 100 ).toFixed( 1 ) + '%';
		this.loaderPct.textContent = Math.round( p * 100 ) + '%';
		if ( statusKey ) {

			this.loaderStatus.dataset.i18n = statusKey;
			this.loaderStatus.textContent = t( statusKey );

		}

	}

	async hideLoader() {

		if ( ! this.loader ) return;
		clearInterval( this._tipTimer );
		this.loader.classList.add( 'fade' );
		await new Promise( ( r ) => setTimeout( r, 650 ) );
		this.loader.remove();
		this.loader = null;

	}

	// ---------- main menu ----------

	showMainMenu( { hasProgress, onContinue, onNew } ) {

		this.hideMainMenu();
		const col = h( 'div.sw-menu-col',
			h( 'h1.sw-brand-name', { i18n: 'brand.name' } ),
			h( 'p.sw-brand-sub', { i18n: 'brand.subtitle' } ) );
		if ( hasProgress ) {

			col.append( h( 'button.sw-btn.primary', { i18n: 'menu.continue', onClick: onContinue } ) );
			col.append( h( 'button.sw-btn', { i18n: 'menu.newGame', onClick: () => this.confirm( 'menu.confirmNew', onNew ) } ) );

		} else {

			col.append( h( 'button.sw-btn.primary', { i18n: 'menu.start', onClick: onNew } ) );

		}

		col.append( h( 'button.sw-btn', { i18n: 'menu.settings', onClick: () => this.openSettings() } ) );
		col.append( h( 'button.sw-btn.ghost', { i18n: 'menu.credits', onClick: () => this.openCredits() } ) );
		col.append( h( 'div.sw-menu-foot', { text: `STORMWAKE 2.0 · ${this.backendLabel}` } ) );
		this.menu = h( 'div.sw-menu', col );
		this.layer.append( this.menu );
		col.querySelector( 'button' )?.focus();

	}

	hideMainMenu() {

		this.menu?.remove();
		this.menu = null;

	}

	// ---------- modals ----------

	openModal( id, content, opts ) {

		return this._modal( id, content, opts );

	}

	_modal( id, content, { narrow = false, onClose } = {} ) {

		const panel = h( `div.sw-modal.sw-panel${narrow ? '.narrow' : ''}`, { role: 'dialog', 'aria-modal': 'true' }, content );
		const wrap = h( 'div.sw-modal-wrap', { onMousedown: ( e ) => {

			if ( e.target === wrap ) this.modals.pop( id );

		} }, panel );
		this.modals.push( id, {
			open: () => this.layer.append( wrap ),
			close: () => {

				wrap.remove();
				onClose?.();

			},
		} );
		return panel;

	}

	confirm( messageKey, onYes ) {

		const id = 'confirm';
		this._modal( id, [
			h( 'p', { i18n: messageKey } ),
			h( 'div.sw-modal-actions',
				h( 'button.sw-btn.primary', { i18n: 'menu.yes', onClick: () => {

					this.modals.pop( id );
					onYes();

				} } ),
				h( 'button.sw-btn', { i18n: 'menu.no', onClick: () => this.modals.pop( id ) } ) ),
		], { narrow: true } );

	}

	openCredits() {

		this._modal( 'credits', [
			h( 'h2.sw-title', { i18n: 'credits.title' } ),
			h( 'p', { i18n: 'credits.body', style: 'line-height:1.8;color:var(--sw-ink-dim)' } ),
			h( 'div.sw-modal-actions', h( 'button.sw-btn', { i18n: 'menu.back', onClick: () => this.modals.pop( 'credits' ) } ) ),
		] );

	}

	openSettings() {

		const s = this.settings;
		const body = [ h( 'h2.sw-title', { i18n: 'settings.title' } ) ];
		for ( const [ section, rows ] of SETTINGS_SCHEMA ) {

			body.push( h( 'div.sw-section', { i18n: 'settings.' + section } ) );
			for ( const [ key, type, extra ] of rows ) body.push( this._settingRow( s, key, type, extra ) );

		}

		body.push( h( 'div.sw-section', { i18n: 'keys.title' } ), this._keysTable() );
		body.push( h( 'div.sw-meta', { text: `${t( 'settings.backend' )}: ${this.backendLabel}` } ) );
		body.push( h( 'div.sw-modal-actions',
			h( 'button.sw-btn.ghost', { i18n: 'settings.reset', onClick: () => {

				s.reset();
				this.modals.pop( 'settings' );
				this.openSettings();

			} } ),
			h( 'button.sw-btn.primary', { i18n: 'menu.back', onClick: () => this.modals.pop( 'settings' ) } ) ) );
		this._modal( 'settings', body );

	}

	_settingRow( s, key, type, extra ) {

		const label = h( 'label', { i18n: 'settings.' + key } );
		let control;
		if ( type === 'select' ) {

			control = h( 'select', { onChange: ( e ) => s.set( key, e.target.value ) },
				extra.map( ( v ) => {

					const text = key === 'language' ? LANGUAGE_NAMES[ v ] : t( `settings.${key === 'quality' ? 'q' : key}_${v}` );
					return h( 'option', { value: v, selected: s.get( key ) === v, text } );

				} ) );

		} else if ( type === 'range' ) {

			const [ min, max, step ] = extra;
			control = h( 'input', { type: 'range', min, max, step, value: s.get( key ), onInput: ( e ) => s.set( key, Number( e.target.value ) ) } );

		} else {

			control = h( `div.sw-switch${s.get( key ) ? '.on' : ''}`, { role: 'switch', tabindex: 0, onClick: ( e ) => {

				const v = ! s.get( key );
				s.set( key, v );
				e.currentTarget.classList.toggle( 'on', v );

			} } );

		}

		return h( 'div.sw-row', label, control );

	}

	_keysTable() {

		const grid = h( 'div.sw-keys' );
		for ( const [ label, actions ] of KEY_ROWS ) {

			const keys = h( 'div' );
			for ( const a of actions ) keys.append( h( 'kbd', { text: keyName( DEFAULT_BINDINGS[ a ][ 0 ] ) } ) );
			grid.append( keys, h( 'div', { i18n: 'keys.' + label } ) );

		}

		grid.append( h( 'div', h( 'kbd', { text: getLanguage() === 'zh' ? '鼠标' : 'Mouse' } ) ), h( 'div', { i18n: 'keys.look' } ) );
		return grid;

	}

	openPause( { onResume, onQuit } ) {

		this._modal( 'pause', [
			h( 'h2.sw-title', { i18n: 'menu.paused' } ),
			h( 'div.sw-modal-actions',
				h( 'button.sw-btn.primary', { i18n: 'menu.resume', onClick: () => this.modals.pop( 'pause' ) } ),
				h( 'button.sw-btn', { i18n: 'menu.settings', onClick: () => this.openSettings() } ),
				h( 'button.sw-btn.ghost', { i18n: 'menu.quit', onClick: () => {

					this.modals.pop( 'pause' );
					onQuit();

				} } ) ),
		], { narrow: true, onClose: onResume } );

	}

	// ---------- HUD ----------

	setFps( n ) {

		if ( ! this.fps.classList.contains( 'sw-hidden' ) ) this.fps.textContent = `${t( 'hud.fps', { n } )} · ${this.backendLabel}`;

	}

	setPrompt( text ) {

		this.prompt.classList.toggle( 'sw-hidden', ! text );
		if ( text ) this.prompt.textContent = text;

	}

	toast( text, ms = 2600 ) {

		const el = h( 'div.sw-toast', { text } );
		this.toasts.append( el );
		while ( this.toasts.children.length > 4 ) this.toasts.firstChild.remove();
		setTimeout( () => {

			el.classList.add( 'out' );
			setTimeout( () => el.remove(), 320 );

		}, ms );

	}

	showClickToPlay( onClick ) {

		this.hideClickToPlay();
		this.clickToPlay = h( 'div.sw-click-to-play', { i18n: 'menu.clickToPlay', onClick: () => {

			this.hideClickToPlay();
			onClick();

		} } );
		this.layer.append( this.clickToPlay );

	}

	hideClickToPlay() {

		this.clickToPlay?.remove();
		this.clickToPlay = null;

	}

	fatal( error, messageKey = 'errors.generic' ) {

		console.error( error );
		const msg = error?.message || String( error );
		this.layer.append( h( 'div.sw-fatal', h( 'div.sw-panel',
			h( 'h2.sw-title', { i18n: 'errors.title' } ),
			h( 'p', { text: t( messageKey, { msg } ) } ),
			h( 'pre', { text: error?.stack || msg } ),
			h( 'button.sw-btn.primary', { i18n: 'errors.reload', onClick: () => location.reload() } ) ) ) );

	}

	refresh() {

		applyI18n( this.root );

	}

}

function keyName( code ) {

	if ( code.startsWith( 'Key' ) ) return code.slice( 3 );
	return { Mouse0: '左键', Mouse2: '右键', Space: 'Space', ShiftLeft: 'Shift', Escape: 'Esc', Tab: 'Tab' }[ code ] || code;

}
