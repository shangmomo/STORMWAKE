// V89: Symphonic 6/8 D-minor swashbuckling pirate theme synthesizer ("He's a Pirate" style)
// + optional local MP3 soundtrack loader + WebAudio MediaStreamDestination mixer with
// automatic microphone voice-ducking so recorded defense videos have epic BGM + crystal-clear speech.

const MIDI_HZ = m => 440 * Math.pow( 2, ( m - 69 ) / 12 );

// Note helper: [midiNote, startEighth, durationEighths, velocity]
// 6/8 time signature: 6 eighth-notes per bar, ~205 eighth-notes/min (~0.292s per eighth).
// Key: D minor (D=62, E=64, F=65, G=67, A=69, Bb=70, C=72, D5=74, E5=76, F5=77, G5=79, A5=81)
function buildPirateScore() {
	const melody = [];
	const harmony = [];
	const chords = []; // [rootMidi, fifthMidi, thirdMidi, barIndex, barsCount]

	const addPhrase = ( notes, offsetEighth, target = melody ) => {
		let t = offsetEighth;
		for ( const [ m, dur, vel = 0.9 ] of notes ) {
			if ( m > 0 ) target.push( [ m, t, dur, vel ] );
			t += dur;
		}
		return t;
	};

	// Intro: 4 bars (24 eighths) driving D-minor 6/8 cellos & war drums ostinato
	chords.push( [ 38, 45, 50, 0, 4 ] );

	// Section A1 (Bars 4..12 = 48 eighths, pickup at eighth 22): Iconic Main Swashbuckling Theme
	const themeA = [
		[ 57, 1, .75 ], [ 60, 1, .82 ], // pickup: A3, C4
		[ 62, 2, 1.0 ], [ 62, 2, .95 ], [ 62, 1, .88 ], [ 64, 1, .90 ], // D4 D4 D4 E4
		[ 65, 2, 1.0 ], [ 65, 2, .95 ], [ 65, 1, .88 ], [ 67, 1, .92 ], // F4 F4 F4 G4
		[ 64, 2, .98 ], [ 64, 2, .92 ], [ 62, 1, .88 ], [ 60, 1, .86 ], // E4 E4 D4 C4
		[ 60, 1, .88 ], [ 62, 3, 1.0 ], [ 0, 2 ],                        // C4 D4 -

		[ 57, 1, .78 ], [ 60, 1, .84 ], // pickup: A3, C4
		[ 62, 2, 1.0 ], [ 62, 2, .95 ], [ 62, 1, .88 ], [ 65, 1, .92 ], // D4 D4 D4 F4
		[ 67, 2, 1.0 ], [ 67, 2, .95 ], [ 67, 1, .90 ], [ 69, 1, .95 ], // G4 G4 G4 A4
		[ 70, 2, 1.0 ], [ 70, 2, .96 ], [ 69, 1, .90 ], [ 67, 1, .88 ], // Bb4 Bb4 A4 G4
		[ 69, 1, .92 ], [ 62, 3, 1.0 ], [ 0, 2 ],                        // A4 D4 -
	];
	addPhrase( themeA, 22, melody );
	chords.push(
		[ 38, 45, 53, 4, 1 ], [ 34, 41, 50, 5, 1 ], [ 36, 43, 48, 6, 1 ], [ 38, 45, 50, 7, 1 ],
		[ 38, 45, 53, 8, 1 ], [ 43, 50, 55, 9, 1 ], [ 34, 41, 50, 10, 1 ], [ 45, 52, 57, 11, 1 ],
	);

	// Section A2 (Bars 12..20, octave-doubled heroic violins + brass, variation ending on high A4/D5)
	const themeA2 = [
		[ 69, 1, .82 ], [ 72, 1, .88 ], // A4 C5
		[ 74, 2, 1.0 ], [ 74, 2, .96 ], [ 74, 1, .92 ], [ 76, 1, .94 ], // D5 D5 D5 E5
		[ 77, 2, 1.0 ], [ 77, 2, .96 ], [ 77, 1, .92 ], [ 79, 1, .96 ], // F5 F5 F5 G5
		[ 76, 2, 1.0 ], [ 76, 2, .95 ], [ 74, 1, .90 ], [ 72, 1, .88 ], // E5 E5 D5 C5
		[ 72, 1, .90 ], [ 74, 3, 1.0 ], [ 0, 2 ],                        // C5 D5

		[ 69, 1, .85 ], [ 72, 1, .90 ],
		[ 74, 2, 1.0 ], [ 74, 2, .96 ], [ 74, 1, .92 ], [ 77, 1, .95 ], // D5 D5 D5 F5
		[ 79, 2, 1.0 ], [ 79, 2, .96 ], [ 79, 1, .92 ], [ 81, 1, .98 ], // G5 G5 G5 A5
		[ 82, 2, 1.0 ], [ 82, 2, .98 ], [ 81, 1, .94 ], [ 79, 1, .92 ], // Bb5 Bb5 A5 G5
		[ 81, 2, 1.0 ], [ 74, 2, .96 ], [ 0, 2 ],
	];
	addPhrase( themeA2, 70, melody );
	addPhrase( themeA.map( n => [ n[ 0 ], n[ 1 ], ( n[ 2 ] || .8 ) * .65 ] ), 70, harmony );
	chords.push(
		[ 38, 45, 53, 12, 1 ], [ 34, 41, 50, 13, 1 ], [ 41, 48, 53, 14, 1 ], [ 38, 45, 50, 15, 1 ],
		[ 34, 41, 50, 16, 1 ], [ 43, 50, 55, 17, 1 ], [ 34, 41, 50, 18, 1 ], [ 38, 45, 50, 19, 1 ],
	);

	// Section B (Bars 20..28): Soaring Swashbuckling Continuation
	const themeB = [
		[ 62, 1, .85 ], [ 64, 1, .88 ], // pickup D4 E4
		[ 65, 2, 1.0 ], [ 65, 2, .95 ], [ 67, 1, .92 ], [ 69, 1, .96 ], // F4 F4 G4 A4
		[ 65, 2, .98 ], [ 62, 2, .92 ], [ 64, 1, .88 ], [ 65, 1, .92 ], // F4 D4 E4 F4
		[ 67, 2, 1.0 ], [ 67, 2, .95 ], [ 69, 1, .94 ], [ 70, 1, .98 ], // G4 G4 A4 Bb4
		[ 69, 2, .98 ], [ 65, 2, .92 ], [ 62, 1, .86 ], [ 64, 1, .88 ], // A4 F4 D4 E4
		[ 65, 2, 1.0 ], [ 65, 2, .95 ], [ 67, 2, .96 ],                 // F4 F4 G4
		[ 69, 2, 1.0 ], [ 65, 2, .94 ], [ 62, 1, .88 ], [ 65, 1, .92 ], // A4 F4 D4 F4
		[ 64, 2, .98 ], [ 64, 2, .94 ], [ 65, 1, .90 ], [ 62, 1, .88 ], // E4 E4 F4 D4
		[ 64, 3, 1.0 ], [ 69, 3, .95 ],                                 // E4 - A4 -
	];
	addPhrase( themeB, 118, melody );
	chords.push(
		[ 41, 48, 53, 20, 1 ], [ 38, 45, 50, 21, 1 ], [ 43, 50, 55, 22, 1 ], [ 41, 48, 53, 23, 1 ],
		[ 34, 41, 50, 24, 1 ], [ 38, 45, 50, 25, 1 ], [ 36, 43, 48, 26, 1 ], [ 45, 52, 57, 27, 1 ],
	);

	// Section C (Bars 28..36): Heroic Broadside Climax (Bb -> F -> C -> Dm -> Bb -> Gm -> A -> Dm)
	const themeC = [
		[ 74, 3, 1.0 ], [ 77, 3, 1.0 ],                                 // D5 - F5 -
		[ 76, 2, .98 ], [ 74, 2, .95 ], [ 72, 2, .94 ],                 // E5 D5 C5
		[ 70, 3, 1.0 ], [ 69, 2, .95 ], [ 67, 1, .90 ],                 // Bb4 - A4 G4
		[ 69, 3, 1.0 ], [ 62, 3, .94 ],                                 // A4 - D4 -
		[ 70, 3, 1.0 ], [ 74, 3, 1.0 ],                                 // Bb4 - D5 -
		[ 72, 2, .98 ], [ 70, 2, .95 ], [ 69, 2, .94 ],                 // C5 Bb4 A4
		[ 67, 2, .96 ], [ 65, 2, .94 ], [ 64, 2, .94 ],                 // G4 F4 E4
		[ 62, 4, 1.0 ], [ 0, 2 ],                                       // D4!
	];
	addPhrase( themeC, 168, melody );
	addPhrase( themeC.map( n => [ n[ 0 ] > 0 ? n[ 0 ] - 12 : 0, n[ 1 ], ( n[ 2 ] || .9 ) * .75 ] ), 168, harmony );
	chords.push(
		[ 38, 45, 53, 28, 1 ], [ 36, 43, 48, 29, 1 ], [ 34, 41, 50, 30, 1 ], [ 38, 45, 50, 31, 1 ],
		[ 34, 41, 50, 32, 1 ], [ 36, 43, 48, 33, 1 ], [ 43, 50, 55, 34, 1 ], [ 38, 45, 50, 35, 1 ],
	);

	return { melody, harmony, chords, totalBars: 36, totalEighths: 36 * 6 };
}

