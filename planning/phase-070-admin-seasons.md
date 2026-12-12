# Phase 70: Season-Tab in der Admin-Ansicht

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-11 (Version 0.70.0; Betreiber, Folge von Phase 69; Backlog A „Seasons bzw. Spielende“)

## Ausgangslage
Seit Phase 69 (0.69.0) archiviert der Server Seasons in `seasons.db` (`SeasonStore` in `apps/server/src/seasons.ts`: `list`, `get`, `standings`, `raceSummary`, `sampleCount`, Messpunkte alle `SEASON_SAMPLE_TICKS`). Ansehen lässt sich das nur per SSH mit `npm run season -- list|races|archive`. Die Admin-Ansicht im Web (Untertabs Imperien, Angriffe, Meldungen, Feedback, Protokoll) kennt keine Seasons.

## Ziel & Scope
Neuer Admin-Untertab **Seasons** (`#admin/seasons`):
1. **Laufende Season:** matchId, aktueller Tick, Tickzeit, Version, Imperien (KI/Menschen), Zahl der Messpunkte und letzter Messpunkt, Zeitpunkt des letzten Zwischenstands. Button **„Zwischenstand archivieren“** (entspricht `season -- archive`, darf bei laufendem Server laufen).
2. **Archiv-Liste:** alle archivierten Seasons (Zeitraum, Ticks, Imperien/Menschen, Version, beendet oder Zwischenstand); Klick öffnet die Details.
3. **Season-Details** (`#admin/seasons/<matchId>`): Abschlussrangliste (Platz, Name, Rasse, KI/Mensch, Punkte, Quadranten-/Gebäude-/Schiffspunkte, Quadranten), Rassen-Auswertung (wie `season -- races`, KI und Menschen getrennt) und Verlaufsdiagramm (Punkte der Top 10 über die Ticks aus den Messpunkten).

- **Nicht** im Scope: Season beenden/Reset aus dem Web (`end` braucht den gestoppten Server, bleibt CLI), Spielende im Spiel (Endzeitpunkt, Countdown, Siegbedingung), Vergleich laufende ↔ archivierte Season, CSV-/`game.json`-Export, Hall of Fame und „meine Seasons“ für Spieler.

## Entscheidungen
- **Umfang:** Punkte 1–3 aus dem Vorschlag, Vergleich und Export später (User, 2026-12-11).
- **Nur lesen plus Zwischenstand:** Einzige schreibende Aktion ist „Zwischenstand archivieren“; sie läuft im Server mit dem Spielstand im Speicher (kein Lesen von `game.json`), ersetzt wie im CLI den Stand derselben matchId und bleibt als Zwischenstand (nicht beendet) markiert.
- **Daten nur auf Anfrage:** Liste und Details werden per Anfrage/Antwort geladen (wie `ADMIN_HOSTILE_QUERY`), nicht mit `ADMIN_STATE` mitgeschickt.
- **Messpunkte ausdünnen:** Der Server schickt je Imperium höchstens eine feste Zahl Messpunkte (Betriebsgrenze in `config.ts`/Server, kein Balancing) und nur für die Top 10 der Rangliste.
- **Laufende Season live:** Die Details der laufenden Partie kommen aus dem Spielstand im Speicher (aktuelle Rangliste und Rassen-Auswertung, `summarizeRaces` aus `seasons.ts`), auch ohne Zwischenstand; Verlauf aus den Messpunkten.
- **Kein Startzeitpunkt/keine Laufzeit:** Der Spielstand kennt keinen Startzeitpunkt; angezeigt werden Tick und Tickzeit.
- **Kein Eintrag im Admin-Protokoll:** Das Admin-Protokoll gilt Änderungen an Imperien (Felder je Ziel); das Archivieren steht im Serverlog mit Konto.
- **Betriebsgrenzen:** `SEASON_SERIES_TOP` = 10 Imperien, `SEASON_SERIES_MAX_POINTS` = 200 Messpunkte je Imperium (`seasonAdmin.ts`), `MAX_MATCH_ID_LENGTH` = 64 im Protokoll.
- **Version:** Minor 0.70.0, weil Server und Protokoll betroffen sind; Protokollversion steigt nur, falls bestehende Nachrichten sich ändern (neue Nachrichten allein: bleibt). Spielstand unverändert.

