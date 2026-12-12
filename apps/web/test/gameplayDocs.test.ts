import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import docs from 'virtual:gameplay-docs';
import {
  DOCS_DIR,
  GAMEPLAY_FILES,
  SCREENSHOT_EXT,
  SCREENSHOT_URL,
  SCREENSHOTS_DIR,
  renderGameplayDoc,
  screenshotRefs,
  stripAppSkip,
} from '../build/gameplayDocs';
import { RACE_IDS, SHIP_TYPE_IDS } from '@quadrant-reign/game-core';
import { renderRaceDocs, replaceRaceDocs } from '../build/raceDocs';

/** fmtPct trennt Zahl und „%“ mit einem geschützten Leerzeichen */
const NBSP = String.fromCharCode(160);

const source = (lang: keyof typeof GAMEPLAY_FILES) => readFileSync(join(DOCS_DIR, GAMEPLAY_FILES[lang]), 'utf8');
const headings = (md: string) => [...md.matchAll(/^#{1,6} /gm)].length;

describe('Spielanleitung im Spiel', () => {
  it('entfernt nur die Abschnitte für GitHub', () => {
    const md = 'A\n<!-- app:skip -->\nnur GitHub\n<!-- /app:skip -->\nB\n<!-- app:skip -->\nauch\n<!-- /app:skip -->\nC';
    expect(stripAppSkip(md)).toBe('A\nB\nC');
  });

  it('wandelt Markdown um und biegt Bildpfade auf den Build um', () => {
    const html = renderGameplayDoc(
      '# Titel\n\n![Bild](screenshots/de/01-start.webp)\n\n<img src="screenshots/de/12-x.webp" alt="x" width="300">\n\n| a | b |\n|---|---|\n| 1 | 2 |',
    );
    expect(html).toContain('<h1>Titel</h1>');
    expect(html).toContain(`<img loading="lazy" src="${SCREENSHOT_URL}de/01-start.webp" alt="Bild">`);
    expect(html).toContain(`<img loading="lazy" src="${SCREENSHOT_URL}de/12-x.webp"`);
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
    expect([...deRefs, ...enRefs].every((r) => r.endsWith(SCREENSHOT_EXT))).toBe(true);
  });

  it('Screenshots liegen nur als WebP vor (kleines Repo; npm run screenshots schreibt WebP)', () => {
    const files = readdirSync(SCREENSHOTS_DIR, { recursive: true, encoding: 'utf8' }).filter((f) => /\.\w+$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((f) => !f.endsWith(SCREENSHOT_EXT))).toEqual([]);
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

  it('Rassen und Schiffe sind auf dem Stand der Konstanten (sonst: npm run docs)', () => {
    for (const lang of ['de', 'en'] as const) {
      const md = source(lang);
      expect(md, GAMEPLAY_FILES[lang]).toContain(renderRaceDocs(lang));
      expect(replaceRaceDocs(md, lang)).toBe(md);
    }
    expect(() => replaceRaceDocs('ohne Markierungen', 'de')).toThrow();
  });

  it('Rassen-Abschnitt: je Rasse ihre Schiffe als Kartentabelle, Werte mit Rassenbonus', () => {
    const de = renderRaceDocs('de');
    expect(de.match(/^### /gm)).toHaveLength(RACE_IDS.length);
    expect(de.match(/<table class="data race-ships">/g)).toHaveLength(RACE_IDS.length);
    expect(de.match(/<tr><td>/g)).toHaveLength(SHIP_TYPE_IDS.length);
    expect(de).toContain(`**Boni:** −15${NBSP}% Quadranten-Kosten, +15${NBSP}% Schiffskapazität, −5 Ticks Bauzeit Einrichtungen und Quadranten, +15${NBSP}% Recycling zerstörter Schiffe`);
    expect(de).toContain(`**Boni:** −30${NBSP}% Kampfverluste, +20${NBSP}% eroberte Quadranten, −10 Ticks Flugzeit`);
    // Klauenjäger: Angriff 54 (Rassenbonus seit Phase 75 im Schiffswert, keine Klammer); Tech-Kollektiv: Sprengdrohne 1.000 Credits − 15 %; Sylphen: Schiffe 20 − 9 Ticks
    expect(de).toContain('<td>Klauenjäger</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">54</td>');
    expect(de).toContain('<tr><td>Sprengdrohne</td><td data-label="Art">Kampf</td><td class="num" data-label="Angriff">30</td><td class="num" data-label="Verteidigung">0</td><td class="num" data-label="Credits">850 (1.000)</td>');
    expect(de).toMatch(/<tr><td>Böenjäger<\/td>.*data-label="Bauzeit">11 Ticks/);
    expect(de.split('\n').filter((l) => l.startsWith('**Geplant:** '))).toHaveLength(0); // Phase 89: keine geplanten Boni mehr
    expect(de).toContain(`**Boni:** −8 Ticks Flugzeit, +50${NBSP}% Verluste fremder Spione, 50${NBSP}% vernichtete Spionageaktionen des Ziels bei gewonnenem Angriff, 80${NBSP}% getarnte Angriffe`);
    expect(docs.de).toContain('<table class="data race-ships">');
  });
});
