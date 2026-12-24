import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { isPrecached, serviceWorkerSource } from '../build/serviceWorker';
import { manifestFileName, manifestFiles, MANIFEST_LANGUAGES, SHORTCUT_TABS, webManifest } from '../build/manifest';
import { de } from '../src/i18n/de';
import { en } from '../src/i18n/en';
import { activateWaitingWorker, installMode, isIosDevice, isOwnWorker, manifestHref } from '../src/pwa';
import { parseRoute } from '../src/route';
import { NAVIGATE_MESSAGE, SKIP_WAITING_MESSAGE } from '../src/swMessages';
import { THEMES } from '../src/theme/themes';

const publicDir = new URL('../public/', import.meta.url);
const manifest = webManifest('de') as {
  start_url: string;
  scope: string;
  display: string;
  background_color: string;
  theme_color: string;
  icons: { src: string; sizes: string; purpose: string }[];
};

describe('PWA: Service Worker', () => {
  it('lädt App, Skripte und Symbole vorab, aber nicht version.json, sich selbst und die Anleitungsbilder', () => {
    expect(isPrecached('assets/index-abc.js')).toBe(true);
    expect(isPrecached('index.html')).toBe(true);
    expect(isPrecached('icons/icon-192.png')).toBe(true);
    expect(isPrecached('version.json')).toBe(false);
    expect(isPrecached('sw.js')).toBe(false);
    expect(isPrecached('gameplay/screenshots/de/01-start.webp')).toBe(false);
  });

  it('Cache-Name enthält den Build, die Liste beginnt mit der Startseite', () => {
    const src = serviceWorkerSource('0.57.2-abc', ['assets/a.js', 'version.json', 'index.html']);
    expect(src).toContain('const CACHE = OWN_CACHES + "0.57.2-abc";');
    expect(src).toContain('const PRECACHE = ["./","./assets/a.js","./index.html"];');
    // Ergebnis ist gültiges JavaScript
    expect(() => new Function(src)).not.toThrow();
  });
});

describe('PWA: Manifest', () => {
  it('eine App für die ganze Seite, Start auf der Übersicht (Phase 165); die Umzugsseite liegt in einem Unterpfad', () => {
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(webManifest('de', './')).toMatchObject({ start_url: './', scope: './' });
    expect(manifest.display).toBe('standalone');
  });

  it('Farben entsprechen dem Standard-Theme', () => {
    expect(manifest.background_color).toBe(THEMES.blue.vars.bg);
    expect(manifest.theme_color).toBe(THEMES.blue.vars['bg-top']);
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    expect(html).toContain(`<meta name="theme-color" content="${THEMES.blue.vars['bg-top']}" />`);
  });

  it('alle Symbole existieren, darunter 192 und 512 px und ein maskierbares', () => {
    for (const icon of manifest.icons) expect(existsSync(new URL(icon.src, publicDir)), icon.src).toBe(true);
    const sizes = manifest.icons.map((i) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
  });
});

/** Führt den erzeugten Service Worker mit nachgebildetem `self` und `caches` aus. */
function loadServiceWorker(
  active: boolean,
  windows: { url: string; postMessage: (m: unknown) => void; focus: () => Promise<unknown> }[] = [],
  scope = '/',
) {
  const listeners = new Map<string, (event: unknown) => void>();
  const calls = { skipWaiting: 0, deleted: [] as string[], opened: [] as string[] };
  const self = {
    registration: { active: active ? {} : null, scope: `https://example.test${scope}` },
    addEventListener: (type: string, fn: (event: unknown) => void) => listeners.set(type, fn),
    skipWaiting: async () => {
      calls.skipWaiting++;
    },
    clients: {
      claim: async () => undefined,
      matchAll: async () => windows,
      openWindow: async (url: string) => void calls.opened.push(url),
    },
    location: { origin: 'https://example.test' },
  };
  const caches = {
    open: async () => ({ addAll: async () => undefined, match: async () => undefined, put: async () => undefined }),
    keys: async () => ['quadrant-reign-old', 'quadrant-reign@/@old', 'quadrant-reign@/@new', 'quadrant-reign@/w/vega/@old', 'quadrant-reign@/w/vega/@new', 'other-app'],
    delete: async (key: string) => {
      calls.deleted.push(key);
      return true;
    },
  };
  new Function('self', 'caches', serviceWorkerSource('new', ['index.html']))(self, caches);
  /** Löst ein Ereignis aus und wartet auf `waitUntil` */
  const fire = async (type: string, extra: Record<string, unknown> = {}) => {
    let pending: Promise<unknown> = Promise.resolve();
    listeners.get(type)?.({ ...extra, waitUntil: (p: Promise<unknown>) => (pending = p) });
    await pending;
  };
  /** Beantwortet der Worker eine Anfrage selbst (sonst geht sie unverändert ins Netz)? */
  const handles = (path: string) => {
    let handled = false;
    listeners.get('fetch')?.({ request: { method: 'GET', url: `https://example.test${path}`, mode: 'cors' }, respondWith: () => (handled = true) });
    return handled;
  };
  return { calls, fire, handles };
}

describe('PWA: Update-Ablauf im Service Worker', () => {
  it('erste Installation übernimmt sofort', async () => {
    const sw = loadServiceWorker(false);
    await sw.fire('install');
    expect(sw.calls.skipWaiting).toBe(1);
  });

  it('ein Update wartet, bis der Client SKIP_WAITING schickt', async () => {
    const sw = loadServiceWorker(true);
    await sw.fire('install');
    expect(sw.calls.skipWaiting).toBe(0);
    await sw.fire('message', { data: { type: 'other' } });
    await sw.fire('message', { data: null });
    expect(sw.calls.skipWaiting).toBe(0);
    await sw.fire('message', { data: { type: SKIP_WAITING_MESSAGE } });
    expect(sw.calls.skipWaiting).toBe(1);
  });

  it('beim Aktivieren verschwinden nur die alten Caches des eigenen Bereichs, an der Wurzel auch die von vor Phase 165', async () => {
    const root = loadServiceWorker(true);
    await root.fire('activate');
    expect(root.calls.deleted).toEqual(['quadrant-reign-old', 'quadrant-reign@/@old']);
    const vega = loadServiceWorker(true, [], '/w/vega/');
    await vega.fire('activate');
    expect(vega.calls.deleted).toEqual(['quadrant-reign@/w/vega/@old']);
  });

  it('die Wurzel lässt Welten, Einzelspiel und Server-Dateien durch, eine Welt bedient ihren Bereich (Phase 165)', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false }));
    // die Anfragen laufen nach dem Test noch im Hintergrund: erst danach das echte fetch zurück
    const root = loadServiceWorker(true);
    expect(root.handles('/assets/a.js')).toBe(true);
    for (const path of ['/w/vega/', '/w/vega/assets/a.js', '/solo/', '/worlds.json?t=1', '/version.json?t=1', '/imprint.json']) expect(root.handles(path), path).toBe(false);
    const vega = loadServiceWorker(true, [], '/w/vega/');
    expect(vega.handles('/w/vega/assets/a.js')).toBe(true);
    for (const path of ['/worlds.json', '/w/vega/version.json?t=1']) expect(vega.handles(path), path).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 0));
    vi.unstubAllGlobals();
  });

  it('nur ein Wechsel des eigenen Workers lädt die Seite neu', () => {
    const page = 'https://example.test/w/vega/#market';
    expect(isOwnWorker('https://example.test/w/vega/sw.js', page)).toBe(true);
    expect(isOwnWorker('https://example.test/sw.js', page)).toBe(false);
    expect(isOwnWorker(undefined, page)).toBe(false);
    expect(isOwnWorker('https://example.test/sw.js', 'https://example.test/?v=1')).toBe(true);
  });
});

