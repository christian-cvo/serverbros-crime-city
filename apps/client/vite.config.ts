import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@serverbros/shared': path.resolve(__dirname, '../../packages/shared/src'),
      '@serverbros/protocol': path.resolve(__dirname, '../../packages/protocol/src'),
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/three.core.js')) return 'three-core';
          if (id.endsWith('/three.module.js')) return 'three-renderer';
          if (id.includes('/node_modules/colyseus.js/')) return 'colyseus';
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/colyseus': {
        target: 'ws://localhost:3000',
        ws: true,
      },
    },
  },
});