export class PirateThemeSynthV89 {
	constructor() {
		this.ctx = null;
		this.masterGain = null;
		this.bgmGain = null;
		this.micGain = null;
		this.streamDest = null;
		this.playing = false;
		this.volume = 0.26; // balanced under spoken narration
		this.duckMultiplier = 1.0;
		this.eighthSec = 0.285; // ~210 eighth-notes/min lively pirate tempo
		this.score = buildPirateScore();
		this._timer = null;
		this._nextEighth = 0;
		this._nextTime = 0;
		this.customBuffer = null;
		this.customSource = null;
		this.customName = '';
		this._analyser = null;
		this._micData = null;
	}

	ensureContext() {
		if ( this.ctx ) return this.ctx;
		const AC = window.AudioContext || window.webkitAudioContext;
		if ( !AC ) return null;
		const ctx = this.ctx = new AC();

		this.streamDest = ctx.createMediaStreamDestination();
		this.masterGain = ctx.createGain();
		this.masterGain.gain.value = 1.0;
		this.masterGain.connect( ctx.destination );
		this.masterGain.connect( this.streamDest );

		this.bgmGain = ctx.createGain();
		this.bgmGain.gain.value = this.volume;

		// Lush concert-hall impulse reverb for orchestral depth
		const convolver = ctx.createConvolver();
		const rate = ctx.sampleRate;
		const length = Math.floor( rate * 1.65 );
		const impulse = ctx.createBuffer( 2, length, rate );
		for ( let c = 0; c < 2; c ++ ) {
			const data = impulse.getChannelData( c );
			for ( let i = 0; i < length; i ++ ) {
				data[ i ] = ( Math.random() * 2 - 1 ) * Math.pow( 1 - i / length, 2.4 );
			}
		}
		convolver.buffer = impulse;
		const wet = ctx.createGain();
		wet.gain.value = 0.28;
		const dry = ctx.createGain();
		dry.gain.value = 0.85;

		this.bgmGain.connect( dry );
		this.bgmGain.connect( convolver );
		convolver.connect( wet );
		dry.connect( this.masterGain );
		wet.connect( this.masterGain );

		return ctx;
	}

