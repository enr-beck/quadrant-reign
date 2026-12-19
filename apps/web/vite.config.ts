import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { contentSecurityPolicyPlugin } from './build/contentSecurityPolicy.ts';
import { gameplayDocsPlugin } from './build/gameplayDocs.ts';
import { manifestPlugin } from './build/manifest.ts';
import { serviceWorkerPlugin } from './build/serviceWorker.ts';

/**
 * Kennung dieses Builds. Der Client kennt sie eingebaut (__APP_VERSION__, __APP_BUILD__) und vergleicht sie
 * mit `version.json` auf dem Server, um neue Versionen zu bemerken. Im CI ist `build` der Commit, lokal ein
 * Zeitstempel beim Start von Vite.
 */
const rootPackage = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string };
const BUILD_INFO = {
  version: rootPackage.version,
  build: process.env.GITHUB_SHA?.slice(0, 12) ?? `local-${Date.now().toString(36)}`,
};

/** Legt `version.json` in den Build und liefert sie auch im Dev-Server aus. */
function versionFile(): Plugin {
  const body = JSON.stringify(BUILD_INFO);
  return {
    name: 'quadrant-reign-version-file',
    configureServer(server) {
      server.middlewares.use('/version.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(body);
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: body });
    },
  };
}

export default defineConfig({
  // Relative Pfade: Der Build läuft unter jedem Unterpfad, z. B. GitHub Pages (https://<name>.github.io/<repo>/)
  base: './',
  plugins: [
    react(),
    versionFile(),
    gameplayDocsPlugin(),
    manifestPlugin(),
    serviceWorkerPlugin(`${BUILD_INFO.version}-${BUILD_INFO.build}`),
    // Content-Security-Policy als Meta-Tag (Phase 107). Die Serveradresse kommt wie im CI (pages.yml) und in
    // playwright.config.ts aus der Umgebung, nicht aus .env-Dateien.
    contentSecurityPolicyPlugin({
      gameServerUrl: process.env.VITE_GAME_SERVER_URL,
      serverSelection: process.env.VITE_SERVER_SELECTION === 'true',
    }),
  ],
  // Nur Entwicklungsserver (auch in den Browser-Tests): Ansichten beim Start vorab übersetzen. Sonst übersetzt erst das
  // Öffnen eines Reiters seine Module Stufe für Stufe; unter Last dauerte das bei „Berichte“ über 5 Sekunden.
  server: { warmup: { clientFiles: ['./src/views/**/*.tsx'] } },
  build: {
    rolldownOptions: {
      output: {
        // Ein Bündel wäre > 500 kB (Vite-Warnung). Bibliotheken ändern sich selten und bleiben so zwischen Versionen
        // öfter im Browser-Cache. Die Sprachdateien sind keine feste Gruppe: Jede Sprache und ihre Neuigkeiten werden
        // per import() erst bei Bedarf geladen und bilden dadurch eigene Bündel (i18n/i18n.ts).
        codeSplitting: {
          groups: [{ name: 'vendor', test: /node_modules/ }],
        },
      },
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify(BUILD_INFO.version),
    __APP_BUILD__: JSON.stringify(BUILD_INFO.build),
  },
});
