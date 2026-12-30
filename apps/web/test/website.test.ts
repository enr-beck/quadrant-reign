import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RACE_IDS } from '@quadrant-reign/game-core';
import { DOCS_DIR } from '../build/gameplayDocs';
import { webpSize, websitePage, writeWebsite } from '../build/website';
import { LANGUAGES } from '../src/i18n/i18n';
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
  const picturesOf = (lang: (typeof LANGS)[number]) => [page[lang].picture, ...page[lang].screens, ...page[lang].gallery.pictures];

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
    const { text, facts, features, picture, screens, gallery, highlights } = page[lang];
    expect(facts.length).toBeGreaterThan(0);
    expect(features.length).toBeGreaterThan(0);
    const texts = [
      text,
      ...facts,
      ...features.flatMap((f) => [f.title, f.text]),
      picture.alt,
      ...[...screens, ...gallery.pictures].flatMap((p) => [p.alt, p.caption]),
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
    expect(page.de.highlights).toHaveLength(3);
  });

  it.each(LANGS)('liefert jedes genannte Bild als WebP mit den echten Maßen (%s)', (lang) => {
    for (const { file, width, height } of picturesOf(lang)) {
      expect(file).toMatch(/^[a-z0-9-]+\.webp$/);
      expect(webpSize(join(out, file)), file).toEqual({ width, height });
      expect(readFileSync(join(out, file)).length, file).toBeLessThanOrEqual(MAX_BYTES);
    }
    expect(page[lang].picture.width).toBeGreaterThan(page[lang].picture.height);
    expect(page[lang].screens.length).toBeLessThanOrEqual(3);
    for (const { file, width, height } of page[lang].screens) expect(height, file).toBeGreaterThan(width);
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
