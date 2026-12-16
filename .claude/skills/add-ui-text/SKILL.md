---
name: add-ui-text
description: Add or change visible Quadrant Reign UI text the project way - always in every language under apps/web/src/i18n/<lang>/ (de, en, fr, es, pl, pt, tr, ru) at the same key path, never as literals in components or in game-core. Use whenever a component needs a new label, message, validation reason, race/ship/building/research name, or when the user asks to rename or reword UI text.
argument-hint: "<Bereich.schlüssel> [deutscher Text]"
---

# UI-Texte in allen Sprachen

## Regeln
- Jeder sichtbare Text steht in `apps/web/src/i18n/<sprache>/<bereich>.ts` für **jede** Sprache aus `LANGUAGES` (`i18n/i18n.ts`: de, en, fr, es, pl, pt = Portugiesisch Brasilien, tr, ru; seit Phase 141) unter demselben Pfad (Bereiche: `game, app, start, help, views, chat, admin, reports, news`; je Datei mehrere Top-Level-Abschnitte als `export const <abschnitt> = { … }`). `<sprache>.ts` setzt die Abschnitte zusammen; `de.ts` definiert den Typ `Messages`, die Abschnitte der übrigen Sprachen sind als `Messages['<abschnitt>']` typisiert – fehlt ein Schlüssel, schlägt der Typecheck fehl.
- Neuer Top-Level-Abschnitt: in allen Bereichsdateien anlegen und in jeder `<sprache>.ts` importieren und an derselben Stelle ins Objekt eintragen.
- **Keine Texte in `packages/game-core`**: dort nur IDs und Zahlen. Gründe aus `validateAction` sind Codes (z. B. `NOT_A_SPY_AGENT`), die Übersetzung steht unter `reasons`.
- Keine String-Literale für Anzeigetext in `.tsx` (auch nicht `aria-label`, `title`, `placeholder`). Ausnahmen nur für Zeichen wie `–`, `·`, Zahlenformatierung über `fmt…` aus i18n.
- Namen von Rassen, Einrichtungen, Schiffen, Forschungen: `races`, `buildings`, `ships`, `research` – ID aus game-core als Schlüssel.

## Vorgehen
1. Passenden Abschnitt finden (Top-Level-Schlüssel wie `common`, `galaxy`, `reports`, `reasons`, `events`, `calculator` …: `grep -rn "^export const" apps/web/src/i18n/de`), dann nur diese Bereichsdatei bzw. den Ausschnitt lesen. Vorhandene Texte wiederverwenden statt duplizieren (`grep` nach dem Wortlaut in beiden Dateien).
2. Schlüssel in **allen** Bereichsdateien (`de/…`, `en/…`, `fr/…`, `es/…`, `pl/…`, `pt/…`, `tr/…`, `ru/…`) an derselben Stelle einfügen. Platzhalter wie im Umfeld als Funktion: `spiesLost: (n: number) => \`${n} getötet\``; Pluralformen wie im Umfeld lösen, in Polnisch und Russisch mit `pluralizer` aus `i18n/plural.ts` (eins / wenige / viele). Türkisch: keine Endung direkt an einen Platzhalter hängen (Vokalharmonie), lieber „Ziel: ${name}“.
3. Stil:
   - Deutsch: Du-Form, kurze Sätze, typografische Anführungszeichen „…“, Gedankenstrich –.
   - Englisch: natürliches Englisch, keine Wort-für-Wort-Übersetzung; gleiche Information.
   - Übrige Sprachen: Anrede wie in der jeweiligen Datei (fr vous, es tú, pl ty, pt você, tr sen, ru вы), Spielbegriffe aus `<sprache>/game.ts` übernehmen; Namen von Rassen, Einrichtungen, Schiffen und Forschungen müssen je Sprache eindeutig bleiben (Bericht-Parser `game/reportText.ts`). Beschriftungen kurz halten (Smartphone 360 px).
   - Spielbegriffe konsistent mit vorhandenen Texten (z. B. Quadrant, Spionageangriff / spy attack).
4. Im Component über `const { m } = useI18n()` (aus `../i18n/I18nContext`) als `m.<bereich>.<schlüssel>` verwenden, wie die umliegenden Views.
5. Prüfen: `npm run typecheck`; gibt es Texttests (`apps/web/test/text.test.ts` u. a.) für den Bereich, ergänzen. Bestehende E2E-Tests suchen nach deutschen Texten – bei Umformulierungen `grep -rn "<alter Text>" apps/web/e2e` und mitziehen.

Für Neuigkeiten-Einträge (`newsEntries` in `i18n/<sprache>/newsEntries.ts`) stattdessen `/release` verwenden.
