import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/**
 * Screenshots für die Dokumentation (docs/screenshots), nicht Teil von `npm run e2e`.
 * Start: `npm run screenshots` (im Projektwurzelverzeichnis). Englische Oberfläche wie README und docs.
 */
const PORT = 5181;
/** Spielserver für die Online-Screenshots (eigener Port, getrennt von den Browser-Tests 8788/8789) */
export const SHOTS_SERVER_PORT = 8792;
/** Daten des Screenshot-Servers: je Lauf neu im temporären Ordner, nie in data/ */
const DATA_DIR = join(tmpdir(), 'quadrant-reign-screenshots', String(Date.now()));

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
  webServer: [
    {
      command: `npx vite --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      env: { VITE_GAME_SERVER_URL: `ws://localhost:${SHOTS_SERVER_PORT}`, VITE_SEASONAL_EFFECTS: 'off' },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'npx tsx src/main.ts',
      cwd: '../server',
      port: SHOTS_SERVER_PORT,
      env: {
        PORT: String(SHOTS_SERVER_PORT),
        // Lange Ticks: Während der Aufnahmen ändert sich nichts
        TICK_SECONDS: '3600',
        AI_OPPONENTS: '6',
        SEED: '2026',
        DATA_FILE: join(DATA_DIR, 'game.json'),
        ACCOUNTS_FILE: join(DATA_DIR, 'accounts.db'),
        FEEDBACK_FILE: join(DATA_DIR, 'feedback.db'),
        HOSTILITY_FILE: join(DATA_DIR, 'hostility.db'),
        CHAT_FILE: join(DATA_DIR, 'chat.db'),
        SEASONS_FILE: join(DATA_DIR, 'seasons.db'),
        SETTINGS_FILE: join(DATA_DIR, 'settings.json'),
        // Alle Spieler der Aufnahmen kommen von 127.0.0.1
        NEW_EMPIRES_PER_IP_PER_HOUR: '100',
        ACCOUNTS_PER_IP_PER_HOUR: '100',
        LOGIN_ATTEMPTS_PER_IP_PER_HOUR: '100',
        MAX_CONNECTIONS_PER_IP: '50',
        BACKUP_INTERVAL_MINUTES: '0',
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
