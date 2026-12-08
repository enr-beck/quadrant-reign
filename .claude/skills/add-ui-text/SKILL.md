---
name: add-ui-text
description: Add or change visible Quadrant Reign UI text the project way - always in both apps/web/src/i18n/de.ts and en.ts at the same key path, never as literals in components or in game-core. Use whenever a component needs a new label, message, validation reason, race/ship/building/research name, or when the user asks to rename or reword UI text.
argument-hint: "<Bereich.schlüssel> [deutscher Text]"
---

# UI-Texte in beiden Sprachen

## Regeln
- Jeder sichtbare Text steht in `apps/web/src/i18n/de.ts` **und** `apps/web/src/i18n/en.ts` unter demselben Pfad. `de.ts` definiert den Typ `Messages`; `en.ts` muss ihn vollständig erfüllen – fehlt ein Schlüssel, schlägt der Typecheck fehl.
- **Keine Texte in `packages/game-core`**: dort nur IDs und Zahlen. Gründe aus `validateAction` sind Codes (z. B. `NOT_A_SPY_AGENT`), die Übersetzung steht unter `reasons`.
- Keine String-Literale für Anzeigetext in `.tsx` (auch nicht `aria-label`, `title`, `placeholder`). Ausnahmen nur für Zeichen wie `–`, `·`, Zahlenformatierung über `fmt…` aus i18n.
- Namen von Rassen, Einrichtungen, Schiffen, Forschungen: `races`, `buildings`, `ships`, `research` – ID aus game-core als Schlüssel.

## Vorgehen
1. Passenden Bereich finden (Top-Level-Schlüssel wie `common`, `galaxy`, `reports`, `reasons`, `events`, `calculator` …: `grep -n "^  [a-zA-Z]*: {" apps/web/src/i18n/de.ts`). Vorhandene Texte wiederverwenden statt duplizieren (`grep` nach dem Wortlaut in beiden Dateien).
2. Schlüssel in **beiden** Dateien an derselben Stelle einfügen. Platzhalter wie im Umfeld als Funktion: `spiesLost: (n: number) => \`${n} getötet\``; Pluralformen wie im Umfeld lösen.
3. Stil:
   - Deutsch: Du-Form, kurze Sätze, typografische Anführungszeichen „…“, Gedankenstrich –.
   - Englisch: natürliches Englisch, keine Wort-für-Wort-Übersetzung; gleiche Information.
   - Spielbegriffe konsistent mit vorhandenen Texten (z. B. Quadrant, Spionageangriff / spy attack).
4. Im Component über `const { m } = useI18n()` (aus `../i18n/I18nContext`) als `m.<bereich>.<schlüssel>` verwenden, wie die umliegenden Views.
5. Prüfen: `npm run typecheck`; gibt es Texttests (`apps/web/test/text.test.ts` u. a.) für den Bereich, ergänzen. Bestehende E2E-Tests suchen nach deutschen Texten – bei Umformulierungen `grep -rn "<alter Text>" apps/web/e2e` und mitziehen.

Für Neuigkeiten-Einträge (`news.entries`) stattdessen `/release` verwenden.
