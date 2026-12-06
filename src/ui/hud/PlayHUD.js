// Gameplay HUD: top compass ribbon + wind arrow, top-right gold/time/weather
// status badge, bottom-right ship sailing gauge (when on deck or at helm), and
// compact bottom-left key hints. Respects Settings.hud (full / minimal / hidden).

import { h } from '../UIRoot.js';
import { t } from '../../core/i18n.js';

const COMPASS_DIRS = [
	[ 0, 'S' ], [ 45, 'SE' ], [ 90, 'E' ], [ 135, 'NE' ],
	[ 180, 'N' ], [ 225, 'NW' ], [ 270, 'W' ], [ 315, 'SW' ],
];

export class PlayHUD {

	init( game ) {

		this.game = game;
		this.root = h( 'div.sw-play-hud.sw-hidden' );

		// top-center compass + wind indicator
		this.headingEl = h( 'span.sw-compass-deg', { text: 'N' } );
		this.windEl = h( 'span.sw-compass-wind', { text: '↗ 8 kt' } );
		this.compass = h( 'div.sw-compass.sw-panel', this.headingEl, this.windEl );

		// top-right: gold + clock + weather
		this.goldEl = h( 'span.sw-badge-gold' );
		this.clockEl = h( 'span.sw-badge-clock' );
		this.statusBar = h( 'div.sw-status-bar.sw-panel', this.goldEl, this.clockEl );

		// bottom-right: sailing telemetry (visible on deck or at helm)
		this.speedEl = h( 'div.sw-sail-speed' );
		this.sailEl = h( 'div.sw-sail-pct' );
		this.anchorEl = h( 'div.sw-sail-anchor' );
		this.hullEl = h( 'div.sw-sail-hull' );
		this.shipCard = h( 'div.sw-ship-card.sw-panel.sw-hidden', this.speedEl, this.sailEl, this.anchorEl, this.hullEl );

		// bottom-left: compact one-line control bar
		this.controlsEl = h( 'div.sw-controls-bar.sw-panel' );

		this.root.append( this.compass, this.statusBar, this.shipCard, this.controlsEl );
		game.ui.hud.append( this.root );

		game.bus.on( 'game:change', ( state ) => {

			this.root.classList.toggle( 'sw-hidden', state !== 'playing' );

		} );

	}

	update( dt, game ) {

		if ( ! game.state.is( 'playing' ) ) return;
		const hudMode = game.settings.get( 'hud' );
		this.root.classList.toggle( 'sw-hidden', hudMode === 'hidden' );
		if ( hudMode === 'hidden' ) return;

		const player = game.player;
		const ship = game.ship;

		// compass heading (0 = +Z south in world coords -> match labels cleanly)
		const yaw = player ? ( ( ( player.yaw * 180 ) / Math.PI ) % 360 + 360 ) % 360 : 180;
		let card = 'N', best = 999;
		for ( const [ deg, name ] of COMPASS_DIRS ) {

			const d = Math.abs( ( ( yaw - deg + 540 ) % 360 ) - 180 );
			if ( d < best ) {

				best = d;
				card = name;

			}

		}

		this.headingEl.textContent = `${card} ${String( Math.round( yaw ) ).padStart( 3, '0' )}°`;

		const w = game.weather?.wind;
		if ( w ) {

			const arrows = [ '→', '↘', '↓', '↙', '←', '↖', '↑', '↗' ];
			const a = arrows[ Math.round( ( w.dir % 360 ) / 45 ) % 8 ];
			this.windEl.textContent = `${a} ${Math.round( w.speed * 1.94 )} kt`;

		}

		const money = game.save.get( 'profile.money', 0 ) || 0;
		this.goldEl.textContent = t( 'hud.money', { n: money } );
		if ( game.clock ) this.clockEl.textContent = game.clock.label();

		const onShip = player && ( player.isOnDeck || player.isAtHelm );
		this.shipCard.classList.toggle( 'sw-hidden', ! onShip );
		if ( onShip && ship ) {

			const p = ship.physics;
			this.speedEl.textContent = t( 'hud.knots', { n: ( Math.abs( p.speed ) * 1.94 ).toFixed( 1 ) } );
			this.sailEl.textContent = t( 'hud.sail', { n: Math.round( Math.max( 0, p.sail ) * 100 ) } );
			this.anchorEl.textContent = t( p.anchored ? 'hud.anchored' : 'hud.underway' );
			this.anchorEl.classList.toggle( 'is-anchored', p.anchored );
			this.hullEl.textContent = t( 'hud.hull', { hp: Math.round( p.hp ), max: p.spec.maxHp } );

		}

		this.controlsEl.classList.toggle( 'sw-hidden', hudMode === 'minimal' );
		if ( hudMode === 'full' ) {

			const key = player?.isInSubmarine ? 'hud.subHint' : player?.isAtHelm ? 'hud.helmHint' : 'hud.footHint';
			this.controlsEl.textContent = t( key );

		}

	}

	dispose() {

		this.root?.remove();

	}

}
