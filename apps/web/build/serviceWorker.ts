/**
 * Service Worker für die installierbare App (PWA, 0.57.2). Das Vite-Plugin schreibt nach dem Build `sw.js` mit der
 * Liste aller ausgelieferten Dateien und der Build-Kennung in den Cache-Namen.
 *
 * - Seitenaufrufe: zuerst aus dem Netz (neue Versionen kommen sofort an), offline aus dem Cache.
 * - Übrige Dateien: zuerst aus dem Cache (Dateinamen mit Hash ändern sich mit jedem Build), sonst Netz und merken.
 * - `version.json` nie aus dem Cache: Daran erkennt der Client neue Versionen (Phase 16).
 * - Abgleich mit ignoreVary: `Vary: Origin` (Vite, GitHub Pages) verhinderte sonst Treffer für Modul-Skripte, die mit
 *   Origin-Header anfragen, während die vorab geladenen Einträge ohne kamen. Für statische Dateien ist das gleichwertig.
 * - Ein neuer Build legt einen neuen Cache an und löscht beim Aktivieren die alten.
 */
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';

/** Diese Dateien gehen nicht in den Vorab-Cache (Anleitungsbilder laden bei Bedarf, version.json nie aus dem Cache). */
export function isPrecached(file: string): boolean {
  return file !== 'version.json' && file !== 'sw.js' && !file.startsWith('gameplay/');
}

/** Quelltext des Service Workers für einen Build. */
export function serviceWorkerSource(build: string, files: readonly string[]): string {
  const precache = ['./', ...files.filter(isPrecached).map((f) => `./${f}`)];
  return `// Erzeugt beim Build (apps/web/build/serviceWorker.ts) – nicht von Hand ändern.
const CACHE = ${JSON.stringify(`quadrant-reign-${build}`)};
const PRECACHE = ${JSON.stringify(precache)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('quadrant-reign-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.endsWith('/version.json')) return;
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('./', { ignoreSearch: true, ignoreVary: true }).then((cached) => cached || Response.error())),
    );
    return;
  }
  event.respondWith(
    caches.match(request, { ignoreVary: true }).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
`;
}

function listFiles(dir: string, root = dir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path, root) : [relative(root, path).split(sep).join('/')];
  });
}

/** Schreibt `sw.js` nach dem Build ins Ausgabeverzeichnis (im Dev-Server gibt es keinen Service Worker). */
export function serviceWorkerPlugin(build: string): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'quadrant-reign-service-worker',
    apply: 'build',
    configResolved(resolved) {
      config = resolved;
    },
    closeBundle() {
      const outDir = join(config.root, config.build.outDir);
      writeFileSync(join(outDir, 'sw.js'), serviceWorkerSource(build, listFiles(outDir).sort()));
    },
  };
}
