import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const PORT = 5180;
/** Spielserver nur für die Browser-Tests: kurzer Tick, eigene temporäre Spielstanddatei */
export const GAME_SERVER_PORT = 8788;
export const GAME_SERVER_TICK_SECONDS = 2;
/** Zweiter Spielserver für die Admin-Tests: jedes beitretende Imperium ist dort Admin */
export const ADMIN_SERVER_PORT = 8789;
/** Tick des Admin-Testservers; ruhig genug für Editor-Tests. Auf Ankünfte warten Tests nicht, sie lösen Ticks aus (/test/tick). */
const ADMIN_SERVER_TICK_SECONDS = 10;
/** So viele Imperien passen auf den Admin-Testserver; alle Konten haben dort Admin-Rechte (TEST_ALL_ADMINS) */
const ADMIN_SERVER_PLAYERS = 32;
const CI = !!process.env.CI;
const DATA_DIR = join(tmpdir(), 'quadrant-reign-e2e');
const DATA_FILE = join(DATA_DIR, `game-${Date.now()}.json`);
const ADMIN_DATA_FILE = join(DATA_DIR, `admin-${Date.now()}.json`);
/** Konten der Testserver: eigene temporäre Datenbanken, nie die echte data/accounts.db */
const ACCOUNTS_FILE = join(DATA_DIR, `accounts-${Date.now()}.db`);
const ADMIN_ACCOUNTS_FILE = join(DATA_DIR, `admin-accounts-${Date.now()}.db`);
/** Feedback der Testserver: ebenfalls temporär, nie die echte data/feedback.db */
const FEEDBACK_FILE = join(DATA_DIR, `feedback-${Date.now()}.db`);
const ADMIN_FEEDBACK_FILE = join(DATA_DIR, `admin-feedback-${Date.now()}.db`);
/** Protokoll der Angriffe und Spionage, ebenfalls nie in data/hostility.db */
const HOSTILITY_FILE = join(DATA_DIR, `hostility-${Date.now()}.db`);
const ADMIN_HOSTILITY_FILE = join(DATA_DIR, `admin-hostility-${Date.now()}.db`);
const CHAT_FILE = join(DATA_DIR, `chat-${Date.now()}.db`);
const ADMIN_CHAT_FILE = join(DATA_DIR, `admin-chat-${Date.now()}.db`);
/** Season-Archiv des Admin-Testservers (Phase 70): je Lauf neu, Messpunkte bei jedem Tick */
const ADMIN_SEASONS_FILE = join(DATA_DIR, `admin-seasons-${Date.now()}`, 'seasons.db');
/** Server-Einstellungen aus dem Admin-Bereich (Phase 100): je Server und Lauf eine eigene Datei, sonst teilen sich beide Server settings.json im Ordner */
const SETTINGS_FILE = join(DATA_DIR, `settings-${Date.now()}.json`);
const ADMIN_SETTINGS_FILE = join(DATA_DIR, `admin-settings-${Date.now()}.json`);
/** Alle Browser-Tests registrieren sich von derselben Adresse */
// Alle Browser bzw. Seiten verbinden sich von 127.0.0.1; parallele Tests mit mehreren Spielern brauchen mehr als 10 Verbindungen
const RELAXED_ACCOUNT_LIMITS = {
  ACCOUNTS_PER_IP_PER_HOUR: '1000',
  LOGIN_ATTEMPTS_PER_IP_PER_HOUR: '1000',
  FEEDBACK_PER_IP_PER_HOUR: '1000',
  MAX_CONNECTIONS_PER_IP: '50',
};
/** Testserver legen keine Sicherungen an (ihre Daten liegen ohnehin im temporären Ordner) */
const NO_BACKUPS = { BACKUP_INTERVAL_MINUTES: '0' };

