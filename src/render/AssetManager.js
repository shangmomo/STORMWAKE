// Asset loading with Meshopt + KTX2 support, caching, per-zone preloading and
// byte-accurate progress (sizes come from assets/manifest.json, produced by the
// cloud pipeline in tools/assets).
//
//   const gltf = await assets.gltf( 'ship/dutch-ship.glb' );
//   await assets.preloadZone( 'harbour', ( p ) => ui.setProgress( p ) );
//
// All paths are relative to <base>/assets/ so the build works under any
// sub-path (GitHub Pages serves it under /STORMWAKE/). The legacy game broke
// here: 14 files hard-coded '/models/...'.

import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const BASE = ( import.meta.env?.BASE_URL ?? './' );

export class AssetManager {

	constructor( renderer, bus ) {

		this.bus = bus;
		this.base = BASE + 'assets/';
		this.manifest = null;
		this.byPath = new Map(); // out path -> manifest entry
		this.cache = new Map(); // url -> Promise
		this.loadedBytes = 0;

		// r187 KTX2Loader bundles its Basis transcoder through import.meta.url
		this.ktx2 = new KTX2Loader();
		if ( renderer ) this.ktx2.detectSupport( renderer );
		this.gltfLoader = new GLTFLoader().setMeshoptDecoder( MeshoptDecoder ).setKTX2Loader( this.ktx2 );
		this.textureLoader = new THREE.TextureLoader();
		this.fileLoader = new THREE.FileLoader();

	}

	url( path ) {

		return /^(https?:|data:|blob:)/.test( path ) ? path : this.base + path.replace( /^\/+/, '' );

	}

	async loadManifest() {

		try {

			const res = await fetch( this.url( 'manifest.json' ), { cache: 'no-cache' } );
			if ( ! res.ok ) throw new Error( res.status );
			this.manifest = await res.json();
			for ( const a of this.manifest.assets ) this.byPath.set( a.out, a );

		} catch ( e ) {

			console.warn( '[assets] no manifest, progress will be approximate', e );
			this.manifest = { assets: [] };

		}

		return this.manifest;

	}

	has( path ) {

		return this.byPath.has( path );

	}

	bytes( path ) {

		return this.byPath.get( path )?.bytesOut ?? 0;

	}

	zone( name ) {

		return ( this.manifest?.assets || [] ).filter( ( a ) => a.zone === name );

	}

	_cached( key, make ) {

		if ( ! this.cache.has( key ) ) {

			const p = make().catch( ( e ) => {

				this.cache.delete( key );
				throw e;

			} );
			this.cache.set( key, p );

		}

		return this.cache.get( key );

	}

	_track( path, onProgress ) {

		let last = 0;
		return ( e ) => {

			const loaded = e.loaded || 0;
			this.loadedBytes += loaded - last;
			last = loaded;
			onProgress?.( e.total ? loaded / e.total : 0 );

		};

	}

	/** GLTF (Meshopt / KTX2). Returns the shared result; use instance() for copies. */
	gltf( path, onProgress ) {

		const url = this.url( path );
		return this._cached( url, () => new Promise( ( resolve, reject ) => {

			this.gltfLoader.load( url, ( g ) => {

				g.scene.traverse( ( o ) => {

					if ( o.isMesh ) {

						o.castShadow = true;
						o.receiveShadow = true;

					}

				} );
				this.bus?.emit( 'asset:loaded', path );
				resolve( g );

			}, this._track( path, onProgress ), ( e ) => reject( new Error( `failed to load ${path}: ${e?.message || e}` ) ) );

		} ) );

	}

	/** A fresh copy of a loaded GLTF scene (skeleton-safe) plus its animations. */
	async instance( path ) {

		const g = await this.gltf( path );
		return { scene: cloneSkinned( g.scene ), animations: g.animations };

	}

	texture( path, { srgb = true, repeat = false } = {} ) {

		const url = this.url( path );
		const loader = /\.ktx2$/i.test( path ) ? this.ktx2 : this.textureLoader;
		return this._cached( url, () => loader.loadAsync( url ).then( ( t ) => {

			if ( srgb ) t.colorSpace = THREE.SRGBColorSpace;
			if ( repeat ) t.wrapS = t.wrapT = THREE.RepeatWrapping;
			return t;

		} ) );

	}

	json( path ) {

		const url = this.url( path );
		return this._cached( url, async () => {

			const res = await fetch( url );
			if ( ! res.ok ) throw new Error( `failed to load ${path}: ${res.status}` );
			return res.json();

		} );

	}

	arrayBuffer( path ) {

		const url = this.url( path );
		return this._cached( url + '#ab', async () => {

			const res = await fetch( url );
			if ( ! res.ok ) throw new Error( `failed to load ${path}: ${res.status}` );
			const buf = await res.arrayBuffer();
			this.loadedBytes += buf.byteLength;
			return buf;

		} );

	}

	/** Decoded WebAudio buffer. */
	audio( ctx, path ) {

		const url = this.url( path );
		return this._cached( url + '#audio', async () => ctx.decodeAudioData( await this.arrayBuffer( path ) ) );

	}

	/**
	 * Load a list of assets, reporting progress weighted by manifest byte size.
	 * Failures are collected (a missing prop must not block the whole game).
	 */
	async preload( paths, onProgress ) {

		const total = paths.reduce( ( a, p ) => a + ( this.bytes( p ) || 50_000 ), 0 ) || 1;
		const done = new Map();
		const report = () => onProgress?.( Math.min( 1, [ ...done.values() ].reduce( ( a, b ) => a + b, 0 ) / total ) );
		const failed = [];
		await Promise.all( paths.map( async ( p ) => {

			const size = this.bytes( p ) || 50_000;
			const progress = ( f ) => {

				done.set( p, f * size );
				report();

			};

			try {

				if ( /\.(glb|gltf)$/i.test( p ) ) await this.gltf( p, progress );
				else if ( /\.(png|jpe?g|webp|ktx2)$/i.test( p ) ) await this.texture( p );
				else if ( /\.json$/i.test( p ) ) await this.json( p );
				else await this.arrayBuffer( p );

			} catch ( e ) {

				console.warn( e );
				failed.push( p );

			}

			done.set( p, size );
			report();

		} ) );
		return { failed };

	}

	/** Preload every model of a zone listed in the manifest. */
	preloadZone( zone, onProgress ) {

		const paths = this.zone( zone ).filter( ( a ) => a.kind === 'model' ).map( ( a ) => a.out );
		return this.preload( paths, onProgress );

	}

	dispose() {

		this.ktx2.dispose();
		this.cache.clear();

	}

}
