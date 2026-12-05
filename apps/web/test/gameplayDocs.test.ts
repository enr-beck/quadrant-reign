import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import docs from 'virtual:gameplay-docs';
import {
  DOCS_DIR,
  GAMEPLAY_FILES,
  SCREENSHOT_URL,
  SCREENSHOTS_DIR,
  renderGameplayDoc,
  screenshotRefs,
  stripAppSkip,
} from '../build/gameplayDocs';

const source = (lang: keyof typeof GAMEPLAY_FILES) => readFileSync(join(DOCS_DIR, GAMEPLAY_FILES[lang]), 'utf8');
const headings = (md: string) => [...md.matchAll(/^#{1,6} /gm)].length;

describe('Spielanleitung im Spiel', () => {
  it('entfernt nur die Abschnitte für GitHub', () => {
    const md = 'A\n<!-- app:skip -->\nnur GitHub\n<!-- /app:skip -->\nB\n<!-- app:skip -->\nauch\n<!-- /app:skip -->\nC';
    expect(stripAppSkip(md)).toBe('A\nB\nC');
  });

  it('wandelt Markdown um und biegt Bildpfade auf den Build um', () => {
    const html = renderGameplayDoc(
      '# Titel\n\n![Bild](screenshots/de/01-start.png)\n\n<img src="screenshots/de/12-x.png" alt="x" width="300">\n\n| a | b |\n|---|---|\n| 1 | 2 |',
    );
    expect(html).toContain('<h1>Titel</h1>');
    expect(html).toContain(`<img loading="lazy" src="${SCREENSHOT_URL}de/01-start.png" alt="Bild">`);
    expect(html).toContain(`<img loading="lazy" src="${SCREENSHOT_URL}de/12-x.png"`);
    expect(html).toContain('<table>');
    expect(html).not.toContain('src="screenshots/');
  });

  it('beide Sprachen haben denselben Aufbau, alle Bilder existieren', () => {
    const de = source('de');
    const en = source('en');
    expect(headings(de)).toBe(headings(en));
    const deRefs = screenshotRefs(de);
    const enRefs = screenshotRefs(en);
    expect(deRefs.length).toBeGreaterThan(0);
    expect(deRefs.map((r) => r.replace(/^de\//, ''))).toEqual(enRefs.map((r) => r.replace(/^en\//, '')));
    expect(deRefs.every((r) => r.startsWith('de/'))).toBe(true);
    expect(enRefs.every((r) => r.startsWith('en/'))).toBe(true);
    for (const ref of [...deRefs, ...enRefs]) expect(existsSync(join(SCREENSHOTS_DIR, ref)), ref).toBe(true);
  });

  it('das virtuelle Modul liefert beide Sprachen ohne GitHub-Abschnitte', () => {
    expect(docs.de).toContain('<h1>So spielt sich Quadrant Reign</h1>');
    expect(docs.en).toMatch(/<h1>[^<]+<\/h1>/);
    for (const html of [docs.de, docs.en]) {
      expect(html).not.toContain('app:skip');
      expect(html).not.toContain('npm run screenshots');
      expect(html).toContain(`src="${SCREENSHOT_URL}`);
    }
  });
});
