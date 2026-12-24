/**
 * Web-App-Manifest je Sprache (0.60.2). Die Texte (Beschreibung, Shortcuts) kommen aus den Sprachdateien, die Farben
 * aus dem Standard-Theme. Der Build legt `manifest.webmanifest` (Deutsch, Sprache von index.html) und
 * `manifest.<sprache>.webmanifest` für jede Sprache an; der Client verweist je nach Spracheinstellung auf die passende
 * Datei (`manifestHref` in src/pwa.ts). Der Dev-Server liefert dieselben Dateien aus.
 */
import type { Plugin } from 'vite';
import { de } from '../src/i18n/de.ts';
import { en } from '../src/i18n/en.ts';
import { es } from '../src/i18n/es.ts';
import { fr } from '../src/i18n/fr.ts';
import { pl } from '../src/i18n/pl.ts';
import { pt } from '../src/i18n/pt.ts';
import { ru } from '../src/i18n/ru.ts';
import { tr } from '../src/i18n/tr.ts';
import type { Messages } from '../src/i18n/de.ts';
import type { Language } from '../src/i18n/i18n.ts';
import type { TabId } from '../src/tabs.ts';
import { THEMES } from '../src/theme/themes.ts';

const MESSAGES = { de, en, fr, es, pl, pt, tr, ru } satisfies Record<Language, Messages>;
export type ManifestLanguage = keyof typeof MESSAGES;
export const MANIFEST_LANGUAGES = Object.keys(MESSAGES) as ManifestLanguage[];
/** Sprache von `manifest.webmanifest` (wie `<html lang>` in index.html) */
export const DEFAULT_MANIFEST_LANGUAGE: ManifestLanguage = 'de';

/** Langer Druck auf das App-Symbol: Sprung in diese Reiter (Hash-Adressen, route.ts) */
export const SHORTCUT_TABS = ['overview', 'shipyard', 'galaxy', 'reports'] as const satisfies readonly TabId[];

export function manifestFileName(lang: ManifestLanguage): string {
  return `manifest.${lang}.webmanifest`;
}

/** `base`: Start und Geltungsbereich der App; `/` umfasst Übersicht, Welten und Einzelspiel als eine App (Phase 165). */
export function webManifest(lang: ManifestLanguage, base = '/'): Record<string, unknown> {
  const m = MESSAGES[lang];
  return {
    name: 'Quadrant Reign',
    short_name: 'Quadrant Reign',
    description: m.install.manifestDescription,
    lang,
    id: base,
    start_url: base,
    scope: base,
    display: 'standalone',
    background_color: THEMES.blue.vars.bg,
    theme_color: THEMES.blue.vars['bg-top'],
    icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
    shortcuts: SHORTCUT_TABS.map((tab) => ({
      name: m.app.tabs[tab],
      // Die Übersicht leitet in die zuletzt gespielte Welt weiter und nimmt den Reiter mit
      url: `${base}#${tab}`,
      icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    })),
  };
}

/** Alle Manifest-Dateien mit Inhalt (Dateiname → JSON). */
export function manifestFiles(base = '/'): Record<string, string> {
  const files: Record<string, string> = {};
  for (const lang of MANIFEST_LANGUAGES) files[manifestFileName(lang)] = JSON.stringify(webManifest(lang, base), null, 2);
  files['manifest.webmanifest'] = files[manifestFileName(DEFAULT_MANIFEST_LANGUAGE)]!;
  return files;
}

export function manifestPlugin(base = '/'): Plugin {
  return {
    name: 'quadrant-reign-manifest',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = (req.url ?? '').split('?')[0]!.replace(/^\/+/, '');
        const body = manifestFiles(base)[name];
        if (body === undefined) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'application/manifest+json');
        res.end(body);
      });
    },
    generateBundle() {
      for (const [fileName, source] of Object.entries(manifestFiles(base))) this.emitFile({ type: 'asset', fileName, source });
    },
    // Eingefügt statt in index.html, weil Vite Verweise im HTML als Datei auflösen will; die Manifeste entstehen erst hier
    transformIndexHtml() {
      return [{ tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' }];
    },
  };
}
