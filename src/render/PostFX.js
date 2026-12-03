// Post-processing chain on three.js RenderPipeline (TSL nodes).
//
//   scene pass (MRT: colour + velocity) -> bloom -> TRAA   (medium and up)
//   scene pass -> tone map -> FXAA                         (low)
//
// Rebuilt whenever the quality preset changes. Extra passes (underwater tint,
// GTAO, lens flare, lightning flash) plug in through addStage() in later phases.

import { RenderPipeline } from 'three/webgpu';
import { pass, mrt, output, velocity, renderOutput, uniform } from 'three/tsl';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

export class PostFX {

	constructor( renderer ) {

		this.renderer = renderer;
		this.pipeline = new RenderPipeline( renderer );
		this.stages = []; // ( colorNode, ctx ) => colorNode, applied before anti-aliasing
		this.bloomStrength = uniform( 0.12 );
		this.scene = null;
		this.camera = null;
		this.quality = null;

	}

	/** Register a colour stage (HDR, linear) that runs before AA. */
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
		if ( temporal ) scenePass.setMRT( mrt( { output, velocity } ) );

		let color = scenePass.getTextureNode( 'output' );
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
