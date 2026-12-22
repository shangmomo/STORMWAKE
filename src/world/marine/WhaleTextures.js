import { Texture } from '../../engine/gpu/Texture.js';
import { generateMipmaps } from '../../engine/gpu/Mipmaps.js';

// Minimal PNG decoder (8-bit RGBA, non-interlaced, all five filters) built on DecompressionStream,
// so the whale's baked maps load identically in the browser and in headless tests, and upload
// as plain data textures (no image element / ImageBitmap orientation or colour-space surprises).
export async function decodePNG( buffer ) {

	const u8 = new Uint8Array( buffer );
	const dv = new DataView( buffer );
	let p = 8;
	let width = 0, height = 0;
	const idat = [];
	while ( p < u8.length ) {

		const len = dv.getUint32( p );
		const type = String.fromCharCode( u8[ p + 4 ], u8[ p + 5 ], u8[ p + 6 ], u8[ p + 7 ] );
		if ( type === 'IHDR' ) {

			width = dv.getUint32( p + 8 );
			height = dv.getUint32( p + 12 );
			if ( u8[ p + 16 ] !== 8 || u8[ p + 17 ] !== 6 || u8[ p + 20 ] !== 0 ) throw new Error( 'decodePNG: expects 8-bit RGBA, non-interlaced' );

		} else if ( type === 'IDAT' ) idat.push( u8.subarray( p + 8, p + 8 + len ) );
		else if ( type === 'IEND' ) break;
		p += 12 + len;

	}

	const stream = new Blob( idat ).stream().pipeThrough( new DecompressionStream( 'deflate' ) );
	const raw = new Uint8Array( await new Response( stream ).arrayBuffer() );
	const stride = width * 4;
	const out = new Uint8Array( stride * height );
	for ( let y = 0; y < height; y ++ ) {

		const f = raw[ y * ( stride + 1 ) ];
		const src = y * ( stride + 1 ) + 1, dst = y * stride, prev = dst - stride;
		if ( f === 0 ) out.set( raw.subarray( src, src + stride ), dst );
		else if ( f === 2 ) {

			if ( y === 0 ) out.set( raw.subarray( src, src + stride ), dst );
			else for ( let x = 0; x < stride; x ++ ) out[ dst + x ] = ( raw[ src + x ] + out[ prev + x ] ) & 255;

		} else {

			for ( let x = 0; x < stride; x ++ ) {

				const a = x >= 4 ? out[ dst + x - 4 ] : 0, b = y > 0 ? out[ prev + x ] : 0, c = x >= 4 && y > 0 ? out[ prev + x - 4 ] : 0;
				let v = raw[ src + x ];
				if ( f === 1 ) v += a;
				else if ( f === 3 ) v += ( a + b ) >> 1;
				else if ( f === 4 ) {

					const pp = a + b - c, pa = Math.abs( pp - a ), pb = Math.abs( pp - b ), pc = Math.abs( pp - c );
					v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;

				}

				out[ dst + x ] = v & 255;

			}

		}

	}

	return { width, height, data: out };

}

async function decodePNGFast( buffer ) {

	// Prefer native browser image decoder (10-30x faster, off-main-thread decode).
	if ( typeof createImageBitmap === 'function' && typeof Blob === 'function' && ( typeof OffscreenCanvas === 'function' || typeof document !== 'undefined' ) ) {

		try {

			const bmp = await createImageBitmap( new Blob( [ buffer ], { type: 'image/png' } ), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' } );
			const w = bmp.width, h = bmp.height;
			const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas( w, h ) : Object.assign( document.createElement( 'canvas' ), { width: w, height: h } );
			const ctx = canvas.getContext( '2d', { willReadFrequently: true } );
			ctx.drawImage( bmp, 0, 0 );
			bmp.close?.();
			const { data } = ctx.getImageData( 0, 0, w, h );
			return { width: w, height: h, data: new Uint8Array( data.buffer, data.byteOffset, data.byteLength ) };

		} catch { /* fall back to pure-JS decoder below */ }

	}
	return decodePNG( buffer );

}

export async function loadTexture( url, srgb ) {

	const ctrl = new AbortController(), timer = setTimeout( () => ctrl.abort(), 25000 );
	let buf;
	try {

		const r = await fetch( url, { signal: ctrl.signal } );
		if ( ! r.ok ) throw new Error( `whale texture: ${ url } HTTP ${ r.status }` );
		buf = await r.arrayBuffer();

	} finally { clearTimeout( timer ); }
	const img = await decodePNGFast( buf );
	// sampled with the shared anisotropic clamp sampler (was ClampToEdge, trilinear, anisotropy 8)
	const tex = new Texture( {
		label: url.split( '/' ).pop(),
		width: img.width, height: img.height,
		format: srgb ? 'rgba8unorm-srgb' : 'rgba8unorm',
		mips: true,
		usage: [ 'sample', 'copyDst' ],
		sampler: 'anisoClamp',
		data: img.data,
	} );
	tex.getGPU();
	generateMipmaps( tex );
	return tex;

}
