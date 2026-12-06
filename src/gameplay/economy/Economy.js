// Central player economy, fish hold, species log, gear upgrades, shipyard
// ownership, home decor and beach collectibles. Persisted under SaveStore.

import { FISH_SPECIES, UPGRADES, defaultUpgrades, gearStats, nextUpgrade } from '../fishing/FishData.js';

export const SHIP_PRICES = {
	sloop: 0,
	dutch: 600,
};

export const HOME_DECOR = [
	{ id: 'compassTable', cost: 80, zh: '黄铜星盘桌', en: 'Brass Astrolabe Table', bonus: 0.05, color: 0xd9a84c },
	{ id: 'shipLantern', cost: 120, zh: '船长黄金挂灯', en: 'Captain Gold Lantern', bonus: 0.05, color: 0xffb84d },
	{ id: 'trophyMarlin', cost: 180, zh: '蓝枪鱼墙饰标本', en: 'Mounted Blue Marlin', bonus: 0.08, color: 0x3b86b8 },
	{ id: 'treasureChest', cost: 240, zh: '战利品宝箱', en: 'Plundered Strongbox', bonus: 0.12, color: 0x8f5626 },
];

export class Economy {

	init( game ) {

		this.game = game;
		game.economy = this;

		// migrate legacy Tidewater money/upgrades if present and fresh
		if ( game.save.get( 'profile.money' ) == null ) {

			const leg = game.save.legacy( 'tidewater.save.v1' );
			const startMoney = typeof leg?.money === 'number' ? leg.money : 40;
			game.save.set( 'profile.money', startMoney );

		}

		if ( ! game.save.get( 'systems.economy.upgrades' ) ) {

			game.save.set( 'systems.economy.upgrades', defaultUpgrades() );

		}

		if ( ! game.save.get( 'systems.economy.ownedShips' ) ) {

			game.save.set( 'systems.economy.ownedShips', [ 'sloop' ] );

		}

		if ( ! game.save.get( 'systems.fishing.hold' ) ) {

			game.save.set( 'systems.fishing.hold', [] );

		}

		if ( ! game.save.get( 'systems.fishing.log' ) ) {

			game.save.set( 'systems.fishing.log', {} );

		}

		if ( ! game.save.get( 'systems.economy.decor' ) ) {

			game.save.set( 'systems.economy.decor', [] );

		}

		if ( ! game.save.get( 'systems.economy.collectibles' ) ) {

			game.save.set( 'systems.economy.collectibles', [] );

		}

		if ( game.save.get( 'profile.hp' ) == null ) {

			game.save.set( 'profile.hp', 100 );

		}

	}

	get money() {

		return this.game.save.get( 'profile.money', 0 ) | 0;

	}

	addMoney( amount ) {

		const next = Math.max( 0, this.money + Math.round( amount ) );
		this.game.save.set( 'profile.money', next );
		this.game.bus.emit( 'economy:money', next );
		return next;

	}

	spend( amount ) {

		const cost = Math.round( amount );
		if ( cost < 0 || this.money < cost ) return false;
		this.addMoney( - cost );
		return true;

	}

	get hp() {

		return this.game.save.get( 'profile.hp', 100 );

	}

	setHp( value ) {

		const clamped = Math.max( 0, Math.min( 100, Math.round( value ) ) );
		this.game.save.set( 'profile.hp', clamped );
		return clamped;

	}

	get upgrades() {

		return this.game.save.get( 'systems.economy.upgrades', defaultUpgrades() );

	}

	stats() {

		return gearStats( this.upgrades );

	}

	nextUpgrade( key ) {

		return nextUpgrade( this.upgrades, key );

	}

	buyUpgrade( key ) {

		const nxt = this.nextUpgrade( key );
		if ( ! nxt ) return { ok: false, reason: 'maxed' };
		if ( ! this.spend( nxt.cost ) ) return { ok: false, reason: 'funds' };
		const u = { ...this.upgrades, [ key ]: nxt.index };
		this.game.save.set( 'systems.economy.upgrades', u );
		this.game.bus.emit( 'economy:upgrade', key, nxt.index );
		return { ok: true, level: nxt.index, item: nxt };

	}

