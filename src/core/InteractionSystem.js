// Unified context-sensitive interaction router.
// Replaces the 29 scattered E-key handlers from V86: any object in the world
// (helm, anchor, ladder, cannon, NPC, door, mine lift, quest beacon…) registers
// an interactable with a position, radius, label and callback. Each frame the
// closest valid target in range displays the single HUD prompt and fires on E.

import { t } from './i18n.js';

export class InteractionSystem {

	constructor() {

		this.targets = new Map();
		this.current = null;

	}

	/**
	 * Register (or update) an interactable target.
	 * @param {string} id
	 * @param {{ position: () => {x:number,y:number,z:number}, radius?: number, priority?: number, label: () => string, enabled?: (game) => boolean, interact: (game) => void }} def
	 */
	register( id, def ) {

		this.targets.set( id, { radius: 3.2, priority: 0, ...def, id } );
		return () => this.targets.delete( id );

	}

	unregister( id ) {

		this.targets.delete( id );
		if ( this.current?.id === id ) this.current = null;

	}

	/** Pick the best target near `origin` without touching the DOM (unit-testable). */
	findBest( origin, game ) {

		let best = null, bestScore = Infinity;
		for ( const target of this.targets.values() ) {

			if ( target.enabled && ! target.enabled( game ) ) continue;
			const p = typeof target.position === 'function' ? target.position() : target.position;
			if ( ! p ) continue;
			const d = Math.hypot( p.x - origin.x, ( p.y - origin.y ) * 0.7, p.z - origin.z );
			if ( d > target.radius ) continue;
			const score = d - target.priority * 0.8;
			if ( score < bestScore ) {

				bestScore = score;
				best = target;

			}

		}

		return best;

	}

	update( dt, game ) {

		if ( ! game.state.is( 'playing' ) || game.modals.open || ! game.player ) {

			this.current = null;
			game.ui?.setPrompt( null );
			return;

		}

		const best = this.findBest( game.player.position, game );
		this.current = best;
		if ( best ) {

			const action = typeof best.label === 'function' ? best.label( game ) : best.label;
			game.ui.setPrompt( t( 'hud.interact', { key: game.input.label( 'interact' ), action } ) );
			if ( game.input.pressed( 'interact' ) ) best.interact( game );

		} else {

			game.ui.setPrompt( null );

		}

	}

}