/** Worker und Container zum Durchspielen von activateWaitingWorker */
function fakeWorker(state: string) {
  const listeners = new Set<() => void>();
  const messages: unknown[] = [];
  return {
    state,
    messages,
    postMessage: (m: unknown) => messages.push(m),
    addEventListener: (_: 'statechange', fn: () => void) => listeners.add(fn),
    removeEventListener: (_: 'statechange', fn: () => void) => listeners.delete(fn),
    setState(next: string) {
      this.state = next;
      for (const fn of [...listeners]) fn();
    },
  };
}

function fakeContainer() {
  const listeners = new Set<() => void>();
  return {
    listeners,
    addEventListener: (_: 'controllerchange', fn: () => void) => listeners.add(fn),
    removeEventListener: (_: 'controllerchange', fn: () => void) => listeners.delete(fn),
    change: () => [...listeners].forEach((fn) => fn()),
  };
}

const SHORT = { install: 50, activate: 50 };

describe('PWA: Update aktivieren (Client)', () => {
  it('wartender Worker bekommt SKIP_WAITING, fertig beim Wechsel des Controllers', async () => {
    const waiting = fakeWorker('installed');
    const container = fakeContainer();
    const result = activateWaitingWorker({ installing: null, waiting }, container, SHORT);
    expect(waiting.messages).toEqual([{ type: SKIP_WAITING_MESSAGE }]);
    container.change();
    expect(await result).toBe(true);
    expect(container.listeners.size).toBe(0);
  });

  it('ein noch installierender Worker wird erst fertig installiert', async () => {
    const worker = fakeWorker('installing');
    const reg: { installing: typeof worker | null; waiting: typeof worker | null } = { installing: worker, waiting: null };
    const container = fakeContainer();
    const result = activateWaitingWorker(reg, container, { install: 1000, activate: 1000 });
    reg.installing = null;
    reg.waiting = worker;
    worker.setState('installed');
    await vi.waitFor(() => expect(worker.messages).toHaveLength(1));
    container.change();
    expect(await result).toBe(true);
  });

  it('ohne neuen Worker oder bei Zeitablauf: false, der Aufrufer lädt trotzdem neu', async () => {
    expect(await activateWaitingWorker({ installing: null, waiting: null }, fakeContainer(), SHORT)).toBe(false);
    const failed = fakeWorker('installing');
    const pending = activateWaitingWorker({ installing: failed, waiting: null }, fakeContainer(), SHORT);
    failed.setState('redundant');
    expect(await pending).toBe(false);
    const container = fakeContainer();
    expect(await activateWaitingWorker({ installing: null, waiting: fakeWorker('installed') }, container, SHORT)).toBe(false);
    expect(container.listeners.size).toBe(0);
  });
});

