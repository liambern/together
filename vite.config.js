import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' makes the built site work from any sub-path (e.g. GitHub Pages /together/)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2020' },
});
