---
name: architecture-check
description: Scan the Quadrant Reign code (or only the current diff) for violations of the strict architecture rules in CLAUDE.md - Math.random/DOM/React/Node imports in game-core, display text in game-core, game rules or balancing numbers in apps/web, hard-coded colors outside :root, full GameState sent to clients, missing validateAction, missing data-label. Use before committing or releasing, or when the user asks for an architecture or rule check.
argument-hint: "[diff|all]"
---

# Architektur-Check

Umfang: `$ARGUMENTS` – `diff` (Standard: `git diff HEAD` plus neue, unversionierte Dateien) oder `all` (ganzes Repo). Bei `diff` nur Treffer in geänderten Zeilen melden.

## Prüfungen (mit Grep-Werkzeug, Testdateien gesondert bewerten)

| # | Regel | Suche |
|---|---|---|
| 1 | Kein `Math.random` in game-core | `Math\.random` in `packages/game-core/src` |
| 2 | Keine React/DOM/Node/Netz-Imports in game-core | `from ['"](react|node:|fs|path|ws|http)` und `\b(window|document|localStorage|process)\.` in `packages/game-core/src` |
| 3 | Keine Anzeigetexte in game-core | String-Literale mit Leerzeichen/Umlauten in `packages/game-core/src` (außer Kommentaren, IDs, Fehlercodes) |
| 4 | Keine Mutation des States | `state\.[a-zA-Z.\[\]]+\s*=[^=]` / `\.push\(` auf State-Objekten in `applyAction`/`advanceTick`-Pfaden – Treffer im Kontext prüfen |
| 5 | Keine Magic Numbers in game-core außerhalb `constants.ts` und `constants/` | Zahlen ≠ 0/1/-1/2/100 in Reducern, Kampf, Spionage, KI – im Kontext prüfen |
| 6 | Keine Spielregeln/Balancing im Web | Formeln oder Zahlen zu Kosten, Boni, Bauzeiten in `apps/web/src` (statt Import aus game-core) |
| 7 | Keine Texte im Web außerhalb i18n | JSX-Text bzw. `aria-label=`/`title=`/`placeholder=` mit Literal in `apps/web/src/**/*.tsx` |
| 8 | Farben nur über Theme | `#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(` in `apps/web/src/styles.css` außerhalb des `:root`-Blocks und in `.tsx` |
| 9 | Server sendet nur `getPlayerView` | `send`/`broadcast` mit `state` statt View in `apps/server/src` |
| 10 | Jede Aktion validiert | `applyAction(` ohne vorheriges `validateAction(` im selben Pfad (Server, Web-Store, KI) |
| 11 | `data-label` in Tabellen | `<td` ohne `data-label` in Komponenten mit `className="data"` |
| 12 | Keine Klartext-Tokens | Tokens/Passwörter ohne Hash in `apps/server/src` speichern |

## Ergebnis
Pro Treffer: Regel-Nr., `datei:zeile`, kurze Begründung, Vorschlag. Falsch-Positive (Kommentare, Tests, IDs) nicht melden. Am Ende: „N Verstöße, M fraglich“ oder „keine Verstöße“. Nichts automatisch ändern – erst nach Rückfrage beheben.