	attachMicrophoneStream( micStream ) {
		const ctx = this.ensureContext();
		if ( !ctx || !micStream ) return null;
		if ( this._micSource ) {
			try { this._micSource.disconnect(); } catch {}
		}
		const src = this._micSource = ctx.createMediaStreamSource( micStream );
		this.micGain = ctx.createGain();
		this.micGain.gain.value = 1.18;
		// Route mic ONLY to streamDest (NOT ctx.destination speakers, avoiding speaker feedback echo!)
		src.connect( this.micGain );
		this.micGain.connect( this.streamDest );

		// Auto-ducking analyser: gently lowers BGM when user speaks into mic!
		const analyser = this._analyser = ctx.createAnalyser();
		analyser.fftSize = 256;
		this._micData = new Uint8Array( analyser.frequencyBinCount );
		src.connect( analyser );
		return this.streamDest.stream;
	}

	getMixedAudioStream() {
		this.ensureContext();
		return this.streamDest?.stream || null;
	}

	async loadCustomAudioFile( file ) {
		if ( !file ) return false;
		const ctx = this.ensureContext();
		if ( !ctx ) return false;
		const ab = await file.arrayBuffer();
		this.customBuffer = await ctx.decodeAudioData( ab );
		this.customName = file.name;
		if ( this.playing ) {
			this.stop();
			this.start();
		}
		return true;
	}

