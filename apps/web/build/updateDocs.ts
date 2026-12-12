/** `npm run docs`: schreibt die erzeugten Abschnitte der Spielanleitung (Rassen und Schiffe) neu. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DOCS_DIR, GAMEPLAY_FILES } from './gameplayDocs';
import { replaceRaceDocs } from './raceDocs';
import { de } from '../src/i18n/de';
import { en } from '../src/i18n/en';
import { registerMessages } from '../src/i18n/i18n';

// Seit Phase 99 lädt die App Texte erst bei Bedarf; das Skript hinterlegt beide Sprachen vorab (wie test/setup.ts).
registerMessages('de', de);
registerMessages('en', en);

for (const lang of ['de', 'en'] as const) {
  const file = join(DOCS_DIR, GAMEPLAY_FILES[lang]);
  const before = readFileSync(file, 'utf8');
  const after = replaceRaceDocs(before, lang);
  if (after !== before) writeFileSync(file, after);
  console.log(`${GAMEPLAY_FILES[lang]}: ${after === before ? 'unchanged' : 'updated'}`);
}