export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e-results',
  fullyParallel: false,
  // CI (.github/workflows/e2e.yml): ein vergessenes test.only bricht ab; ein einmaliger Fehlschlag
  // wird wiederholt und als „flaky“ gemeldet; HTML-Bericht zum Herunterladen
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['list'], ['github'], ['html', { open: 'never', outputFolder: 'playwright-report' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1400, height: 900 },
    // Bestehende Tests prüfen deutsche Texte; Sprachwechsel testet settings.spec.ts
    locale: 'de-DE',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // Smartphone-Tests liegen in e2e/mobile/ (Phase 101) und laufen nur in den Projekten mobile und iphone
      testIgnore: /e2e[\\/]mobile[\\/]/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1400, height: 900 }, locale: 'de-DE' },
    },
    {
      // Smartphone: Chromium mit Pixel-7-Profil (Touch, mobiler User-Agent, 412 px breit)
      name: 'mobile',
      testMatch: /e2e[\\/]mobile[\\/].*\.spec\.ts$/,
      // Nur die eigenen Breiten (e2e/mobile/helpers.ts, WIDTHS): ausgefiltert statt übersprungen, damit `--shard` gleichmäßig teilt
      grepInvert: /Smartphone (390|375) px/,
      use: { ...devices['Pixel 7'], locale: 'de-DE' },
    },
    {
      // iPhone: WebKit (Engine von Safari) mit iPhone-13-Profil. Kein echtes iOS-Safari –
      // iOS-Eigenheiten wie das Zoomen in kleine Eingabefelder prüfen die Tests in e2e/mobile/ eigens.
      name: 'iphone',
      testMatch: /e2e[\\/]mobile[\\/].*\.spec\.ts$/,
      grepInvert: /Smartphone (412|360) px/,
      use: { ...devices['iPhone 13'], locale: 'de-DE' },
    },
  ],
  webServer: [
    {
      command: `npx vite --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      env: { VITE_GAME_SERVER_URL: `ws://localhost:${GAME_SERVER_PORT}`, VITE_SERVER_SELECTION: 'true' },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'npx tsx src/main.ts',
      cwd: '../server',
      port: GAME_SERVER_PORT,
      env: {
        PORT: String(GAME_SERVER_PORT),
        TICK_SECONDS: String(GAME_SERVER_TICK_SECONDS),
        DATA_FILE,
        AI_OPPONENTS: '3',
        MAX_PLAYERS: '32',
        SEED: '5',
        // Phase 88: geplantes Ende für die Season-Übersicht auf der Startseite (nur Anzeige)
        SEASON_END_AT: '2030-01-01T12:00:00+01:00',
        // Alle Browser-Tests treten von derselben Adresse bei
        NEW_EMPIRES_PER_IP_PER_HOUR: '100',
        ACCOUNTS_FILE,
        FEEDBACK_FILE,
        HOSTILITY_FILE,
        CHAT_FILE,
        SETTINGS_FILE,
        ...RELAXED_ACCOUNT_LIMITS,
        ...NO_BACKUPS,
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'npx tsx src/main.ts',
      cwd: '../server',
      port: ADMIN_SERVER_PORT,
      env: {
        PORT: String(ADMIN_SERVER_PORT),
        TICK_SECONDS: String(ADMIN_SERVER_TICK_SECONDS),
        // Tests lösen Ticks sofort aus (POST /test/tick), statt auf Ankünfte zu warten
        TEST_TICK_ENDPOINT: '1',
        DATA_FILE: ADMIN_DATA_FILE,
        AI_OPPONENTS: '3',
        MAX_PLAYERS: String(ADMIN_SERVER_PLAYERS),
        SEED: '6',
        NEW_EMPIRES_PER_IP_PER_HOUR: '100',
        TEST_ALL_ADMINS: '1',
        ACCOUNTS_FILE: ADMIN_ACCOUNTS_FILE,
        FEEDBACK_FILE: ADMIN_FEEDBACK_FILE,
        HOSTILITY_FILE: ADMIN_HOSTILITY_FILE,
        CHAT_FILE: ADMIN_CHAT_FILE,
        SEASONS_FILE: ADMIN_SEASONS_FILE,
        SEASON_SAMPLE_TICKS: '1',
        SETTINGS_FILE: ADMIN_SETTINGS_FILE,
        ...RELAXED_ACCOUNT_LIMITS,
        ...NO_BACKUPS,
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