	setVolume( v ) {
		this.volume = Math.max( 0, Math.min( 1, Number( v ) || 0 ) );
		if ( this.bgmGain && this.ctx ) {
			this.bgmGain.gain.setTargetAtTime( this.volume * this.duckMultiplier, this.ctx.currentTime, 0.08 );
		}
	}

	updateDucking() {
		if ( !this.playing || !this.ctx || !this.bgmGain ) return;
		let speaking = false;
		if ( this._analyser && this._micData ) {
			this._analyser.getByteTimeDomainData( this._micData );
			let sumSq = 0;
			for ( let i = 0; i < this._micData.length; i ++ ) {
				const d = ( this._micData[ i ] - 128 ) / 128;
				sumSq += d * d;
			}
			const rms = Math.sqrt( sumSq / this._micData.length );
			speaking = rms > 0.028;
		}
		const targetDuck = speaking ? 0.42 : 1.0;
		this.duckMultiplier += ( targetDuck - this.duckMultiplier ) * 0.25;
		this.bgmGain.gain.setTargetAtTime( this.volume * this.duckMultiplier, this.ctx.currentTime, 0.08 );
	}

	start() {
		const ctx = this.ensureContext();
		if ( !ctx ) return;
		if ( ctx.state === 'suspended' ) ctx.resume();
		if ( this.playing ) return;
		this.playing = true;

		if ( this.customBuffer ) {
			const src = this.customSource = ctx.createBufferSource();
			src.buffer = this.customBuffer;
			src.loop = true;
			src.connect( this.bgmGain );
			src.start( 0 );
			return;
		}

		this._nextEighth = 0;
		this._nextTime = ctx.currentTime + 0.06;
		this._scheduleLoop();
		this._timer = setInterval( () => {
			this._scheduleLoop();
			this.updateDucking();
		}, 90 );
	}

	stop() {
		this.playing = false;
		if ( this._timer ) {
			clearInterval( this._timer );
			this._timer = null;
		}
		if ( this.customSource ) {
			try { this.customSource.stop(); this.customSource.disconnect(); } catch {}
			this.customSource = null;
		}
	}

	_playStringsBrassLead( freq, start, dur, vel ) {
		const ctx = this.ctx;
		const out = ctx.createGain();
		const filter = ctx.createBiquadFilter();
		filter.type = 'lowpass';
		filter.frequency.setValueAtTime( 1100, start );
		filter.frequency.exponentialRampToValueAtTime( 2900, start + Math.min( 0.08, dur * 0.4 ) );
		filter.frequency.exponentialRampToValueAtTime( 1500, start + dur );

		out.gain.setValueAtTime( 0.0001, start );
		out.gain.linearRampToValueAtTime( 0.24 * vel, start + 0.028 );
		out.gain.setValueAtTime( 0.21 * vel, start + Math.max( 0.03, dur - 0.045 ) );
		out.gain.exponentialRampToValueAtTime( 0.0001, start + dur + 0.05 );

		// Ensemble: 2 detuned sawtooth violins + 1 warm triangle French horn
		for ( const [ type, detune, gainVal ] of [ [ 'sawtooth', -7, 0.45 ], [ 'sawtooth', 7, 0.45 ], [ 'triangle', 0, 0.55 ] ] ) {
			const osc = ctx.createOscillator();
			const g = ctx.createGain();
			osc.type = type;
			osc.frequency.setValueAtTime( freq, start );
			osc.detune.setValueAtTime( detune, start );
			g.gain.value = gainVal;
			osc.connect( g );
			g.connect( filter );
			osc.start( start );
			osc.stop( start + dur + 0.07 );
		}
		filter.connect( out );
		out.connect( this.bgmGain );
	}