describe('PWA: Manifest je Sprache und Shortcuts', () => {
  it('eine Datei je Sprache, Standard-Manifest auf Deutsch wie index.html', () => {
    const files = manifestFiles();
    expect(Object.keys(files).sort()).toEqual(
      ['de', 'en', 'es', 'fr', 'pl', 'pt', 'ru', 'tr'].map((lang) => `manifest.${lang}.webmanifest`).concat('manifest.webmanifest'),
    );
    expect(files['manifest.webmanifest']).toBe(files['manifest.de.webmanifest']);
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    expect(html).toContain('<html lang="de">');
    // Den Verweis fügt das Build-Plugin ein (Manifeste entstehen erst beim Build)
    expect(html).not.toContain('rel="manifest"');
    for (const lang of MANIFEST_LANGUAGES) expect(manifestHref(lang)).toBe(`./${manifestFileName(lang)}`);
  });

  it('Shortcuts führen in Reiter, Namen und Beschreibung aus den Sprachdateien', () => {
    for (const [lang, m] of [['de', de], ['en', en]] as const) {
      const mf = webManifest(lang) as { lang: string; description: string; shortcuts: { name: string; url: string }[] };
      expect(mf.lang).toBe(lang);
      expect(mf.description).toBe(m.install.manifestDescription);
      expect(mf.shortcuts.map((s) => s.name)).toEqual(SHORTCUT_TABS.map((tab) => m.app.tabs[tab]));
      for (const [i, s] of mf.shortcuts.entries()) {
        expect(parseRoute(new URL(s.url, 'https://x.test/app/').hash)).toEqual({ kind: 'tab', tab: SHORTCUT_TABS[i] });
      }
    }
  });
});

describe('PWA: Installieren', () => {
  const env = { standalone: false, installedNow: false, canPrompt: false, ios: false };
  it('installiert > eigener Knopf > Anleitung für iOS > Hinweis aufs Browsermenü', () => {
    expect(installMode({ ...env, standalone: true, canPrompt: true })).toBe('installed');
    expect(installMode({ ...env, installedNow: true })).toBe('installed');
    expect(installMode({ ...env, canPrompt: true, ios: true })).toBe('prompt');
    expect(installMode({ ...env, ios: true })).toBe('ios');
    expect(installMode(env)).toBe('menu');
  });

  it('erkennt iPhone und iPad (auch als Mac mit Touch), nicht Android oder Desktop-Mac', () => {
    expect(isIosDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 5)).toBe(true);
    expect(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
    expect(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
    expect(isIosDevice('Mozilla/5.0 (Linux; Android 14; Pixel 7)', 5)).toBe(false);
  });
});

describe('PWA: Klick auf eine System-Benachrichtigung', () => {
  const click = (hash: unknown, path: unknown = null) => {
    const closed = { value: false };
    return { closed, event: { notification: { data: { hash, path }, close: () => (closed.value = true) } } };
  };

  it('holt das offene Fenster nach vorn und schickt den Reiter per Nachricht', async () => {
    const messages: unknown[] = [];
    let focused = false;
    const other = { url: 'https://example.test/solo/', postMessage: () => messages.push('falsches Fenster'), focus: async () => undefined };
    const vega = { url: 'https://example.test/w/vega/#market', postMessage: (m: unknown) => messages.push(m), focus: async () => (focused = true) };
    const sw = loadServiceWorker(true, [other, vega]);
    const { closed, event } = click('#reports/12', '/w/vega/');
    await sw.fire('notificationclick', event);
    expect(closed.value).toBe(true);
    expect(messages).toEqual([{ type: NAVIGATE_MESSAGE, hash: '#reports/12' }]);
    expect(focused).toBe(true);
    expect(sw.calls.opened).toEqual([]);
  });

  it('ohne offenes Fenster öffnet es ein neues mit der Adresse', async () => {
    const sw = loadServiceWorker(true);
    await sw.fire('notificationclick', click('#chat').event);
    expect(sw.calls.opened).toEqual(['./#chat']);
    // Phase 165: in der Welt, die der Server nennt; fremde Adressen nicht
    await sw.fire('notificationclick', click('#chat', '/w/altair/').event);
    await sw.fire('notificationclick', click('#chat', '//evil.test/').event);
    expect(sw.calls.opened.slice(1)).toEqual(['/w/altair/#chat', './#chat']);
    // Meldung der offenen Seite einer Welt: ohne Angabe ihr eigener Bereich
    const world = loadServiceWorker(true, [], '/w/vega/');
    await world.fire('notificationclick', click('#chat').event);
    expect(world.calls.opened).toEqual(['/w/vega/#chat']);
    const other = loadServiceWorker(true);
    await other.fire('notificationclick', click(42).event);
    expect(other.calls.opened).toEqual(['./']);
  });
});
