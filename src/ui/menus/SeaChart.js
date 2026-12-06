// Live Sea Chart modal (M key):
// Renders terrain contour + bathymetry to a cached 2D canvas, then overlays
// live ship/player positions, wind arrow, harbour, reef, enemy raiders & POIs.

import { WORLD } from '../../world/WorldLayout.js';
import { h } from '../UIRoot.js';
import { t } from '../../core/i18n.js';

const MAP_SPAN = 1400; // world metres across the chart (-700..+700 around centre)
const MAP_CX = 0;
const MAP_CZ = 0;
const CANVAS_PX = 460;

export class SeaChart {

	init( game ) {

		this.game = game;
		game.seaChart = this;
		this._baseCanvas = null;

		game.bus.on( 'input:action', ( action ) => {

			if ( action !== 'map' || ! game.state.is( 'playing' ) ) return;
			if ( game.modals.has( 'seachart' ) ) game.modals.pop( 'seachart' );
			else if ( ! game.modals.open ) this.open();

		} );

	}

	_buildBaseMap() {

		if ( this._baseCanvas ) return this._baseCanvas;
		const c = document.createElement( 'canvas' );
		c.width = CANVAS_PX;
		c.height = CANVAS_PX;
		const ctx = c.getContext( '2d' );
		const img = ctx.createImageData( CANVAS_PX, CANVAS_PX );
		const terrain = this.game.terrain;

		for ( let py = 0; py < CANVAS_PX; py ++ ) {

			const wz = MAP_CZ + ( py / CANVAS_PX - 0.5 ) * MAP_SPAN;
			for ( let px = 0; px < CANVAS_PX; px ++ ) {

				const wx = MAP_CX + ( px / CANVAS_PX - 0.5 ) * MAP_SPAN;
				const hVal = terrain ? terrain.heightAt( wx, wz ) : - 15;
				let r, g, b;
				if ( hVal < - 16 ) { r = 10; g = 34; b = 56; }
				else if ( hVal < - 4 ) { r = 16; g = 56; b = 82; }
				else if ( hVal < 0.1 ) { r = 30; g = 88; b = 108; }
				else if ( hVal < 3.2 ) { r = 202; g = 181; b = 136; }
				else if ( hVal < 22 ) { r = 68; g = 112; b = 64; }
				else if ( hVal < 58 ) { r = 52; g = 86; b = 52; }
				else { r = 92; g = 88; b = 80; }

				// subtle nautical grid lines
				if ( px % 46 === 0 || py % 46 === 0 ) { r += 10; g += 12; b += 12; }

				const i = ( py * CANVAS_PX + px ) * 4;
				img.data[ i ] = Math.min( 255, r );
				img.data[ i + 1 ] = Math.min( 255, g );
				img.data[ i + 2 ] = Math.min( 255, b );
				img.data[ i + 3 ] = 255;

			}

		}

		ctx.putImageData( img, 0, 0 );
		this._baseCanvas = c;
		return c;

	}

	_toCanvas( wx, wz ) {

		return {
			x: ( ( wx - MAP_CX ) / MAP_SPAN + 0.5 ) * CANVAS_PX,
			y: ( ( wz - MAP_CZ ) / MAP_SPAN + 0.5 ) * CANVAS_PX,
		};

	}

	open() {

		const canvas = document.createElement( 'canvas' );
		canvas.width = CANVAS_PX;
		canvas.height = CANVAS_PX;
		canvas.className = 'sw-chart-canvas';
		const coordsEl = h( 'div.sw-meta', { text: '' } );

		const draw = () => {

			const ctx = canvas.getContext( '2d' );
			ctx.drawImage( this._buildBaseMap(), 0, 0 );

			// Reef circle
			const reef = this._toCanvas( WORLD.reef.center.x, WORLD.reef.center.z );
			ctx.strokeStyle = 'rgba(118,225,210,0.65)';
			ctx.setLineDash( [ 4, 4 ] );
			ctx.beginPath();
			ctx.arc( reef.x, reef.y, ( WORLD.reef.radius / MAP_SPAN ) * CANVAS_PX, 0, Math.PI * 2 );
			ctx.stroke();
			ctx.setLineDash( [] );

			// Labels
			ctx.font = '600 11px sans-serif';
			ctx.fillStyle = '#f0dca8';
			const pier = this._toCanvas( WORLD.pier.x, WORLD.pier.zEnd );
			ctx.fillText( t( 'map.pier' ), pier.x + 6, pier.y + 4 );
			const islet = this._toCanvas( WORLD.cartographerIslet.x, WORLD.cartographerIslet.z );
			ctx.fillText( t( 'map.islet' ), islet.x - 24, islet.y - 8 );
			ctx.fillStyle = '#8de2d8';
			ctx.fillText( t( 'map.reef' ), reef.x - 16, reef.y + 4 );

			// Enemy raiders
			for ( const r of this.game.enemyShips?.raiders || [] ) {

				if ( ! r.alive ) continue;
				const p = this._toCanvas( r.x, r.z );
				ctx.fillStyle = '#e65b4f';
				ctx.beginPath();
				ctx.arc( p.x, p.y, 4.5, 0, Math.PI * 2 );
				ctx.fill();

			}

			// Extra POI markers pushed by Voyage/Titans/Land systems
			for ( const m of this.game.mapMarkers || [] ) {

				const p = this._toCanvas( m.x, m.z );
				ctx.fillStyle = m.color || '#f4d378';
				ctx.beginPath();
				ctx.arc( p.x, p.y, 5, 0, Math.PI * 2 );
				ctx.fill();
				if ( m.label ) ctx.fillText( m.label, p.x + 7, p.y + 4 );

			}

			// Player Ship
			const sp = this.game.ship?.physics;
			if ( sp ) {

				const p = this._toCanvas( sp.x, sp.z );
				ctx.save();
				ctx.translate( p.x, p.y );
				ctx.rotate( - sp.heading + Math.PI );
				ctx.fillStyle = '#f7d47c';
				ctx.beginPath();
				ctx.moveTo( 0, - 8 );
				ctx.lineTo( 5, 6 );
				ctx.lineTo( - 5, 6 );
				ctx.closePath();
				ctx.fill();
				ctx.restore();

			}

			// Player
			const pl = this.game.player?.position;
			if ( pl ) {

				const p = this._toCanvas( pl.x, pl.z );
				ctx.fillStyle = '#6fe6a5';
				ctx.strokeStyle = '#07111c';
				ctx.lineWidth = 2;
				ctx.beginPath();
				ctx.arc( p.x, p.y, 4.5, 0, Math.PI * 2 );
				ctx.fill();
				ctx.stroke();
				coordsEl.textContent = `X ${Math.round( pl.x )} m · Z ${Math.round( pl.z )} m`;

			}

		};

		draw();

		this.game.ui.openModal( 'seachart', [
			h( 'h2.sw-title', { i18n: 'map.title' } ),
			h( 'div.sw-chart-wrap', canvas ),
			coordsEl,
			h( 'div.sw-modal-actions',
				h( 'button.sw-btn.small', {
					i18n: 'economy.recoverShip',
					onClick: () => {

						this.game.ship?.recoverToDock();
						this.game.ui.toast( t( 'economy.shipRecovered' ) );
						draw();

					},
				} ),
				h( 'button.sw-btn.primary', { i18n: 'menu.back', onClick: () => this.game.modals.pop( 'seachart' ) } ) ),
		] );

	}

}