	_playOstinatoCellos( freq, start, dur, accent ) {
		const ctx = this.ctx;
		const osc = ctx.createOscillator();
		const osc2 = ctx.createOscillator();
		const filter = ctx.createBiquadFilter();
		const g = ctx.createGain();
		osc.type = 'sawtooth';
		osc2.type = 'triangle';
		osc.frequency.setValueAtTime( freq, start );
		osc2.frequency.setValueAtTime( freq * 2, start );
		osc.detune.setValueAtTime( -4, start );

		filter.type = 'lowpass';
		filter.frequency.setValueAtTime( accent ? 950 : 640, start );
		filter.frequency.exponentialRampToValueAtTime( 320, start + dur );

		const peak = accent ? 0.23 : 0.14;
		g.gain.setValueAtTime( 0.0001, start );
		g.gain.linearRampToValueAtTime( peak, start + 0.015 );
		g.gain.exponentialRampToValueAtTime( 0.0001, start + dur );

		osc.connect( filter );
		osc2.connect( filter );
		filter.connect( g );
		g.connect( this.bgmGain );
		osc.start( start );
		osc2.start( start );
		osc.stop( start + dur + 0.02 );
		osc2.stop( start + dur + 0.02 );
	}

	_playTimpani( freq, start, heavy ) {
		const ctx = this.ctx;
		const osc = ctx.createOscillator();
		const g = ctx.createGain();
		osc.type = 'sine';
		osc.frequency.setValueAtTime( freq * 1.45, start );
		osc.frequency.exponentialRampToValueAtTime( freq, start + 0.09 );
		g.gain.setValueAtTime( heavy ? 0.34 : 0.20, start );
		g.gain.exponentialRampToValueAtTime( 0.0001, start + ( heavy ? 0.34 : 0.22 ) );
		osc.connect( g );
		g.connect( this.bgmGain );
		osc.start( start );
		osc.stop( start + 0.36 );
	}

	_scheduleLoop() {
		const ctx = this.ctx;
		if ( !ctx || !this.playing || this.customBuffer ) return;
		const horizon = ctx.currentTime + 0.32;
		const { melody, harmony, chords, totalEighths } = this.score;
		const E = this.eighthSec;

		while ( this._nextTime < horizon ) {
			const step = this._nextEighth % totalEighths;
			const bar = Math.floor( step / 6 );
			const inBar = step % 6;
			const t = this._nextTime;

			// Active chord for this bar
			const ch = chords.find( c => bar >= c[ 3 ] && bar < c[ 3 ] + c[ 4 ] ) || [ 38, 45, 50 ];

			// Driving 6/8 cello/bass spiccato ostinato (DUM-da-da DUM-da-da)
			const bassNote = inBar === 0 ? ch[ 0 ] : inBar === 3 ? ch[ 1 ] : ch[ 2 ];
			this._playOstinatoCellos( MIDI_HZ( bassNote ), t, E * 0.82, inBar === 0 || inBar === 3 );

			// War timpani on beat 1 (inBar===0) and beat 4 (inBar===3) + pickup pulse on beat 6
			if ( inBar === 0 ) this._playTimpani( MIDI_HZ( ch[ 0 ] ), t, true );
			else if ( inBar === 3 ) this._playTimpani( MIDI_HZ( ch[ 0 ] + 7 ), t, false );
			else if ( inBar === 5 && bar % 2 === 1 ) this._playTimpani( MIDI_HZ( ch[ 0 ] ), t, false );

			// Lead melody notes starting at this eighth
			for ( const [ m, s, dur, vel ] of melody ) {
				if ( s === step ) this._playStringsBrassLead( MIDI_HZ( m ), t, dur * E * 0.94, vel );
			}
			// French horn / lower octave harmony
			for ( const [ m, s, dur, vel ] of harmony ) {
				if ( s === step ) this._playStringsBrassLead( MIDI_HZ( m ), t, dur * E * 0.92, vel );
			}

			this._nextEighth ++;
			this._nextTime += E;
		}
	}
}
