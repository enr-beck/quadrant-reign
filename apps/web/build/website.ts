/**
 * `npm run website`: legt nach dem Web-Build alles, was softcapgames.com über das Spiel zeigt, nach dist/website: Texte,
 * Bilder aus docs/screenshots und docs/website (Startszene, Rassen, Symbole, Ausschnitte) und Höhepunkte aus den Neuigkeiten.
 * `deploy-web.yml` veröffentlicht es mit dem Spiel, die Website holt es jede Nacht ab. Das Format steht im README von softcapgames-website.
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RACE_IDS, type RaceId } from '@quadrant-reign/game-core';
import { DOCS_DIR } from './gameplayDocs';
import { WEBSITE_THEMES, websiteTexts } from './website-texts';
import { raceBonuses } from '../src/game/text';
import { de as messagesDe } from '../src/i18n/de';
import { newsEntries as de } from '../src/i18n/de/newsEntries';
import { en as messagesEn } from '../src/i18n/en';
import { newsEntries as en } from '../src/i18n/en/newsEntries';
import { createI18n, LANGUAGES, registerMessages, type ContentLanguage } from '../src/i18n/i18n';
import type { NewsItem } from '../src/i18n/newsItems';
import { NEWS } from '../src/news';

const HIGHLIGHTS = 3;
const NEWS_ENTRIES = { de, en };
const MESSAGES = { de: messagesDe, en: messagesEn };
registerMessages('de', messagesDe);
registerMessages('en', messagesEn);
/** Auf einer Rassenkarte ist Platz für die ersten drei Boni mit kurzem Text, der Rest steht in der Hilfe */
const CARD_BONUSES = 3;
const CARD_BONUS_LENGTH = 40;
/** Commit-Zeiten haben eine Zeitzone, die Website erwartet UTC auf die Minute genau: 2026-12-30T10:00Z. */
const utc = (time: string) => `${new Date(time).toISOString().slice(0, 'YYYY-MM-DDTHH:MM'.length)}Z`;

/** Breite und Höhe aus dem Kopf einer WebP-Datei, wie Playwright und Chromium sie schreiben (VP8X). */
export function webpSize(file: string): { width: number; height: number } {
  const data = readFileSync(file);
  if (data.toString('latin1', 0, 4) !== 'RIFF' || data.toString('latin1', 8, 16) !== 'WEBPVP8X') throw new Error(`${file}: unknown WebP format`);
  return { width: 1 + data.readUIntLE(24, 3), height: 1 + data.readUIntLE(27, 3) };
}

const source = (lang: ContentLanguage, name: string) => join(DOCS_DIR, 'screenshots', lang, `${name}.webp`);
/** Bilder nur für die Website (`npm run screenshots`), außerhalb von docs/screenshots, damit sie nicht im Spiel landen */
export const WEBSITE_PICTURES_DIR = join(DOCS_DIR, 'website');
export const websitePicture = (name: string) => join(WEBSITE_PICTURES_DIR, `${name}.webp`);
export const racePicture = (race: RaceId) => websitePicture(`race-${race}`);

function pageOf(lang: ContentLanguage) {
  const { alt, sceneAlt, features, screens, gallery, looks, ...rest } = websiteTexts[lang];
  const { races, settings } = MESSAGES[lang];
  const i18n = createI18n(lang);
  const own = (name: string, text: string) => ({ file: basename(websitePicture(name)), ...webpSize(websitePicture(name)), alt: text });
  return {
    ...rest,
    picture: { file: `01-start-${lang}.webp`, ...webpSize(source(lang, '01-start')), alt },
    scene: own('scene', sceneAlt),
    features: features.map(({ icon, ...feature }) => ({ ...feature, picture: own(`icon-${icon}`, feature.title) })),
    screens: screens.map(([name, caption]) => ({ ...own(`${name}-${lang}`, caption), caption })),
    gallery: {
      title: gallery.title,
      text: gallery.text,
      pictures: RACE_IDS.map((race) => {
        const { name, description } = races[race];
        return {
          ...own(`race-${race}`, gallery.alt(name)),
          caption: `${name}: ${description}`,
          title: name,
          text: description,
          colour: race,
          emblem: own(`emblem-${race}`, name),
          facts: raceBonuses(i18n, race)
            .filter((bonus) => !bonus.drawback && bonus.text.length <= CARD_BONUS_LENGTH)
            .slice(0, CARD_BONUSES)
            .map((bonus) => bonus.text),
        };
      }),
    },
    looks: {
      title: looks.title,
      text: looks.text,
      pictures: WEBSITE_THEMES.map((theme) => {
        const name = settings.themes[theme];
        return { ...own(`theme-${theme}-${lang}`, looks.alt(name)), caption: name };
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
  for (const lang of ['de', 'en'] as const) {
    const { picture, scene, features, screens, gallery, looks } = page[lang];
    cpSync(source(lang, '01-start'), join(out, picture.file));
    const own = [scene, ...features.map((feature) => feature.picture), ...screens, ...gallery.pictures.flatMap((race) => [race, race.emblem]), ...looks.pictures];
    for (const { file } of own) cpSync(join(WEBSITE_PICTURES_DIR, file), join(out, file));
  }
  writeFileSync(join(out, 'page.json'), `${JSON.stringify(page, null, 2)}\n`);
  return page;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const page = writeWebsite(fileURLToPath(new URL('../dist/website/', import.meta.url)));
  console.log(`dist/website: texts, pictures and ${page.de.highlights.length} highlights`);
}
