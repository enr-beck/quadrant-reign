import { defineConfig } from 'vitest/config';
import { gameplayDocsPlugin } from './build/gameplayDocs.ts';

export default defineConfig({
  plugins: [gameplayDocsPlugin()],
  // Wie in vite.config.ts eingebaute Build-Kennung, für Tests fest
  define: {
    __APP_VERSION__: JSON.stringify('0.0.0-test'),
    __APP_BUILD__: JSON.stringify('test-build'),
  },
  test: {
    include: ['test/**/*.test.ts', 'test/**/*.test.tsx'],
  },
});
