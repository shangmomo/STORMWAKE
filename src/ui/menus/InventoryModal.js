// Inventory, Fish Hold, Species Log & Gear overview modal (Tab / I key).

import { FISH_SPECIES, UPGRADES } from '../../gameplay/fishing/FishData.js';
import { h } from '../UIRoot.js';
import { t, getLanguage } from '../../core/i18n.js';

export class InventoryModal {

	init( game ) {

		this.game = game;
		game.inventory = this;

		game.bus.on( 'input:action', ( action ) => {

			if ( action !== 'inventory' || ! game.state.is( 'playing' ) ) return;
			if ( game.modals.has( 'inventory' ) ) game.modals.pop( 'inventory' );
			else if ( ! game.modals.open ) this.open();

		} );

	}

	open() {

		const eco = this.game.economy;
		if ( ! eco ) return;
		const zh = getLanguage() === 'zh';
		const hold = eco.hold;
		const log = eco.log;
		const sc = eco.speciesCount();

		const holdSection = hold.length
			? h( 'div.sw-shop-list', hold.map( ( f ) => {

				const sp = FISH_SPECIES[ f.id ] || FISH_SPECIES.snapper;
				return h( 'div.sw-shop-row',
					h( 'span', { text: `${zh ? sp.zh : sp.en} (${f.kg.toFixed( 1 )} kg)` } ),
					h( 'span.sw-price', { text: `~${f.value} G` } ) );

			} ) )
			: h( 'p.sw-muted', { i18n: 'economy.holdEmpty' } );

		const logGrid = h( 'div.sw-species-grid', Object.entries( FISH_SPECIES ).map( ( [ id, sp ] ) => {

			const rec = log[ id ];
			return h( `div.sw-species-card${rec ? '.found' : ''}`,
				h( 'div.sw-shop-name', { text: rec ? ( zh ? sp.zh : sp.en ) : '???' } ),
				h( 'div.sw-shop-sub', {
					text: rec
						? t( 'inventory.speciesRec', { count: rec.count, kg: rec.maxKg.toFixed( 1 ) } )
						: t( 'inventory.zone_' + sp.zone ),
				} ) );

		} ) );

		const gearRows = Object.entries( UPGRADES ).map( ( [ key, tr ] ) => {

			const lvl = eco.upgrades[ key ] | 0;
			const cur = tr.levels[ lvl ];
			return h( 'div.sw-shop-row',
				h( 'span', { text: zh ? tr.zh : tr.en } ),
				h( 'span.sw-tag', { text: `${zh ? cur.zh : cur.en}` } ) );

		} );

		this.game.ui.openModal( 'inventory', [
			h( 'h2.sw-title', { i18n: 'inventory.title' } ),
			h( 'p.sw-muted', {
				text: t( 'inventory.summary', {
					gold: eco.money,
					kg: eco.holdWeight().toFixed( 1 ),
					max: eco.holdCapacity(),
					found: sc.found,
					total: sc.total,
					treasures: eco.collectibles.length,
				} ),
			} ),
			h( 'div.sw-section', { i18n: 'inventory.holdSec' } ),
			holdSection,
			h( 'div.sw-section', { i18n: 'inventory.logSec' } ),
			logGrid,
			h( 'div.sw-section', { i18n: 'inventory.gearSec' } ),
			h( 'div.sw-shop-list', gearRows ),
			h( 'div.sw-modal-actions', h( 'button.sw-btn.primary', { i18n: 'menu.back', onClick: () => this.game.modals.pop( 'inventory' ) } ) ),
		] );

	}

}
