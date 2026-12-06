// WebAudio SoundScape: procedural ocean surf + wind ambience + synthesized
// gameplay SFX wired cleanly to EventBus and Settings volumes. Auto-unlocks on
// first user gesture with zero autoplay console warnings.

export class SoundScape {

	constructor() {

		this.ctx = null;
		this.master = null;
		this.ambGain = null;
		this.sfxGain = null;
		this.surfFilter = null;
		this.surfGain = null;
		this.unlocked = false;

	}

	init( game ) {

		this.game = game;
		game.audio = this;
		if ( typeof window === 'undefined' || ! ( window.AudioContext || window.webkitAudioContext ) ) return;

		this._unlock = () => this._ensureAudio();
		window.addEventListener( 'pointerdown', this._unlock, { once: true } );
		window.addEventListener( 'keydown', this._unlock, { once: true } );

		game.bus.on( 'settings:change', () => this._applyVolumes() );
		game.bus.on( 'fishing:cast', () => this.playWhoosh() );
		game.bus.on( 'fishing:splash', () => this.playSplash() );
		game.bus.on( 'fishing:bite', () => this.playChime( 660, 0.14 ) );
		game.bus.on( 'fishing:caught', () => this.playFanfare( [ 523, 659, 784 ] ) );
		game.bus.on( 'economy:soldFish', () => this.playCoins() );
		game.bus.on( 'economy:collectible', () => this.playCoins() );
		game.bus.on( 'economy:upgrade', () => this.playFanfare( [ 440, 554, 659 ] ) );
		game.bus.on( 'voyage:accepted', () => this.playHorn( 196 ) );
		game.bus.on( 'voyage:completed', () => this.playFanfare( [ 392, 494, 587, 784 ] ) );
		game.bus.on( 'titan:defeated', () => this.playFanfare( [ 294, 370, 440, 587 ] ) );
		game.bus.on( 'ship:anchor', () => this.playClank() );

	}

	_ensureAudio() {

		if ( this.unlocked ) return;
		const AC = window.AudioContext || window.webkitAudioContext;
		if ( ! AC ) return;
		try {

			const ctx = new AC();
			this.ctx = ctx;
			this.master = ctx.createGain();
			this.ambGain = ctx.createGain();
			this.sfxGain = ctx.createGain();
			this.ambGain.connect( this.master );
			this.sfxGain.connect( this.master );
			this.master.connect( ctx.destination );

			// continuous filtered noise buffer for ocean surf & wind bed
			const len = ctx.sampleRate * 3;
			const buf = ctx.createBuffer( 1, len, ctx.sampleRate );
			const data = buf.getChannelData( 0 );
			let last = 0;
			for ( let i = 0; i < len; i ++ ) {

				const w = Math.random() * 2 - 1;
				last = ( last + 0.04 * w ) / 1.04;
				data[ i ] = last * 3.2;

			}

			const src = ctx.createBufferSource();
			src.buffer = buf;
			src.loop = true;
			const filter = ctx.createBiquadFilter();
			filter.type = 'lowpass';
			filter.frequency.value = 420;
			const gain = ctx.createGain();
			gain.gain.value = 0.22;
			src.connect( filter );
			filter.connect( gain );
			gain.connect( this.ambGain );
			src.start();

			this.surfFilter = filter;
			this.surfGain = gain;
			this.unlocked = true;
			this._applyVolumes();

		} catch { /* audio disabled */ }

	}

	_applyVolumes() {

		if ( ! this.unlocked || ! this.game?.settings ) return;
		const s = this.game.settings;
		this.master.gain.value = s.get( 'masterVolume' ) ?? 0.8;
		this.ambGain.gain.value = s.get( 'ambienceVolume' ) ?? 0.8;
		this.sfxGain.gain.value = s.get( 'sfxVolume' ) ?? 0.9;

	}

	update( dt, game ) {

		if ( ! this.unlocked || ! this.surfFilter ) return;
		if ( this.ctx.state === 'suspended' ) return;

		const wind = game.weather?.wind?.speed ?? 6;
		const underwater = ( game.camera?.position?.y ?? 1 ) < - 0.4;
		const wavePulse = 0.78 + 0.22 * Math.sin( game.time * 0.65 );
		const targetFreq = underwater ? 140 : 280 + wind * 26 * wavePulse;
		const targetGain = underwater ? 0.14 : Math.min( 0.42, ( 0.14 + wind * 0.012 ) * wavePulse );
		this.surfFilter.frequency.setTargetAtTime( targetFreq, this.ctx.currentTime, 0.2 );
		this.surfGain.gain.setTargetAtTime( targetGain, this.ctx.currentTime, 0.2 );

	}

	_tone( freq, dur = 0.18, type = 'triangle', vol = 0.2, delay = 0 ) {

		if ( ! this.unlocked ) return;
		const t0 = this.ctx.currentTime + delay;
		const osc = this.ctx.createOscillator();
		const g = this.ctx.createGain();
		osc.type = type;
		osc.frequency.setValueAtTime( freq, t0 );
		g.gain.setValueAtTime( 0.001, t0 );
		g.gain.exponentialRampToValueAtTime( vol, t0 + 0.02 );
		g.gain.exponentialRampToValueAtTime( 0.001, t0 + dur );
		osc.connect( g );
		g.connect( this.sfxGain );
		osc.start( t0 );
		osc.stop( t0 + dur + 0.02 );

	}

	playChime( freq = 660, dur = 0.18 ) {

		this._tone( freq, dur, 'sine', 0.22 );
		this._tone( freq * 1.5, dur * 0.9, 'sine', 0.12, 0.06 );

	}

	playCoins() {

		this._tone( 987, 0.12, 'triangle', 0.18, 0 );
		this._tone( 1318, 0.18, 'triangle', 0.2, 0.07 );

	}

	playFanfare( notes ) {

		notes.forEach( ( n, i ) => this._tone( n, 0.26, 'triangle', 0.18, i * 0.09 ) );

	}

	playHorn( freq = 185 ) {

		this._tone( freq, 0.65, 'sawtooth', 0.12 );
		this._tone( freq * 1.5, 0.65, 'triangle', 0.1, 0.04 );

	}

	playClank() {

		this._tone( 140, 0.18, 'square', 0.14 );
		this._tone( 95, 0.24, 'triangle', 0.16, 0.05 );

	}

	playWhoosh() {

		this._tone( 320, 0.14, 'sine', 0.08 );

	}

	playSplash() {

		this._tone( 220, 0.12, 'sine', 0.14 );
		this._tone( 130, 0.16, 'triangle', 0.1, 0.05 );

	}

	dispose() {

		window.removeEventListener( 'pointerdown', this._unlock );
		window.removeEventListener( 'keydown', this._unlock );
		this.ctx?.close?.();

	}

}
