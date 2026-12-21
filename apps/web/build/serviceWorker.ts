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
 * - Update-Ablauf (0.60.1): Nur die erste Installation übernimmt sofort. Ein neuer Build wartet, bis der Client ihn
 *   per Nachricht `SKIP_WAITING` aktiviert („Jetzt neu laden“ im Hinweis) oder alle Fenster geschlossen sind. Sonst
 *   würde er den Cache unter noch laufenden Seiten löschen, und nachgeladene Teile der alten Fassung fehlten.
 * - Klick auf eine System-Benachrichtigung (0.60.3): offenes Fenster nach vorn holen und per Nachricht `NAVIGATE` den
 *   Reiter öffnen; ist keins offen, ein neues mit der Adresse öffnen.
 * - Web-Push (Phase 158): Meldung des Servers (JSON mit Titel, Text, Sprungziel, Tag; Texte kommen vom Client in seiner
 *   Sprache) als Benachrichtigung zeigen; Antippen wie oben.
 */
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';
import { NAVIGATE_MESSAGE, SKIP_WAITING_MESSAGE } from '../src/swMessages.ts';

/** Symbol der Push-Meldungen (wie die System-Benachrichtigungen in src/systemNotify.ts) */
const PUSH_ICON = './icons/icon-192.png';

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
  // Erste Installation: sofort übernehmen. Update: warten, bis der Spieler neu lädt (Nachricht unten).
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => (self.registration.active ? undefined : self.skipWaiting())),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === ${JSON.stringify(SKIP_WAITING_MESSAGE)}) void self.skipWaiting();
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = typeof data.title === 'string' ? data.title : '';
  if (!title) return;
  const tag = typeof data.tag === 'string' && data.tag ? data.tag : undefined;
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof data.body === 'string' ? data.body : '',
      tag,
      renotify: tag !== undefined,
      icon: ${JSON.stringify(PUSH_ICON)},
      data: { hash: typeof data.hash === 'string' ? data.hash : '' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data;
  const hash = data && typeof data.hash === 'string' ? data.hash : '';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const win = windows[0];
      if (!win) return self.clients.openWindow('./' + hash);
      win.postMessage({ type: ${JSON.stringify(NAVIGATE_MESSAGE)}, hash });
      return win.focus();
    }),
  );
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
  // version.json und imprint.json (Phase 138, liegt nur auf dem Server) immer frisch aus dem Netz
  if (url.origin !== self.location.origin || url.pathname.endsWith('/version.json') || url.pathname.endsWith('/imprint.json')) return;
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
      const outDir = resolve(config.root, config.build.outDir);
      writeFileSync(join(outDir, 'sw.js'), serviceWorkerSource(build, listFiles(outDir).sort()));
    },
  };
}
