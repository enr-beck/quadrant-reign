# Phase 101: Große Dateien aufteilen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12, Version 0.88.0 (Wartung, Wunsch von Enrico)

## Ausgangslage
Vier Dateien sind so groß, dass Claude sie selbst mit `grep` + `offset` nur mühsam gezielt lesen kann: `packages/game-core/src/constants.ts` (~80 KB), `apps/web/e2e/game.spec.ts` (~134 KB, 67 Tests), `apps/web/e2e/mobile.spec.ts` (~64 KB) und `apps/server/test/server.test.ts` (~74 KB).

## Ziel & Scope
- Die vier Dateien nach Themen in kleinere Dateien aufteilen, damit künftig nur der betroffene Teil gelesen werden muss.
- **Keine Verhaltensänderung:** nur Code verschieben, keine Werte, Tests oder Imports im übrigen Code ändern.
- CLAUDE.md und die Skills `verify`, `new-view`, `balance-change`, `new-phase` auf die neuen Pfade umstellen.
- **Nicht** im Scope: Inhaltliche Änderungen an Tests oder Balancing.

## Entscheidungen
- **constants.ts:** bleibt Sammeldatei mit `export * from './constants/<teil>'`; Teildateien unter `packages/game-core/src/constants/`, Abhängigkeiten nur in eine Richtung, nicht exportierte Helfer bleiben dort, wo sie gebraucht werden.
- **Gegenproben:** Exportliste von `constants` vorher/nachher identisch; `playwright test --list` je Projekt (chromium, mobile, iphone) gleiche Titel; gleiche Testanzahl im Server-Workspace.
- **Version:** in offene Version 0.88.0 eingearbeitet (noch nicht getaggt), kein Tag; Protokollversion bleibt.

## Arbeitspakete
- [x] 1. `constants.ts` in Teildateien aufteilen (+ Exportvergleich, balance-change-Skill, CLAUDE.md)
- [x] 2. `e2e/game.spec.ts` nach Ansichten aufteilen, gemeinsame Helfer auslagern (+ `--list`-Vergleich)
- [x] 3. `e2e/mobile.spec.ts` aufteilen, WIDTHS-Filter und Parallelität in `playwright.config.ts` anpassen (+ `--list`-Vergleich)
- [x] 4. `apps/server/test/server.test.ts` nach Themen aufteilen (+ Testanzahl)
- [x] CLAUDE.md („Token sparen“, „Smartphone mitprüfen“) und Skills verify, new-view, balance-change, new-phase umstellen
- [x] CHANGELOG und Neuigkeiten in 0.88.0 ergänzen (`/release`)
- [x] Volle Prüfung: Typecheck, `npm test`, Web-Build, E2E auf GitHub

## Statuslog
- 2026-12-12: Phase angelegt (Branch `feature/claude-phase-101-split-large-files`), Aufteilungsplan für `constants.ts` Enrico vorgelegt.
- 2026-12-12: Schritt 1 fertig: `constants.ts` per Skript nach Zeilenbereichen in 13 Teildateien unter `constants/` aufgeteilt (general, races, buildings, ships, research, ids, combat-spy, missions, market, rules, ai, ai-profiles, limits); `constants.ts` nur noch `export *`. Gegenprobe: Exportliste (205 Namen) und SHA-1 aller Werte vorher/nachher identisch. Typecheck ✅, game-core 873/873 ✅. CLAUDE.md und Skills balance-change, verify, new-phase, architecture-check angepasst.
- 2026-12-12: Schritt 2 fertig: `e2e/game.spec.ts` (66 Tests) per Skript in `e2e/game/` aufgeteilt: start, buildings, research, missions, shipyard, app, market, stats, espionage, combat (je `mode: parallel` wie vorher) + `helpers.ts`. playwright.config/e2e.yml unverändert (testDir `./e2e` rekursiv, chromium ignoriert nur `mobile.spec.ts`, Sharding nach Tests). Gegenprobe `--list`: chromium 126, mobile 95, iphone 95, Titel identisch. Typecheck ✅ (auch `--noUnusedLocals` für e2e/game), `e2e/game/` chromium lokal 66/66 ✅.
- 2026-12-12: Schritt 3 fertig: `e2e/mobile.spec.ts` (47 Tests je Breite + Spielablauf) in `e2e/mobile/` aufgeteilt: start-nav, build, galaxy, reports, online, admin + `helpers.ts` (WIDTHS, Layoutprüfung, Screenshots, neu `forEachWidth()` mit der bisherigen Schleife aus describe/use/skip). `playwright.config.ts`: `testMatch`/`testIgnore` auf den Ordner `e2e/mobile/` umgestellt, grepInvert der Breiten unverändert; jede Datei behält `mode: parallel`, die Admin-Tests bleiben zusammen in `mobile/admin.spec.ts` (Port 8789 wie bisher parallel geteilt). Gegenprobe: `--list` chromium 126, mobile 95, iphone 95, Titel identisch; Code der Tests zeilenweise (ohne Einrückung) identisch. Lokal `mobile` 95/95 ✅ (iphone nur auf GitHub).
- 2026-12-12: Schritt 4 fertig: `apps/server/test/server.test.ts` (64 Tests) in `test/server/` aufgeteilt: connection (Verbindung + Schutzmaßnahmen), chat, accounts (Konten + Kontoverwaltung), feedback-reports, admin (Admin, Details, Angriffsprotokoll, Server-Einstellungen), seasons (Admin-Seasons, Season-Ende) + `helpers.ts` (Client, start/connect, `closeAll` statt globalem afterEach, `resetSaves`/`stopServer`, weil importierte Variablen nicht zuweisbar sind; Zertifikat-Pfad `../fixtures`). Gegenprobe `vitest list`: 64 Titel identisch; Typecheck ✅ (auch `--noUnusedLocals`), `vitest run test/server` 64/64 ✅.
- 2026-12-12: CLAUDE.md („Token sparen“, „Smartphone mitprüfen“), Skills verify, new-view, balance-change, new-phase und `learnings.md` auf die neuen Pfade umgestellt; CHANGELOG 0.88.0 ergänzt, `published` in `news.ts` nachgezogen. Kein Neuigkeiten-Eintrag für Spieler, weil nichts sichtbar ändert (wie Phase 94). Volle Prüfung: Typecheck ✅, `npm test` 112 Dateien / 1.438 Tests ✅, Web-Build ✅; E2E komplett auf GitHub.
- 2026-12-12: CI und volle E2E-Suite auf dem Branch grün (chromium 2 Shards, mobile, iphone 2 Shards), PR #23 bereit zum Mergen.
- 2026-12-12: CI und E2E auf `master` für 0373bd1 grün (chromium, mobile, iphone); Tag v0.88.0 gesetzt (enthält Phasen 94–101), Server, Pages und Release erfolgreich (/health: 0.88.0, Protokoll 44, Tick 1279).

## Offene Punkte
- (keine)
