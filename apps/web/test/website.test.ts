import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RACE_IDS } from '@quadrant-reign/game-core';
import { DOCS_DIR } from '../build/gameplayDocs';
import { webpSize, websitePage, writeWebsite } from '../build/website';
import { raceBonuses } from '../src/game/text';
import { createI18n, LANGUAGES } from '../src/i18n/i18n';
import { NEWS } from '../src/news';

type Page = ReturnType<typeof websitePage>;

const LANGS = ['de', 'en'] as const;
/** Grenze der Website je Bild (MAX_SIZE in fetch.mjs von softcapgames-website) */
const MAX_BYTES = 2_000_000;
const UTC_MINUTES = /^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/;

// Was softcapgames.com über das Spiel zeigt (build/website.ts). Geprüft wird, was wirklich veröffentlicht wird. Hält es
// die Regeln nicht ein, baut die Website sich nicht neu (checkPage in fetch.mjs von softcapgames-website).
describe('Seite auf softcapgames.com', () => {
  let out: string;
  let page: Page;
  const picturesOf = (lang: (typeof LANGS)[number]) => {
    const { picture, scene, features, screens, gallery, looks } = page[lang];
    return [picture, scene, ...features.map((feature) => feature.picture), ...screens, ...gallery.pictures.flatMap((race) => [race, race.emblem]), ...looks.pictures];
  };

  beforeAll(() => {
    out = mkdtempSync(join(tmpdir(), 'website-'));
    writeWebsite(out);
    page = JSON.parse(readFileSync(join(out, 'page.json'), 'utf8')) as Page;
  });
  afterAll(() => rmSync(out, { recursive: true, force: true }));

  it('nennt Format, Sprachen des Spiels und die Zeit der neuesten Version in UTC', () => {
    expect(page.format).toBe(1);
    expect(page.languages).toEqual([...LANGUAGES]);
    expect(page.updated).toMatch(UTC_MINUTES);
    const difference = Date.parse(NEWS[0]!.published) - Date.parse(page.updated);
    expect(difference).toBeGreaterThanOrEqual(0);
    expect(difference).toBeLessThan(60_000);
  });

  it.each(LANGS)('hat alle Texte, ohne HTML und Markdown (%s)', (lang) => {
    const { text, facts, features, titles, picture, scene, screens, gallery, looks, highlights } = page[lang];
    expect(facts.length).toBeGreaterThan(0);
    expect(features.length).toBeGreaterThan(0);
    const texts = [
      text,
      ...facts,
      ...features.flatMap((f) => [f.title, f.text]),
      titles.screens,
      picture.alt,
      scene.alt,
      ...gallery.pictures.flatMap((race) => [race.title, race.text, ...race.facts]),
      looks.title,
      looks.text,
      ...[...screens, ...gallery.pictures, ...looks.pictures].flatMap((p) => [p.alt, p.caption]),
      gallery.title,
      gallery.text,
      ...highlights.flatMap((h) => [h.title, h.text]),
    ];
    for (const entry of texts) {
      expect(entry).toEqual(expect.any(String));
      expect(entry.trim()).not.toBe('');
      expect(entry).not.toMatch(/<\/?[a-z]|\*\*|`|\]\(|&[a-z]+;/i);
    }
    for (const { time } of highlights) expect(time).toMatch(UTC_MINUTES);
  });

  it('hat in beiden Sprachen gleich viele Abschnitte, Bilder und Höhepunkte', () => {
    for (const part of ['facts', 'features', 'screens', 'highlights'] as const) expect(page.en[part]).toHaveLength(page.de[part].length);
    for (const lang of LANGS) expect(page[lang].gallery.pictures).toHaveLength(RACE_IDS.length);
    expect(page.en.looks.pictures).toHaveLength(page.de.looks.pictures.length);
    expect(page.de.highlights).toHaveLength(3);
  });

  it.each(LANGS)('liefert jedes genannte Bild als WebP mit den echten Maßen (%s)', (lang) => {
    for (const { file, width, height } of picturesOf(lang)) {
      expect(file).toMatch(/^[a-z0-9-]+\.webp$/);
      expect(webpSize(join(out, file)), file).toEqual({ width, height });
      expect(readFileSync(join(out, file)).length, file).toBeLessThanOrEqual(MAX_BYTES);
    }
    expect(page[lang].picture.width).toBeGreaterThan(page[lang].picture.height);
    // Reicht auf breiten Fenstern über die ganze Seite
    expect(page[lang].scene.width).toBeGreaterThan(page[lang].scene.height * 3);
    // Drei nebeneinander, gleich groß
    expect(page[lang].screens).toHaveLength(3);
    expect(new Set(page[lang].screens.map(({ width, height }) => `${width}x${height}`)).size).toBe(1);
  });

  it.each(LANGS)('zeigt je Rasse Farbe, Emblem und zwei bis drei Boni, keine Nachteile (%s)', (lang) => {
    const i18n = createI18n(lang);
    page[lang].gallery.pictures.forEach(({ colour, emblem, facts }, i) => {
      const race = RACE_IDS[i]!;
      // Nach der ID färbt die Website die Karte
      expect(colour).toBe(race);
      expect(emblem.file).toBe(`emblem-${race}.webp`);
      expect(facts.length, race).toBeGreaterThanOrEqual(2);
      expect(facts.length, race).toBeLessThanOrEqual(3);
      const bonuses = raceBonuses(i18n, race).filter((bonus) => !bonus.drawback);
      expect(bonuses.map((bonus) => bonus.text)).toEqual(expect.arrayContaining(facts));
    });
  });

  it('veröffentlicht keine Bilder, die niemand zeigt', () => {
    const named = LANGS.flatMap((lang) => picturesOf(lang).map(({ file }) => file));
    expect(readdirSync(out).sort()).toEqual([...new Set(named), 'page.json'].sort());
  });

  it('meldet unbekannte Bildformate', () => {
    const file = join(DOCS_DIR, 'gameplay.md');
    expect(readFileSync(file).length).toBeGreaterThan(20);
    expect(() => webpSize(file)).toThrow('unknown WebP format');
  });
});
