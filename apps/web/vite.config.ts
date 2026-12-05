import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative Pfade: Der Build läuft unter jedem Unterpfad, z. B. GitHub Pages (https://<name>.github.io/<repo>/)
  base: './',
  plugins: [react()],
});
