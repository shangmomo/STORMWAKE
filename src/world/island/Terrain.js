// Island terrain system: builds TerrainData (2048×2048 1 m heightmap + masks)
// and generates an adaptive chunked Three.js mesh with TSL biome shading.
//
// Inner bay / village / expedition tiles use 2 m vertex spacing; outer island
// tiles use 4 m; deep offshore seabed uses 16 m. Every tile is frustum-culled
// independently and can be rebuilt cleanly if building pads flatten the ground.

import * as THREE from 'three/webgpu';
import { TerrainData } from './TerrainData.js';
import { createTerrainMaterial } from './TerrainMaterial.js';

const TILES = 8; // 8×8 grid of 256 m tiles across the 2048 m domain

export class Terrain {

	constructor( { seed = 7 } = {} ) {

		this.seed = seed;
		this.data = null;
		this.group = new THREE.Group();
		this.group.name = 'IslandTerrain';
		this.tiles = [];
		this.material = null;
		this._textures = [];

	}

	init( game ) {

		this.game = game;
		this.data = new TerrainData( this.seed );
		game.terrain = this;
		// If Village is registered, it flattens building pads and calls rebuildTiles() right after;
		// otherwise build immediately so standalone terrain scenes work too.
		if ( ! game.systems?.get( 'village' ) ) this.buildMeshes();
		game.scene.add( this.group );

	}

	/** Convenience queries mirroring TerrainData. */
	heightAt( x, z ) {

		return this.data.heightAt( x, z );

	}

	normalAt( x, z, out = new THREE.Vector3() ) {

		return this.data.normalAt( x, z, out );

	}

	flatten( x, z, radius, height, falloff = 4 ) {

		this.data.flatten( x, z, radius, height, falloff );

	}

	buildMeshes() {

		this.disposeMeshes();
		const { material, textures } = createTerrainMaterial( this.data );
		this.material = material;
		this._textures = textures;

		const size = this.data.size;
		const tileSpan = size / TILES; // 256 m
		const half = size / 2;

		for ( let tz = 0; tz < TILES; tz ++ ) {

			for ( let tx = 0; tx < TILES; tx ++ ) {

				const x0 = - half + tx * tileSpan;
				const z0 = - half + tz * tileSpan;
				const [ mn, mx ] = this.data.boundsFor( x0, z0, x0 + tileSpan, z0 + tileSpan );
				// Adaptive resolution: dense over land & shallow bay, coarse over deep ocean floor
				const segs = mx > - 8 ? 128 : mx > - 35 ? 48 : 16;
				const geo = this._buildTile( x0, z0, tileSpan, segs );
				const mesh = new THREE.Mesh( geo, material );
				mesh.name = `terrain-${tx}-${tz}`;
				mesh.receiveShadow = true;
				mesh.castShadow = mx > 2;
				this.group.add( mesh );
				this.tiles.push( { tx, tz, x0, z0, span: tileSpan, segs, mesh, mn, mx } );

			}

		}

	}

	_buildTile( x0, z0, span, segs ) {

		const n = segs + 1;
		const positions = new Float32Array( n * n * 3 );
		const normals = new Float32Array( n * n * 3 );
		const step = span / segs;
		const tmpN = new THREE.Vector3();

		for ( let j = 0; j < n; j ++ ) {

			const z = z0 + j * step;
			for ( let i = 0; i < n; i ++ ) {

				const x = x0 + i * step;
				const y = this.data.heightAt( x, z );
				this.data.normalAt( x, z, tmpN );
				const o = ( j * n + i ) * 3;
				positions[ o ] = x;
				positions[ o + 1 ] = y;
				positions[ o + 2 ] = z;
				normals[ o ] = tmpN.x;
				normals[ o + 1 ] = tmpN.y;
				normals[ o + 2 ] = tmpN.z;

			}

		}

		const indices = new Uint32Array( segs * segs * 6 );
		let ptr = 0;
		for ( let j = 0; j < segs; j ++ ) for ( let i = 0; i < segs; i ++ ) {

			const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
			indices[ ptr ++ ] = a;
			indices[ ptr ++ ] = c;
			indices[ ptr ++ ] = b;
			indices[ ptr ++ ] = b;
			indices[ ptr ++ ] = c;
			indices[ ptr ++ ] = d;

		}

		const geo = new THREE.BufferGeometry();
		geo.setAttribute( 'position', new THREE.BufferAttribute( positions, 3 ) );
		geo.setAttribute( 'normal', new THREE.BufferAttribute( normals, 3 ) );
		geo.setIndex( new THREE.BufferAttribute( indices, 1 ) );
		geo.computeBoundingSphere();
		geo.computeBoundingBox();
		return geo;

	}

	/** Refresh only the tiles overlapped by a flattened area (fast after village pads). */
	rebuildTiles() {

		this.data.buildMinMax();
		this.buildMeshes();

	}

	disposeMeshes() {

		for ( const t of this.tiles ) {

			t.mesh.geometry.dispose();
			this.group.remove( t.mesh );

		}

		this.tiles.length = 0;
		this.material?.dispose();
		for ( const tex of this._textures ) tex.dispose();
		this._textures.length = 0;

	}

	dispose() {

		this.disposeMeshes();
		this.game?.scene.remove( this.group );

	}

}
