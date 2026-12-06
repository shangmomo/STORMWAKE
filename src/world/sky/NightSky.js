// Night sky: procedural twinkling stars on a camera-following dome, and a moon
// billboard aligned with atmosphere.moonDir. Both fade with night & overcast.

import * as THREE from 'three/webgpu';
import { Fn, cameraPosition, float, floor, fract, hash, length, mix, normalize, positionWorld, sin, smoothstep, time, vec3, uv, uniform, max } from 'three/tsl';
import { atmosphere } from './Atmosphere.js';

export class NightSky {

	init( game ) {

		this.game = game;
		this.visibility = uniform( 0 );

		// stars: hash a 3D cell grid along the view direction (WGSL smoothstep requires low < high)
		const starMat = new THREE.MeshBasicNodeMaterial( { side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, fog: false } );
		starMat.colorNode = Fn( () => {

			const dir = normalize( positionWorld.sub( cameraPosition ) );
			const p = dir.mul( 210 );
			const cell = floor( p );
			const f = fract( p ).sub( 0.5 );
			const seed = cell.x.mul( 157.31 ).add( cell.y.mul( 113.17 ) ).add( cell.z.mul( 271.93 ) );
			const h = hash( seed );
			const size = hash( seed.add( 7.1 ) ).mul( 0.24 ).add( 0.09 );
			const core = smoothstep( 0, size, length( f ) ).oneMinus();
			const star = core.mul( smoothstep( 0.972, 0.996, h ) );
			const twinkle = sin( time.mul( hash( seed.add( 3.3 ) ).mul( 3 ).add( 1 ) ).add( h.mul( 40 ) ) ).mul( 0.3 ).add( 0.8 );
			const tint = mix( vec3( 0.75, 0.85, 1 ), vec3( 1, 0.88, 0.72 ), hash( seed.add( 1.7 ) ) );
			const horizon = smoothstep( 0.0, 0.16, dir.y );
			return tint.mul( star ).mul( twinkle ).mul( horizon ).mul( this.visibility ).mul( 7 );

		} )();
		this.stars = new THREE.Mesh( new THREE.SphereGeometry( 20000, 32, 16 ), starMat );
		this.stars.frustumCulled = false;
		this.stars.renderOrder = - 1;
		game.scene.add( this.stars );

		// moon: lit disc with maria mottling and soft halo
		const moonMat = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false } );
		moonMat.colorNode = Fn( () => {

			const d = length( uv().sub( 0.5 ) ).mul( 2 );
			const disc = smoothstep( 0.36, 0.42, d ).oneMinus();
			const maria = sin( uv().x.mul( 23 ) ).mul( sin( uv().y.mul( 17 ) ) ).mul( 0.1 ).add( 0.9 );
			const halo = max( float( 1 ).sub( d ), 0 ).pow( 3 ).mul( 0.35 );
			return vec3( 0.88, 0.93, 1 ).mul( disc.mul( maria ).mul( 5 ).add( halo ) ).mul( this.visibility );

		} )();
		this.moon = new THREE.Mesh( new THREE.PlaneGeometry( 1200, 1200 ), moonMat );
		this.moon.frustumCulled = false;
		this.moon.renderOrder = - 1;
		game.scene.add( this.moon );

	}

	update( dt, game ) {

		const cam = game.camera.position;
		this.visibility.value = atmosphere.night.value * ( 1 - atmosphere.overcast.value * 0.92 );
		this.stars.position.copy( cam );
		this.moon.position.copy( atmosphere.moonDir.value ).multiplyScalar( 18000 ).add( cam );
		this.moon.lookAt( cam );
		this.moon.visible = this.stars.visible = this.visibility.value > 0.01;

	}

}
