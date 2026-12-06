// GPU rain: thin camera-facing streaks in a box that wraps around the camera.
// All motion happens in the vertex shader (no per-frame CPU work), slanted by
// the wind and hidden when the camera is underwater or rain is zero.

import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraPosition, float, fract, mix, mrt, normalize, time, uniform, vec3, vec4, cross, positionWorld, smoothstep, length } from 'three/tsl';
import { atmosphere } from '../sky/Atmosphere.js';

const BOX = 54; // metres around the camera

export class Rain {

	constructor( game ) {

		this.game = game;
		const count = { low: 2500, medium: 5000, high: 8000, ultra: 12000 }[ game.render.qualityName ] || 6000;
		this.intensity = uniform( 0 );
		this.windVec = uniform( new THREE.Vector3() );
		this.camPos = uniform( new THREE.Vector3() );

		// each streak is a quad: corner.x ∈ {-1, 1} (width), corner.y ∈ {0, 1} (length)
		const seeds = new Float32Array( count * 4 * 3 );
		const corners = new Float32Array( count * 4 * 2 );
		const index = new Uint32Array( count * 6 );
		for ( let i = 0; i < count; i ++ ) {

			const s = [ Math.random(), Math.random(), Math.random() ];
			for ( let v = 0; v < 4; v ++ ) {

				seeds.set( s, ( i * 4 + v ) * 3 );
				corners.set( [ v & 1 ? 1 : - 1, v & 2 ? 1 : 0 ], ( i * 4 + v ) * 2 );

			}

			index.set( [ i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2 ], i * 6 );

		}

		const geo = new THREE.BufferGeometry();
		geo.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( count * 4 * 3 ), 3 ) );
		geo.setAttribute( 'seed', new THREE.BufferAttribute( seeds, 3 ) );
		geo.setAttribute( 'corner', new THREE.BufferAttribute( corners, 2 ) );
		geo.setIndex( new THREE.BufferAttribute( index, 1 ) );

		// NormalBlending + opacityNode avoids negative-channel darkening on any GPU
		const mat = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide } );
		const seed = attribute( 'seed', 'vec3' );
		const corner = attribute( 'corner', 'vec2' );
		const speed = float( 14 );
		mat.positionNode = Fn( () => {

			const fall = fract( seed.y.sub( time.mul( speed ).div( BOX ) ) );
			const local = vec3( fract( seed.x.sub( this.camPos.x.div( BOX ) ) ), fall, fract( seed.z.sub( this.camPos.z.div( BOX ) ) ) ).sub( 0.5 ).mul( BOX );
			const base = this.camPos.add( local );
			const dirFall = normalize( vec3( this.windVec.x.mul( 0.06 ), - 1, this.windVec.z.mul( 0.06 ) ) );
			const toCam = normalize( cameraPosition.sub( base ) );
			const side = normalize( cross( dirFall, toCam ) );
			const len = float( 0.75 ).add( seed.x.mul( 0.55 ) );
			return base.add( side.mul( corner.x ).mul( 0.009 ) ).sub( dirFall.mul( corner.y ).mul( len ) );

		} )();
		mat.colorNode = Fn( () => {

			const lit = mix( float( 0.35 ), float( 1 ), atmosphere.night.oneMinus() ).add( atmosphere.flash );
			return vec3( 0.74, 0.8, 0.88 ).mul( lit );

		} )();
		mat.opacityNode = Fn( () => {

			const d = length( positionWorld.sub( cameraPosition ) );
			// WGSL smoothstep requires low < high: use .oneMinus() for far fade
			const fade = smoothstep( 1.5, 5, d ).mul( smoothstep( BOX * 0.28, BOX * 0.48, d ).oneMinus() );
			return this.intensity.mul( fade ).mul( mix( 0.15, 0.85, corner.y ) );

		} )();
		// write a camera-facing normal and zero velocity to MRT so GTAO/TRAA never darken rain streaks
		mat.mrtNode = mrt( { normal: vec4( 0.5, 0.5, 1, 1 ), velocity: vec4( 0, 0, 0, 1 ) } );
		this.mesh = new THREE.Mesh( geo, mat );
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = 5;
		this.mesh.visible = false;
		game.scene.add( this.mesh );

	}

	update( dt, game, amount, wind ) {

		const visible = amount > 0.02 && ! game.cameraUnderwater;
		this.mesh.visible = visible;
		this.intensity.value = amount * 0.42;
		this.camPos.value.copy( game.camera.position );
		this.windVec.value.set( wind.vector.x * wind.speed, 0, wind.vector.y * wind.speed );

	}

}
