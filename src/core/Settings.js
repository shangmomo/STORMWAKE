// Player settings, persisted inside the single save file.
//
//   settings.get( 'quality' )             -> 'high'
//   settings.set( 'masterVolume', 0.6 )   -> emits 'settings:change' ( key, value )

export const DEFAULT_SETTINGS = {
	language: 'zh', // 'zh' | 'en'
	quality: 'auto', // 'auto' | 'low' | 'medium' | 'high' | 'ultra'
	masterVolume: 0.8,
	musicVolume: 0.6,
	sfxVolume: 0.9,
	ambienceVolume: 0.8,
	sensitivity: 1.0,
	invertY: false,
	fov: 62,
	showFps: false,
	hud: 'full', // 'full' | 'minimal' | 'hidden'
	subtitles: true,
};

export const SETTING_OPTIONS = {
	language: [ 'zh', 'en' ],
	quality: [ 'auto', 'low', 'medium', 'high', 'ultra' ],
	hud: [ 'full', 'minimal', 'hidden' ],
};

export class Settings {

	constructor( save, bus ) {

		this.save = save;
		this.bus = bus;
		const stored = save.get( 'settings', {} );
		this.values = { ...DEFAULT_SETTINGS, ...stored };
		// first run: follow the browser language
		if ( ! ( 'language' in stored ) && typeof navigator !== 'undefined' ) {

			this.values.language = /^zh/i.test( navigator.language || 'zh' ) ? 'zh' : 'en';

		}

	}

	get( key ) {

		return this.values[ key ];

	}

	set( key, value ) {

		if ( ! ( key in DEFAULT_SETTINGS ) ) throw new Error( `unknown setting "${key}"` );
		const options = SETTING_OPTIONS[ key ];
		if ( options && ! options.includes( value ) ) throw new Error( `invalid value "${value}" for ${key}` );
		if ( this.values[ key ] === value ) return;
		this.values[ key ] = value;
		this.save.set( 'settings.' + key, value );
		this.bus?.emit( 'settings:change', key, value );

	}

	reset() {

		for ( const [ k, v ] of Object.entries( DEFAULT_SETTINGS ) ) if ( k !== 'language' ) this.set( k, v );

	}

}
