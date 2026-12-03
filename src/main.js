import './ui/styles/base.css';
import { Game } from './core/Game.js';

const container = document.getElementById( 'app' );
const game = new Game( container );

game.boot().catch( ( e ) => {

	const noGpu = /WebGPU|WebGL|context|adapter/i.test( e?.message || '' );
	game.ui.fatal( e, noGpu ? 'errors.noGpu' : 'errors.generic' );

} );
