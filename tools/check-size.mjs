#!/usr/bin/env node
// Size budget gate for the built game (see README "体积预算").
//
//   node tools/check-size.mjs dist
//
// Reports total size, the largest files, gzip size of the JS bundle and every
// model above the per-file limit. In GitHub Actions it also writes a job summary
// and annotations. Set SIZE_BUDGET_ENFORCE=0 to report without failing.

import { readdirSync, statSync, readFileSync, appendFileSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { gzipSync } from 'node:zlib';

const MB = 1024 * 1024;
const BUDGET = {
	totalBytes: 80 * MB, // every shipped file
	modelBytes: 6 * MB, // any single .glb / .gltf / .bin
	jsGzipBytes: 1.5 * MB, // all JS, gzip-compressed
};

const root = process.argv[ 2 ] || 'dist';
const enforce = process.env.SIZE_BUDGET_ENFORCE !== '0';
const inCI = !! process.env.GITHUB_ACTIONS;

function walk( dir, out = [] ) {

	for ( const name of readdirSync( dir ) ) {

		const p = join( dir, name );
		const s = statSync( p );
		if ( s.isDirectory() ) walk( p, out );
		else out.push( { path: relative( root, p ).replaceAll( '\\', '/' ), bytes: s.size, abs: p } );

	}

	return out;

}

const files = walk( root );
const total = files.reduce( ( a, f ) => a + f.bytes, 0 );
const js = files.filter( ( f ) => extname( f.path ) === '.js' );
const jsGzip = js.reduce( ( a, f ) => a + gzipSync( readFileSync( f.abs ), { level: 9 } ).length, 0 );
const models = files.filter( ( f ) => /\.(glb|gltf|bin)$/i.test( f.path ) );
const bigModels = models.filter( ( f ) => f.bytes > BUDGET.modelBytes );

const byDir = {};
for ( const f of files ) {

	const d = f.path.split( '/' ).slice( 0, 2 ).join( '/' );
	byDir[ d ] = ( byDir[ d ] || 0 ) + f.bytes;

}

const fmt = ( b ) => ( b / MB ).toFixed( 2 ) + ' MB';
const failures = [];
if ( total > BUDGET.totalBytes ) failures.push( `total ${fmt( total )} > ${fmt( BUDGET.totalBytes )}` );
if ( jsGzip > BUDGET.jsGzipBytes ) failures.push( `JS gzip ${fmt( jsGzip )} > ${fmt( BUDGET.jsGzipBytes )}` );
for ( const m of bigModels ) failures.push( `model ${m.path} ${fmt( m.bytes )} > ${fmt( BUDGET.modelBytes )}` );

const lines = [];
lines.push( '## STORMWAKE size report' );
lines.push( '' );
lines.push( `| metric | value | budget |` );
lines.push( `|---|---|---|` );
lines.push( `| files | ${files.length} | |` );
lines.push( `| total | ${fmt( total )} | ${fmt( BUDGET.totalBytes )} |` );
lines.push( `| JS (gzip) | ${fmt( jsGzip )} | ${fmt( BUDGET.jsGzipBytes )} |` );
lines.push( `| models over limit | ${bigModels.length} | 0 (> ${fmt( BUDGET.modelBytes )}) |` );
lines.push( '' );
lines.push( '### By folder' );
lines.push( '' );
for ( const [ d, b ] of Object.entries( byDir ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 20 ) ) lines.push( `- \`${d}\` ${fmt( b )}` );
lines.push( '' );
lines.push( '### Largest files' );
lines.push( '' );
for ( const f of [ ...files ].sort( ( a, b ) => b.bytes - a.bytes ).slice( 0, 15 ) ) lines.push( `- \`${f.path}\` ${fmt( f.bytes )}` );
lines.push( '' );
lines.push( failures.length ? `**Over budget** (${enforce ? 'enforced' : 'report only'}):\n\n- ${failures.join( '\n- ' )}` : '**All budgets met.**' );

const report = lines.join( '\n' );
console.log( report );

if ( inCI ) {

	if ( process.env.GITHUB_STEP_SUMMARY ) appendFileSync( process.env.GITHUB_STEP_SUMMARY, report + '\n' );
	console.log( `::notice title=size::total ${fmt( total )}, JS gzip ${fmt( jsGzip )}, ${files.length} files, ${bigModels.length} models over limit` );
	for ( const f of failures.slice( 0, 10 ) ) console.log( `::${enforce ? 'error' : 'warning'} title=size budget::${f}` );

}

if ( enforce && failures.length ) process.exit( 1 );