	// ---------- fish hold & species log ----------

	get hold() {

		return this.game.save.get( 'systems.fishing.hold', [] );

	}

	get log() {

		return this.game.save.get( 'systems.fishing.log', {} );

	}

	holdWeight() {

		return + this.hold.reduce( ( s, f ) => s + ( f.kg || 0 ), 0 ).toFixed( 2 );

	}

	holdCapacity() {

		return this.stats().holdKg || 35;

	}

	sellMultiplier() {

		const owned = this.decor;
		let bonus = 0;
		for ( const d of HOME_DECOR ) if ( owned.includes( d.id ) ) bonus += d.bonus;
		return 1 + bonus;

	}

	addCatch( item ) {

		// always record the species in the logbook even if the cooler is full
		const log = { ...this.log };
		const prev = log[ item.id ] || { count: 0, maxKg: 0 };
		log[ item.id ] = {
			count: prev.count + 1,
			maxKg: Math.max( prev.maxKg, item.kg ),
		};
		this.game.save.set( 'systems.fishing.log', log );

		if ( this.holdWeight() + item.kg > this.holdCapacity() + 0.01 ) {

			return { stored: false, full: true };

		}

		const hold = [ ...this.hold, item ];
		this.game.save.set( 'systems.fishing.hold', hold );
		return { stored: true, full: false };

	}

	sellAllFish() {

		const items = this.hold;
		if ( ! items.length ) return { count: 0, total: 0 };
		const mult = this.sellMultiplier();
		const total = Math.round( items.reduce( ( s, f ) => s + ( f.value || 0 ), 0 ) * mult );
		this.game.save.set( 'systems.fishing.hold', [] );
		this.addMoney( total );
		this.game.bus.emit( 'economy:soldFish', items.length, total );
		return { count: items.length, total };

	}

	// ---------- ships ----------

	get ownedShips() {

		return this.game.save.get( 'systems.economy.ownedShips', [ 'sloop' ] );

	}

	ownsShip( cls ) {

		return this.ownedShips.includes( cls );

	}

	async buyOrSelectShip( cls ) {

		if ( ! ( cls in SHIP_PRICES ) ) return { ok: false, reason: 'unknown' };
		if ( ! this.ownsShip( cls ) ) {

			if ( ! this.spend( SHIP_PRICES[ cls ] ) ) return { ok: false, reason: 'funds' };
			this.game.save.set( 'systems.economy.ownedShips', [ ...this.ownedShips, cls ] );

		}

		await this.game.ship?.setShipClass( cls );
		return { ok: true, shipClass: cls };

	}

	// ---------- home decor & collectibles ----------

	get decor() {

		return this.game.save.get( 'systems.economy.decor', [] );

	}

	buyDecor( id ) {

		const item = HOME_DECOR.find( ( d ) => d.id === id );
		if ( ! item || this.decor.includes( id ) ) return { ok: false, reason: 'owned' };
		if ( ! this.spend( item.cost ) ) return { ok: false, reason: 'funds' };
		const next = [ ...this.decor, id ];
		this.game.save.set( 'systems.economy.decor', next );
		this.game.bus.emit( 'economy:decor', id );
		return { ok: true, item };

	}

	get collectibles() {

		return this.game.save.get( 'systems.economy.collectibles', [] );

	}

	claimCollectible( id, gold ) {

		if ( this.collectibles.includes( id ) ) return false;
		this.game.save.set( 'systems.economy.collectibles', [ ...this.collectibles, id ] );
		this.addMoney( gold );
		this.game.bus.emit( 'economy:collectible', id, gold );
		return true;

	}

	speciesCount() {

		return { found: Object.keys( this.log ).length, total: Object.keys( FISH_SPECIES ).length };

	}

}

export { UPGRADES };
