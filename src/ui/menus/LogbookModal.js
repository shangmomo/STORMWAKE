// Voyage Logbook & Quest Board modal (J key or Harbour Notice Board).

import { VOYAGE_QUESTS } from '../../gameplay/voyage/VoyageDefs.js';
import { h } from '../UIRoot.js';
import { t, getLanguage } from '../../core/i18n.js';

export class LogbookModal {

	init( game ) {

		this.game = game;
		game.logbook = this;

		game.bus.on( 'input:action', ( action ) => {

			if ( action !== 'journal' || ! game.state.is( 'playing' ) ) return;
			if ( game.modals.has( 'logbook' ) ) game.modals.pop( 'logbook' );
			else if ( ! game.modals.open ) this.open();

		} );

	}

	open() {

		const v = this.game.voyage;
		if ( ! v ) return;
		const zh = getLanguage() === 'zh';
		const active = v.activeQuest;
		const done = new Set( v.completed );

		const body = [
			h( 'h2.sw-title', { i18n: 'voyage.logTitle' } ),
			h( 'p.sw-muted', { text: t( 'voyage.repSummary', { rep: v.reputation, done: done.size, total: VOYAGE_QUESTS.length } ) } ),
		];

		if ( active ) {

			const st = v.currentStage;
			body.push(
				h( 'div.sw-section', { i18n: 'voyage.activeSec' } ),
				h( 'div.sw-shop-row',
					h( 'div',
						h( 'div.sw-shop-name', { text: `${zh ? active.zh : active.en} (+${active.reward} G)` } ),
						h( 'div.sw-shop-sub', { text: st ? ( zh ? st.zh : st.en ) : '' } ) ),
					h( 'button.sw-btn.small.ghost', {
						i18n: 'voyage.abandonBtn',
						onClick: () => {

							v.abandon();
							this.game.modals.pop( 'logbook' );
							this.open();

						},
					} ) )
			);

		}

		body.push( h( 'div.sw-section', { i18n: 'voyage.availableSec' } ) );
		const rows = VOYAGE_QUESTS.map( ( q ) => {

			const isActive = active?.id === q.id;
			const isDone = done.has( q.id );
			const btn = isActive
				? h( 'span.sw-tag', { i18n: 'voyage.inProgress' } )
				: h( `button.sw-btn.small${isDone ? '' : '.primary'}`, {
					text: isDone ? t( 'voyage.replayBtn' ) : t( 'voyage.acceptBtn' ),
					onClick: () => {

						v.accept( q.id );
						this.game.modals.pop( 'logbook' );

					},
				} );
			return h( 'div.sw-shop-row',
				h( 'div',
					h( 'div.sw-shop-name', { text: `${zh ? q.zh : q.en}  ·  ${q.reward} G${isDone ? ' ✓' : ''}` } ),
					h( 'div.sw-shop-sub', { text: zh ? q.descZh : q.descEn } ) ),
				btn );

		} );
		body.push( h( 'div.sw-shop-list', rows ) );
		body.push( h( 'div.sw-modal-actions',
			h( 'button.sw-btn.small', {
				i18n: 'companion.askBtn',
				onClick: () => {

					this.game.modals.pop( 'logbook' );
					this.game.companion?.openModal();

				},
			} ),
			h( 'button.sw-btn.primary', { i18n: 'menu.back', onClick: () => this.game.modals.pop( 'logbook' ) } ) ) );

		this.game.ui.openModal( 'logbook', body );

	}

}
