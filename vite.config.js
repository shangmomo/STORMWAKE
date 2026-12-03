import { defineConfig } from 'vite';

// Relative base: the build runs from any sub-path (GitHub Pages serves it under /STORMWAKE/).
export default defineConfig( {
	base: './',
	build: {
		target: 'esnext',
		// game assets live in public/assets; keep Vite's hashed bundles separate
		assetsDir: 'bundle',
		chunkSizeWarningLimit: 2000,
		rollupOptions: {
			output: {
				manualChunks( id ) {

					if ( id.includes( 'node_modules/three' ) ) return 'three';

				},
			},
		},
	},
	server: { host: 'localhost', port: 5173, strictPort: false },
} );
