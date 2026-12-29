import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Configured for GitHub Pages deployment at https://1alaa.github.io/project2/
export default defineConfig({
  plugins: [react()],
  base: '/project2/',
  server: {
    port: 5173,
    open: false,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
