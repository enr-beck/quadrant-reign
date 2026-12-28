import { defineConfig } from 'vitest/config';
import { gameplayDocsPlugin } from './build/gameplayDocs.ts';
import { licensesPlugin } from './build/licenses.ts';

export default defineConfig({
  plugins: [gameplayDocsPlugin(), licensesPlugin()],
  // Wie in vite.config.ts eingebaute Build-Kennung, für Tests fest
  define: {
    __APP_VERSION__: JSON.stringify('0.0.0-test'),
    __APP_BUILD__: JSON.stringify('test-build'),
  },
  test: {
    include: ['test/**/*.test.ts', 'test/**/*.test.tsx'],
    // Im Spiel lädt main.tsx die Texte nach; Tests haben beide Sprachen von Anfang an
    setupFiles: ['test/setup.ts'],
  },
});
