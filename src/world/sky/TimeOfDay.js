// Game clock and celestial positions.
//
// One in-game day lasts DAY_MINUTES real minutes (default 24). The sun rises
// in the east at 06:00 and sets in the west at 18:00 on a tropical arc; the
// moon follows the opposite arc. Time is persisted in the save file.

export const DAY_MINUTES = 24;
const MAX_ELEVATION = 72; // tropical noon

export class TimeOfDay {

	constructor() {

		this.hours = 9.5;
		this.speed = 24 / ( DAY_MINUTES * 60 ); // game hours per real second
		this.frozen = false;
		this.day = 1;
		this._saveTimer = 0;

	}

	init( game ) {

		this.game = game;
		this.sky = game.systems.get( 'sky' );
		const saved = game.save.get( 'world.time' );
		if ( saved ) {

			this.hours = saved.hours ?? this.hours;
			this.day = saved.day ?? 1;

		}

		if ( game.qs.has( 'time' ) ) this.hours = Number( game.qs.get( 'time' ) ) % 24;
		if ( game.qs.has( 'freeze' ) ) this.frozen = true;
		game.clock = this;
		this._dirty = true; // applied on the first update, once the sky exists

	}

	/** Sun elevation/azimuth (degrees) for an hour of the day. */
	static sunAt( hours ) {

		const t = ( hours - 6 ) / 12; // 0 sunrise … 1 sunset
		const elevation = Math.sin( t * Math.PI ) * MAX_ELEVATION;
		const azimuth = 90 + t * 180;
		return { elevation, azimuth };

	}

	get isNight() {

		return this.hours < 5.5 || this.hours > 18.6;

	}

	/** "HH:MM" for the HUD. */
	label() {

		const h = Math.floor( this.hours ), m = Math.floor( ( this.hours - h ) * 60 );
		return `${String( h ).padStart( 2, '0' )}:${String( m ).padStart( 2, '0' )}`;

	}

	setHours( h ) {

		this.hours = ( ( h % 24 ) + 24 ) % 24;
		this._apply();

	}

	/** Skip ahead (sleeping, waiting), rolling the day counter. */
	advance( hours ) {

		const total = this.hours + hours;
		this.day += Math.floor( total / 24 );
		this.setHours( total );

	}

	_apply() {

		const { elevation, azimuth } = TimeOfDay.sunAt( this.hours );
		this.sky.setSun( elevation, azimuth );
		this.game.bus.emit( 'time:change', this.hours );

	}

	update( dt, game ) {

		if ( this._dirty ) {

			this._dirty = false;
			this._apply();

		}

		if ( ! this.frozen && game.state.is( 'playing', 'menu' ) ) {

			const prev = this.hours;
			this.hours += dt * this.speed;
			if ( this.hours >= 24 ) {

				this.hours -= 24;
				this.day ++;
				game.bus.emit( 'time:newDay', this.day );

			}

			if ( Math.floor( prev ) !== Math.floor( this.hours ) ) game.bus.emit( 'time:hour', Math.floor( this.hours ) );
			this._apply();

		}

		this._saveTimer += dt;
		if ( this._saveTimer > 5 && game.state.is( 'playing' ) ) {

			this._saveTimer = 0;
			game.save.set( 'world.time', { hours: +this.hours.toFixed( 3 ), day: this.day } );

		}

	}

}
