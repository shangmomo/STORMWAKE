#!/usr/bin/env node
// STORMWAKE asset pipeline (runs in GitHub Actions, see .github/workflows/assets.yml).
//
//   node tools/assets/build-assets.mjs <legacy-public-dir> <output-dir>
//
// Reads the raw V86 assets (from the v86-legacy tag), drops unreferenced and
// duplicate files, then:
//   - GLB: dedup, prune (keeps named empties), resample, weld, optional simplify,
//          KTX2 textures (ETC1S colour / UASTC normals, via KTX-Software) with a
//          WebP fallback, Meshopt geometry compression
//   - images: resized, re-encoded
//   - audio: Opus (ffmpeg)
// Every model must end up <= 6 MB; oversize results are retried with smaller
// textures and stronger simplification. Writes <output-dir>/manifest.json.

import { readFileSync, writeFileSync, mkdirSync, statSync, readdirSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, extname, basename } from 'node:path';
import { execFileSync } from 'node:child_process';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, weld, simplify, meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const [ srcRoot, outRoot ] = process.argv.slice( 2 );
if ( ! srcRoot || ! outRoot ) throw new Error( 'usage: build-assets.mjs <legacy-public> <out>' );

const config = JSON.parse( readFileSync( new URL( './assets.config.json', import.meta.url ), 'utf8' ) );
const MB = 1024 * 1024;
const MODEL_LIMIT = config.modelLimitMB * MB;

let toktx = null;
try {

	execFileSync( 'ktx', [ '--version' ], { stdio: 'ignore' } );
	( { toktx } = await import( '@gltf-transform/cli' ) );

} catch {

	console.log( '::warning::KTX-Software not found, textures fall back to WebP' );

}

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
await MeshoptSimplifier.ready;

const io = new NodeIO()
	.registerExtensions( ALL_EXTENSIONS )
	.registerDependencies( { 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder } );

function walk( dir, out = [] ) {

	for ( const name of readdirSync( dir ) ) {

		const p = join( dir, name );
		if ( statSync( p ).isDirectory() ) walk( p, out );
		else out.push( relative( srcRoot, p ).replaceAll( '\\', '/' ) );

	}

	return out;

}

const re = ( s ) => new RegExp( s );
const excludes = config.exclude.map( re );
const rules = config.rules.map( ( r ) => ( { ...r, test: re( r.match ) } ) );
const renames = config.renames;

