import { defineConfig, devices } from '@playwright/test';

/**
 * Screenshots für die Dokumentation (docs/screenshots), nicht Teil von `npm run e2e`.
 * Start: `npm run screenshots` (im Projektwurzelverzeichnis). Englische Oberfläche wie README und docs.
 */
const PORT = 5181;

export default defineConfig({
  testDir: './screenshots',
  testMatch: /\.shots\.ts$/,
  outputDir: './e2e-results/screenshots',
  fullyParallel: false,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, locale: 'en-US' },
  projects: [
    {
      name: 'desktop',
      testIgnore: /mobile\.shots\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, locale: 'en-US' },
    },
    {
      name: 'mobile',
      testMatch: /mobile\.shots\.ts/,
      use: { ...devices['Pixel 7'], locale: 'en-US' },
    },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