## Arbeitspakete
- [x] Protokoll (`protocol.ts`): `ADMIN_SEASONS_QUERY` → `ADMIN_SEASONS` (laufende Season + Liste), `ADMIN_SEASON_QUERY {matchId}` → `ADMIN_SEASON` (Info, Rangliste, Rassen-Auswertung, ausgedünnte Messpunkte), `ADMIN_SEASON_ARCHIVE` → Ergebnis; Parser mit Prüfung, Typen der Antworten in game-core
- [x] Server: `SeasonStore` um Abfrage der Messpunkte (ausgedünnt, Top N) und Zeitpunkt des letzten Zwischenstands ergänzen; Handler mit Admin-Prüfung; Archivieren aus dem Spielstand im Speicher (neues Modul `seasonAdmin.ts`, `rawDirFor` nach `seasons.ts`), Log-Zeile im Server
- [x] Server-Tests: Nicht-Admin abgelehnt, Liste/Details/unbekannte matchId, Ausdünnung, Zwischenstand archivieren (wiederholbar, nicht beendet)
- [x] Web: Untertab `seasons` in `Admin.tsx` (Adresse `#admin/seasons`, `#admin/seasons/<matchId>`), Übersicht, Liste, Details mit Tabellen (`data-label`) und `LineChart`; Texte in `de.ts`/`en.ts`
- [x] Browser-Test `admin.spec.ts` (Liste, Details, Zwischenstand) und Admin-Tests in `mobile.spec.ts`; Screenshots Desktop und 360 px prüfen
- [x] Doku: README/`server-ops`-Skill (Season im Web ansehen)
- [x] Version 0.70.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-11: Phase angelegt.
- 2026-12-11: Protokoll und Server umgesetzt. `PROTOCOL_VERSION` 32 → 33; neue Typen `SeasonSummary`, `CurrentSeason`, `SeasonStanding`, `SeasonRaceSummary`, `SeasonSeries`; Nachrichten `ADMIN_SEASONS_QUERY`/`ADMIN_SEASONS`, `ADMIN_SEASON_QUERY`/`ADMIN_SEASON`, `ADMIN_SEASON_ARCHIVE`/`ADMIN_SEASON_ARCHIVED`. `SeasonStore`: `lastSampleTick`, `series` (ausgedünnt mit `thinSamples`), `summarizeRaces` ausgelagert. Web-Client: Zustand und `AdminApi.seasons` (noch ohne Ansicht). Typecheck grün; Unit-Tests game-core 688, Server 203 grün.
- 2026-12-11: Web umgesetzt: `AdminSeasons.tsx` (Übersicht, Archiv, Details mit Rangliste, Rassen-Auswertung und Verlauf), `LineChart` mit `sampleTicks`, Texte in `de.ts`/`en.ts`. Admin-Testserver in `playwright.config.ts` mit eigenem `SEASONS_FILE` und `SEASON_SAMPLE_TICKS=1`. README, `server-ops`-Skill, Version 0.70.0 (CHANGELOG, Neuigkeiten). Typecheck grün; Unit-Tests game-core 688, Server 203, Web 300 grün; E2E admin.spec „Seasons“ (chromium) und mobile.spec „Seasons passen“ (mobile, iphone, 4 Tests) grün; Screenshots Desktop und 360 px geprüft.

## Offene Punkte
- Später (Backlog): Vergleich laufende ↔ archivierte Season je Rasse, CSV-Export, Season beenden mit geplantem Endzeitpunkt.
