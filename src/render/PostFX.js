// Post-processing chain on three.js RenderPipeline (TSL nodes).
//
//   scene pass (MRT: colour, normal, velocity) -> GTAO (high+) -> stages -> bloom -> TRAA
//   scene pass -> stages -> tone map -> FXAA                                      (low)
//
// Rebuilt whenever the quality preset changes. Systems plug extra colour stages
// (underwater, lightning flash, …) in through addStage().

import { RenderPipeline } from 'three/webgpu';
import { pass, mrt, output, velocity, normalView, directionToColor, colorToDirection, sample, renderOutput, uniform, vec4 } from 'three/tsl';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';

export class PostFX {

	constructor( renderer ) {

		this.renderer = renderer;
		this.pipeline = new RenderPipeline( renderer );
		this.stages = []; // { name, fn( colorNode, ctx ) => colorNode }, applied before bloom/AA
		this.bloomStrength = uniform( 0.12 );
		this.aoIntensity = uniform( 0.85 );
		this.scene = null;
		this.camera = null;
		this.quality = null;

	}

	/** Register a colour stage (HDR, linear) that runs before bloom and AA. */
	addStage( name, fn ) {

		this.stages = this.stages.filter( ( s ) => s.name !== name );
		this.stages.push( { name, fn } );
		this.rebuild();

	}

	removeStage( name ) {

		this.stages = this.stages.filter( ( s ) => s.name !== name );
		this.rebuild();

	}

	setup( scene, camera, quality ) {

		this.scene = scene;
		this.camera = camera;
		this.quality = quality;
		this.rebuild();

	}

	rebuild() {

		const { scene, camera, quality: q } = this;
		if ( ! scene || ! camera || ! q ) return;

		const scenePass = pass( scene, camera );
		const temporal = q.aa === 'traa';
		const outputs = { output };
		if ( q.ao ) outputs.normal = directionToColor( normalView );
		if ( temporal ) outputs.velocity = velocity;
		if ( Object.keys( outputs ).length > 1 ) scenePass.setMRT( mrt( outputs ) );

		let color = scenePass.getTextureNode( 'output' );

		if ( q.ao ) {

			const normalTex = scenePass.getTextureNode( 'normal' );
			const sceneNormal = sample( ( uv ) => colorToDirection( normalTex.sample( uv ) ) );
			const aoPass = ao( scenePass.getTextureNode( 'depth' ), sceneNormal, camera );
			aoPass.resolutionScale = 0.5;
			const occlusion = aoPass.getTextureNode().r.oneMinus().mul( this.aoIntensity ).oneMinus();
			color = vec4( color.rgb.mul( occlusion ), color.a );

		}

		const ctx = { scenePass, camera, scene, quality: q };
		for ( const s of this.stages ) color = s.fn( color, ctx ) ?? color;
		// threshold is in linear HDR units: only the sun disc, glints and lights bloom
		if ( q.bloom ) color = color.add( bloom( color, 1, 0.3, 6 ).mul( this.bloomStrength ) );

		if ( temporal ) {

			this.pipeline.outputColorTransform = true;
			color = traa( color, scenePass.getTextureNode( 'depth' ), scenePass.getTextureNode( 'velocity' ), camera );

		} else if ( q.aa === 'fxaa' ) {

			this.pipeline.outputColorTransform = false;
			color = fxaa( renderOutput( color ) );

		} else {

			this.pipeline.outputColorTransform = true;

		}

		this.scenePass = scenePass;
		this.pipeline.outputNode = color;
		this.pipeline.needsUpdate = true;

	}

	render() {

		this.pipeline.render();

	}

	dispose() {

		this.pipeline.dispose();

	}

}
