/**
 * Aufbau der Webseite im Dev-Server (Phase 165) wie im Betrieb durch Caddy (deploy/setup-server.sh): dieselbe App unter `/`,
 * `/solo/` und `/w/<id>/`, dazu `/worlds.json`. Im Build entsteht nichts davon.
 */
import { SOLO_WEB_PATH, WORLDS_FILE_FORMAT, worldWebPath, type WorldsFile } from '../../../packages/game-core/src/worldsFile.ts';
import type { Plugin } from 'vite';

/** Eine Welt für den lokalen Server ohne Weltkonfiguration; die Browser-Tests spielen ebenfalls hier */
export const DEV_WORLD = { id: 'test', name: 'Testwelt' };

export const DEV_WORLDS_FILE: WorldsFile = {
  formatVersion: WORLDS_FILE_FORMAT,
  worlds: [{ ...DEV_WORLD, path: '/', webPath: worldWebPath(DEV_WORLD.id), channel: 'edge', opensAt: null }],
  solo: { webPath: SOLO_WEB_PATH },
};

/** Entfernt den Pfad einer Welt bzw. des Einzelspiels, damit jede Datei der App unter jedem Bereich liegt. */
export function stripArea(url: string): string {
  return url.replace(/^\/(solo|w\/[a-z][a-z0-9-]*)\//, '/');
}

export function siteLayoutPlugin(): Plugin {
  return {
    name: 'quadrant-reign-site-layout',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? '/';
        if (url.split('?')[0] === '/worlds.json') {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(DEV_WORLDS_FILE));
          return;
        }
        req.url = stripArea(url);
        next();
      });
    },
  };
}
