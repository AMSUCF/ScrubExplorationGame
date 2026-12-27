import { defineConfig } from 'vite';

// Relative base so the build works from any GitHub Pages sub-path.
export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    target: 'es2020',
    // Keep the two engines cacheable across changes to stories, levels
    // and controls. The offline file still needs one self-contained module.
    rollupOptions: mode === 'standalone' ? {} : {
      output: { manualChunks: { phaser: ['phaser'], three: ['three'] } },
    },
    chunkSizeWarningLimit: 1600,
  },
}));
