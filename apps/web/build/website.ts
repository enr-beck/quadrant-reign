/**
 * `npm run website`: legt nach dem Web-Build alles, was softcapgames.com über das Spiel zeigt, nach dist/website: Texte,
 * Bilder aus docs/screenshots und Höhepunkte aus den Neuigkeiten. `deploy-web.yml` veröffentlicht es mit dem Spiel, die
 * Website holt es jede Nacht ab. Das Format steht im README von softcapgames-website.
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOCS_DIR } from './gameplayDocs';
import { websiteTexts } from './website-texts';
import { newsEntries as de } from '../src/i18n/de/newsEntries';
import { newsEntries as en } from '../src/i18n/en/newsEntries';
import { LANGUAGES, type ContentLanguage } from '../src/i18n/i18n';
import type { NewsItem } from '../src/i18n/newsItems';
import { NEWS } from '../src/news';

const HIGHLIGHTS = 3;
const NEWS_ENTRIES = { de, en };
/** Commit-Zeiten haben eine Zeitzone, die Website erwartet UTC. */
const utc = (time: string) => new Date(time).toISOString();

/** Breite und Höhe aus dem Kopf einer WebP-Datei, wie Playwright und Chromium sie schreiben (VP8X). */
export function webpSize(file: string): { width: number; height: number } {
  const data = readFileSync(file);
  if (data.toString('latin1', 0, 4) !== 'RIFF' || data.toString('latin1', 8, 16) !== 'WEBPVP8X') throw new Error(`${file}: unknown WebP format`);
  return { width: 1 + data.readUIntLE(24, 3), height: 1 + data.readUIntLE(27, 3) };
}

const source = (lang: ContentLanguage, name: string) => join(DOCS_DIR, 'screenshots', lang, `${name}.webp`);

function pageOf(lang: ContentLanguage) {
  const { alt, screens, gallery, ...rest } = websiteTexts[lang];
  const picture = (name: string) => ({ file: `${name}-${lang}.webp`, ...webpSize(source(lang, name)) });
  const withCaption = ([name, caption]: [string, string]) => ({ ...picture(name), alt: caption, caption });
  return {
    ...rest,
    picture: { ...picture('01-start'), alt },
    screens: screens.map(withCaption),
    gallery: { ...gallery, pictures: gallery.pictures.map(withCaption) },
    highlights: NEWS.filter((release) => release.highlight)
      .slice(0, HIGHLIGHTS)
      .map(({ version, published }) => {
        const { title, items } = NEWS_ENTRIES[lang][version] as { title: string; items: readonly NewsItem[] };
        return { time: utc(published), title, text: items[0]!.text };
      }),
  };
}

/** Inhalt von page.json, für den Test ohne Dateien. */
export const websitePage = () => ({
  format: 1,
  updated: utc(NEWS[0]!.published),
  languages: LANGUAGES,
  de: pageOf('de'),
  en: pageOf('en'),
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = fileURLToPath(new URL('../dist/website/', import.meta.url));
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const page = websitePage();
  for (const lang of ['de', 'en'] as const)
    for (const { file } of [page[lang].picture, ...page[lang].screens, ...page[lang].gallery.pictures])
      cpSync(source(lang, file.slice(0, -`-${lang}.webp`.length)), join(out, file));
  writeFileSync(join(out, 'page.json'), `${JSON.stringify(page, null, 2)}\n`);
  console.log(`dist/website: texts, pictures and ${page.de.highlights.length} highlights`);
}
