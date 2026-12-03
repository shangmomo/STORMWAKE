// CPU water surface queries for buoyancy, swimming, splashes and AI.
//
// The ocean textures are Lagrangian (indexed by where a water particle rests),
// so the height at a world point needs the horizontal displacement inverted:
// a few fixed-point iterations x0 = x - D(x0) converge for non-folding waves.

import { Vector3 } from 'three/webgpu';

const _d = [ 0, 0, 0 ];

export class WaterQuery {

	constructor( ocean ) {

		this.ocean = ocean;
		this.level = 0; // still-water level (tides could drive this)

	}

	/** Displacement [dx, dy, dz] of the surface particle above world (x, z). */
	_solve( x, z, out = _d ) {

		const p = this.ocean.provider;
		let x0 = x, z0 = z;
		for ( let i = 0; i < 3; i ++ ) {

			p.sampleDisplacement( x0, z0, out );
			x0 = x - out[ 0 ];
			z0 = z - out[ 2 ];

		}

		return p.sampleDisplacement( x0, z0, out );

	}

	/** Water surface height at world (x, z). */
	heightAt( x, z ) {

		return this.level + this._solve( x, z )[ 1 ];

	}

	/** Height and surface normal (finite differences over `step` metres). */
	sample( x, z, out = { height: 0, normal: new Vector3() }, step = 1 ) {

		const h = this.heightAt( x, z );
		const hx = this.heightAt( x + step, z );
		const hz = this.heightAt( x, z + step );
		out.height = h;
		out.normal.set( h - hx, step, h - hz ).normalize();
		return out;

	}

	/** How deep a world point is below the surface (negative when above). */
	depthAt( x, y, z ) {

		return this.heightAt( x, z ) - y;

	}

	isUnderwater( p ) {

		return this.depthAt( p.x, p.y, p.z ) > 0;

	}

}