function outPath( src ) {

	if ( renames[ src ] ) return renames[ src ];
	let p = src.replace( /^models\//, '' )
		.replace( /\/v\d+\//g, '/' )
		.replace( /\/(rigged|external)\//g, '/' )
		.replace( /-skeleton(?=\.)/, '' )
		.replace( /^stormwake_v\d+\//, 'ship/' )
		.replace( /-v\d+(?=\.)/, '' )
		.replace( /_/g, '-' )
		.toLowerCase();
	if ( /\.(ogg|wav|mp3)$/.test( p ) ) p = p.replace( /\.(ogg|wav|mp3)$/, '.ogg' );
	return p;

}

async function buildModel( src, dst, rule ) {

	const big = statSync( src ).size > ( rule.simplifyAboveMB || 0 ) * MB;
	const base = big && rule.simplify ? rule.simplify : 1;
	const attempts = [
		{ tex: rule.texture, ratio: base },
		{ tex: Math.max( 256, rule.texture / 2 ), ratio: Math.min( base, 0.5 ) },
		{ tex: Math.max( 256, rule.texture / 4 ), ratio: Math.min( base, 0.25 ) },
		{ tex: 256, ratio: 0.12 },
	];
	let bytes = 0, used = null, formats = [];
	for ( const a of attempts ) {

		const doc = await io.read( src );
		const steps = [ dedup(), prune( { keepLeaves: true, keepAttributes: true } ), resample(), weld() ];
		if ( a.ratio < 1 ) steps.push( simplify( { simplifier: MeshoptSimplifier, ratio: a.ratio, error: rule.simplifyError ?? 0.002, lockBorder: false } ) );
		if ( toktx && rule.ktx2 !== false ) {

			const nTex = Math.min( a.tex, rule.normalTexture || 512 );
			const q = rule.ktxQuality ?? 128;
			steps.push( toktx( { encoder: sharp, mode: 'etc1s', quality: q, compression: 2, resize: [ a.tex, a.tex ], slots: /^(?!normalTexture).*$/ } ) );
			steps.push( toktx( { encoder: sharp, mode: 'uastc', level: 2, rdo: true, rdoLambda: 2.5, zstd: 18, resize: [ nTex, nTex ], slots: /^normalTexture$/ } ) );

		}

		// anything KTX2 did not convert (or every texture when KTX-Software is missing) -> WebP
		steps.push( textureCompress( { encoder: sharp, targetFormat: 'webp', resize: [ a.tex, a.tex ], quality: 80, formats: /^(png|jpe?g)$/i } ) );

		steps.push( meshopt( { encoder: MeshoptEncoder, level: 'medium' } ) );
		await doc.transform( ...steps );
		formats = [ ...new Set( doc.getRoot().listTextures().map( ( t ) => t.getMimeType().replace( 'image/', '' ) ) ) ];
		mkdirSync( dirname( dst ), { recursive: true } );
		await io.write( dst, doc );
		bytes = statSync( dst ).size;
		used = a;
		if ( bytes <= MODEL_LIMIT ) break;

	}

	return { bytes, texture: used.tex, simplify: used.ratio, formats };

}

async function buildImage( src, dst, rule ) {

	mkdirSync( dirname( dst ), { recursive: true } );
	const img = sharp( src, { unlimited: true } );
	const meta = await img.metadata();
	const size = rule.texture || 1024;
	let pipe = img.resize( { width: Math.min( meta.width, size ), height: Math.min( meta.height, size ), fit: 'inside' } );
	// keep 16-bit precision for height maps
	if ( meta.depth === 'ushort' ) pipe = pipe.toColourspace( meta.channels === 1 ? 'grey16' : 'rgb16' );
	const ext = extname( dst ).toLowerCase();
	if ( ext === '.png' ) pipe = pipe.png( { compressionLevel: 9, palette: rule.palette === true } );
	else if ( ext === '.webp' ) pipe = pipe.webp( { quality: 82 } );
	else pipe = pipe.jpeg( { quality: 80, mozjpeg: true } );
	await pipe.toFile( dst );
	return { bytes: statSync( dst ).size };

}

function buildAudio( src, dst, rule ) {

	mkdirSync( dirname( dst ), { recursive: true } );
	const channels = rule.stereo ? '2' : '1';
	execFileSync( 'ffmpeg', [ '-y', '-loglevel', 'error', '-i', src, '-c:a', 'libopus', '-b:a', rule.bitrate || '48k', '-ac', channels, '-vbr', 'on', dst ] );
	return { bytes: statSync( dst ).size };

}

const files = walk( srcRoot ).sort();
const manifest = { generated: new Date().toISOString(), source: 'v86-legacy', ktx2: !! toktx, assets: [] };
let inTotal = 0, outTotal = 0, skipped = 0, errors = 0;

for ( const src of files ) {

	if ( excludes.some( ( r ) => r.test( src ) ) ) {

		skipped ++;
		continue;

	}

	const rule = rules.find( ( r ) => r.test.test( src ) );
	if ( ! rule ) {

		console.log( `::warning::no rule for ${src}, skipped` );
		skipped ++;
		continue;

	}

	const abs = join( srcRoot, src );
	const bytesIn = statSync( abs ).size;
	let dst = join( outRoot, rule.out ? rule.out.replace( '$name', basename( src ) ) : outPath( src ) );
	if ( rule.ext ) dst = dst.replace( /\.[^.\/]+$/, rule.ext );
	let res;
	try {

		if ( rule.kind === 'model' ) res = await buildModel( abs, dst, rule );
		else if ( rule.kind === 'image' ) res = await buildImage( abs, dst, rule );
		else if ( rule.kind === 'audio' ) res = buildAudio( abs, dst, rule );
		else {

			mkdirSync( dirname( dst ), { recursive: true } );
			copyFileSync( abs, dst );
			res = { bytes: bytesIn };

		}

	} catch ( e ) {

		console.log( `::error::${src}: ${e.message}` );
		errors ++;
		continue;

	}

	inTotal += bytesIn;
	outTotal += res.bytes;
	const out = relative( outRoot, dst ).replaceAll( '\\', '/' );
	manifest.assets.push( { src, out, zone: rule.zone, kind: rule.kind, bytesIn, bytesOut: res.bytes, ...( res.texture ? { texture: res.texture, simplify: res.simplify, formats: res.formats } : {} ) } );
	const flag = rule.kind === 'model' && res.bytes > MODEL_LIMIT ? ' OVER LIMIT' : '';
	console.log( `${( bytesIn / MB ).toFixed( 2 ).padStart( 7 )} -> ${( res.bytes / MB ).toFixed( 2 ).padStart( 6 )} MB  ${src} -> ${out}${flag}` );

}

manifest.totals = { files: manifest.assets.length, skipped, inMB: +( inTotal / MB ).toFixed( 2 ), outMB: +( outTotal / MB ).toFixed( 2 ) };
const zones = {};
for ( const a of manifest.assets ) zones[ a.zone ] = +( ( ( zones[ a.zone ] || 0 ) + a.bytesOut / MB ).toFixed( 2 ) );
manifest.zonesMB = zones;
writeFileSync( join( outRoot, 'manifest.json' ), JSON.stringify( manifest, null, '\t' ) );

const summary = `## Asset pipeline\n\n${manifest.totals.files} files, ${manifest.totals.skipped} skipped, ${manifest.totals.inMB} MB -> **${manifest.totals.outMB} MB** (KTX2: ${manifest.ktx2})\n\n| zone | MB |\n|---|---|\n${Object.entries( zones ).map( ( [ z, m ] ) => `| ${z} | ${m} |` ).join( '\n' )}\n`;
console.log( summary );
console.log( `::notice title=assets::${manifest.totals.inMB} MB -> ${manifest.totals.outMB} MB, ${manifest.totals.files} files` );
if ( process.env.GITHUB_STEP_SUMMARY ) writeFileSync( process.env.GITHUB_STEP_SUMMARY, summary, { flag: 'a' } );
const TOTAL_LIMIT_MB = config.totalLimitMB ?? 80;
if ( manifest.totals.outMB > TOTAL_LIMIT_MB ) console.log( `::error title=assets::total ${manifest.totals.outMB} MB exceeds ${TOTAL_LIMIT_MB} MB` );
if ( errors || manifest.totals.outMB > TOTAL_LIMIT_MB || manifest.assets.some( ( a ) => a.kind === 'model' && a.bytesOut > MODEL_LIMIT ) ) process.exitCode = 1;
