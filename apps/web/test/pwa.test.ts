import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isPrecached, serviceWorkerSource } from '../build/serviceWorker';
import { THEMES } from '../src/theme/themes';

const publicDir = new URL('../public/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', publicDir), 'utf8')) as {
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
    expect(isPrecached('gameplay/screenshots/de/01-start.png')).toBe(false);
  });

  it('Cache-Name enthält den Build, die Liste beginnt mit der Startseite', () => {
    const src = serviceWorkerSource('0.57.2-abc', ['assets/a.js', 'version.json', 'index.html']);
    expect(src).toContain('const CACHE = "quadrant-reign-0.57.2-abc";');
    expect(src).toContain('const PRECACHE = ["./","./assets/a.js","./index.html"];');
    // version.json bleibt immer beim Server (Hinweis auf neue Versionen)
    expect(src).toContain("url.pathname.endsWith('/version.json')");
    // Ergebnis ist gültiges JavaScript
    expect(() => new Function(src)).not.toThrow();
  });
});

describe('PWA: Manifest', () => {
  it('läuft unter jedem Unterpfad (relative Adressen) und als eigenständige App', () => {
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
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
