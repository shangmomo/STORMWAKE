// Key-based localisation. Replaces the legacy MutationObserver that rewrote
// English DOM text into Chinese at runtime.
//
//   t( 'menu.start' )                     -> '开始航行'
//   t( 'hud.money', { n: 120 } )          -> '金币 120'   ("{n}" placeholders)
//   <button data-i18n="menu.start">       -> translated by applyI18n( root )

import zh from '../ui/locales/zh.json' with { type: 'json' };
import en from '../ui/locales/en.json' with { type: 'json' };

const TABLES = { zh, en };
let language = 'zh';
const listeners = new Set();

function lookup( table, key ) {

	let o = table;
	for ( const part of key.split( '.' ) ) {

		if ( o == null || typeof o !== 'object' ) return undefined;
		o = o[ part ];

	}

	return typeof o === 'string' ? o : undefined;

}

export function t( key, params ) {

	let s = lookup( TABLES[ language ], key ) ?? lookup( TABLES.zh, key ) ?? key;
	if ( params ) s = s.replace( /\{(\w+)\}/g, ( m, k ) => ( k in params ? String( params[ k ] ) : m ) );
	return s;

}

export function has( key ) {

	return lookup( TABLES[ language ], key ) !== undefined;

}

/** Array-valued entries (e.g. loading tips). */
export function list( key ) {

	const get = ( table ) => key.split( '.' ).reduce( ( o, p ) => ( o == null ? o : o[ p ] ), table );
	const v = get( TABLES[ language ] ) ?? get( TABLES.zh );
	return Array.isArray( v ) ? v : [];

}

export function getLanguage() {

	return language;

}

export function setLanguage( lang ) {

	if ( ! TABLES[ lang ] || lang === language ) return;
	language = lang;
	if ( typeof document !== 'undefined' ) {

		document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
		applyI18n( document.body );

	}

	for ( const fn of listeners ) fn( lang );

}

export function onLanguageChange( fn ) {

	listeners.add( fn );
	return () => listeners.delete( fn );

}

/** Translate every [data-i18n] (text) and [data-i18n-title] (tooltip) under root. */
export function applyI18n( root ) {

	if ( ! root ) return;
	for ( const el of root.querySelectorAll( '[data-i18n]' ) ) el.textContent = t( el.dataset.i18n );
	for ( const el of root.querySelectorAll( '[data-i18n-title]' ) ) el.title = t( el.dataset.i18nTitle );
	for ( const el of root.querySelectorAll( '[data-i18n-placeholder]' ) ) el.placeholder = t( el.dataset.i18nPlaceholder );

}

export const LANGUAGES = Object.keys( TABLES );
