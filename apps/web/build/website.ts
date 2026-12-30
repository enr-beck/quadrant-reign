/**
 * `npm run website`: legt nach dem Web-Build alles, was softcapgames.com über das Spiel zeigt, nach dist/website: Texte,
 * Bilder aus docs/screenshots und docs/website (Flotten der Rassen) und Höhepunkte aus den Neuigkeiten.
 * `deploy-web.yml` veröffentlicht es mit dem Spiel, die Website holt es jede Nacht ab. Das Format steht im README von softcapgames-website.
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RACE_IDS, type RaceId } from '@quadrant-reign/game-core';
import { DOCS_DIR } from './gameplayDocs';
import { websiteTexts } from './website-texts';
import { races as racesDe } from '../src/i18n/de/game';
import { newsEntries as de } from '../src/i18n/de/newsEntries';
import { races as racesEn } from '../src/i18n/en/game';
import { newsEntries as en } from '../src/i18n/en/newsEntries';
import { LANGUAGES, type ContentLanguage } from '../src/i18n/i18n';
import type { NewsItem } from '../src/i18n/newsItems';
import { NEWS } from '../src/news';

const HIGHLIGHTS = 3;
const NEWS_ENTRIES = { de, en };
const RACES = { de: racesDe, en: racesEn };
/** Commit-Zeiten haben eine Zeitzone, die Website erwartet UTC auf die Minute genau: 2026-12-30T10:00Z. */
const utc = (time: string) => `${new Date(time).toISOString().slice(0, 'YYYY-MM-DDTHH:MM'.length)}Z`;

/** Breite und Höhe aus dem Kopf einer WebP-Datei, wie Playwright und Chromium sie schreiben (VP8X). */
export function webpSize(file: string): { width: number; height: number } {
  const data = readFileSync(file);
  if (data.toString('latin1', 0, 4) !== 'RIFF' || data.toString('latin1', 8, 16) !== 'WEBPVP8X') throw new Error(`${file}: unknown WebP format`);
  return { width: 1 + data.readUIntLE(24, 3), height: 1 + data.readUIntLE(27, 3) };
}

const source = (lang: ContentLanguage, name: string) => join(DOCS_DIR, 'screenshots', lang, `${name}.webp`);
/** Flotten der Rassen (`npm run screenshots`), außerhalb von docs/screenshots, damit sie nicht im Spiel landen */
export const RACE_PICTURES_DIR = join(DOCS_DIR, 'website');
export const racePicture = (race: RaceId) => join(RACE_PICTURES_DIR, `race-${race}.webp`);

function pageOf(lang: ContentLanguage) {
  const { alt, screens, gallery, ...rest } = websiteTexts[lang];
  const picture = (name: string) => ({ file: `${name}-${lang}.webp`, ...webpSize(source(lang, name)) });
  const withCaption = ([name, caption]: [string, string]) => ({ ...picture(name), alt: caption, caption });
  return {
    ...rest,
    picture: { ...picture('01-start'), alt },
    screens: screens.map(withCaption),
    gallery: {
      title: gallery.title,
      text: gallery.text,
      pictures: RACE_IDS.map((race) => {
        const { name, description } = RACES[lang][race];
        return { file: basename(racePicture(race)), ...webpSize(racePicture(race)), alt: gallery.alt(name), caption: `${name}: ${description}` };
      }),
    },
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

/** Schreibt page.json und alle Bilder in den Ordner, der vorher geleert wird. */
export function writeWebsite(out: string) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const page = websitePage();
  for (const race of RACE_IDS) cpSync(racePicture(race), join(out, basename(racePicture(race))));
  for (const lang of ['de', 'en'] as const)
    for (const { file } of [page[lang].picture, ...page[lang].screens])
      cpSync(source(lang, file.slice(0, -`-${lang}.webp`.length)), join(out, file));
  writeFileSync(join(out, 'page.json'), `${JSON.stringify(page, null, 2)}\n`);
  return page;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const page = writeWebsite(fileURLToPath(new URL('../dist/website/', import.meta.url)));
  console.log(`dist/website: texts, pictures and ${page.de.highlights.length} highlights`);
}
