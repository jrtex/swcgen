/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  // The bundle is mostly SW5e rules data (~280 kB gzipped); fine for a static app.
  build: { chunkSizeWarningLimit: 1500 },
  test: { environment: 'node' },
});
