import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DOCS_DIR } from '../build/gameplayDocs';
import { webpSize, websitePage } from '../build/website';
import { NEWS } from '../src/news';

// Was softcapgames.com über das Spiel zeigt (build/website.ts); das Format prüft die Website beim Abholen selbst.
describe('Seite auf softcapgames.com', () => {
  const page = websitePage();

  it('nennt die Zeit der neuesten Version in UTC', () => {
    expect(page.updated).toMatch(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/);
    expect(Date.parse(page.updated)).toBe(Date.parse(NEWS[0]!.published));
  });

  it('hat in beiden Sprachen gleich viele Abschnitte, Bilder und Höhepunkte', () => {
    for (const part of ['facts', 'features', 'screens', 'highlights'] as const) expect(page.en[part]).toHaveLength(page.de[part].length);
    expect(page.en.gallery.pictures).toHaveLength(page.de.gallery.pictures.length);
    expect(page.de.highlights).toHaveLength(3);
  });

  it('zeigt nur vorhandene Bilder mit erlaubtem Namen', () => {
    for (const lang of ['de', 'en'] as const)
      for (const { file, width, height } of [page[lang].picture, ...page[lang].screens, ...page[lang].gallery.pictures]) {
        expect(file).toMatch(/^[a-z0-9-]+\.webp$/);
        expect(width * height).toBeGreaterThan(0);
      }
  });

  it('meldet unbekannte Bildformate', () => {
    const file = join(DOCS_DIR, 'gameplay.md');
    expect(readFileSync(file).length).toBeGreaterThan(20);
    expect(() => webpSize(file)).toThrow('unknown WebP format');
  });
});
