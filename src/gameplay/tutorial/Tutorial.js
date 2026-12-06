// Single linear onboarding checklist (5 milestones) replacing legacy
// overlapping tutorial popups. Collapsible/dismissible with one click and
// persisted in SaveStore; awards +100G Captain's Bonus upon completion.

import { h } from '../../ui/UIRoot.js';
import { t, getLanguage } from '../../core/i18n.js';

export const TUTORIAL_STEPS = [
	{ id: 'catch', event: 'fishing:caught', zh: '按 R 抛竿钓起第一条鱼', en: 'Press R and catch your first fish' },
	{ id: 'sell', event: 'economy:soldFish', zh: '去码头找老乔出售渔获', en: 'Sell your catch to Joe at the pier' },
	{ id: 'upgrade', event: 'economy:upgrade', zh: '在玛塔船坞购买一项升级', en: 'Buy any upgrade at Marta’s shipyard' },
	{ id: 'voyage', event: 'voyage:accepted', zh: '按 J 接取一个航海悬赏任务', en: 'Press J to accept a Voyage contract' },
	{ id: 'sail', event: 'ship:anchor', zh: '登船掌舵并按空格起锚出航', en: 'Board your ship and press Space to weigh anchor' },
];

export class Tutorial {

	init( game ) {

		this.game = game;
		game.tutorial = this;

		const st = this._state();
		for ( const step of TUTORIAL_STEPS ) {

			game.bus.on( step.event, () => this.completeStep( step.id ) );

		}

		if ( typeof document !== 'undefined' && game.ui?.hud ) {

			this.stepText = h( 'div.sw-tut-text' );
			this.stepCount = h( 'span.sw-tut-count' );
			this.card = h( 'div.sw-tut-card.sw-panel.sw-hidden',
				h( 'div.sw-tut-head',
					h( 'span.sw-tut-title', { i18n: 'tutorial.title' } ),
					this.stepCount,
					h( 'button.sw-tut-close', { text: '×', title: 'Hide', onClick: () => this.dismiss() } ) ),
				this.stepText );
			game.ui.hud.append( this.card );

		}

		this._refresh();
		game.bus.on( 'game:change', () => this._refresh() );
		game.bus.on( 'settings:change', () => this._refresh() );

		// suppress unused var warning
		void st;

	}

	_state() {

		let s = this.game.save.get( 'systems.tutorial' );
		if ( ! s ) {

			s = { done: [], dismissed: false, rewarded: false };
			this.game.save.set( 'systems.tutorial', s );

		}

		return s;

	}

	get nextStep() {

		const s = this._state();
		if ( s.dismissed ) return null;
		return TUTORIAL_STEPS.find( ( st ) => ! s.done.includes( st.id ) ) || null;

	}

	completeStep( id ) {

		const s = this._state();
		if ( s.done.includes( id ) ) return;
		const done = [ ...s.done, id ];
		const allDone = done.length >= TUTORIAL_STEPS.length;
		const rewarded = s.rewarded || allDone;
		this.game.save.set( 'systems.tutorial', { ...s, done, rewarded } );

		if ( allDone && ! s.rewarded ) {

			this.game.economy?.addMoney( 100 );
			this.game.ui.toast( t( 'tutorial.allDone', { gold: 100 } ), 4200 );

		}

		this._refresh();

	}

	dismiss() {

		const s = this._state();
		this.game.save.set( 'systems.tutorial', { ...s, dismissed: true } );
		this._refresh();

	}

	_refresh() {

		if ( ! this.card ) return;
		const nxt = this.nextStep;
		const show = !! nxt && this.game.state.is( 'playing' ) && this.game.settings.get( 'hud' ) === 'full';
		this.card.classList.toggle( 'sw-hidden', ! show );
		if ( ! show ) return;

		const s = this._state();
		const zh = getLanguage() === 'zh';
		this.stepCount.textContent = `${s.done.length}/${TUTORIAL_STEPS.length}`;
		this.stepText.textContent = zh ? nxt.zh : nxt.en;

	}

	dispose() {

		this.card?.remove();

	}

}
