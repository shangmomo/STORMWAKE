// Lightweight placeholder for market/drying-rack fish props until P7 restores
// the full instanced fish prop geometry.
import { Group } from 'three/webgpu';

export class FishProps {

	add() {}
	build() {

		return new Group();

	}

	static tailAnchor() {

		return [ 0, 0, 0 ];

	}

	static gillAnchor() {

		return [ 0, 0, 0 ];

	}

	static restHeight( _species, len ) {

		return ( len || 0.4 ) * 0.08;

	}

}
