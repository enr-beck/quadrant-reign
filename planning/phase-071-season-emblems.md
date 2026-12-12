# Phase 71: Wappen im Season-Archiv

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-11 (Version 0.71.0) (Backlog D „Wappen im Season-Archiv“ und „Server-Monitor läuft zu selten“, User 2026-12-11)

## Ausgangslage
- Die Abschlussrangliste im Season-Archiv (`standings` in `apps/server/src/seasons.ts`, Phase 69) speichert Name und Rasse, aber nicht das Imperiums-Wappen (Phase 67). Es steckt nur im archivierten rohen `game.json`. Endet die laufende Season ohne diese Änderung, fehlen die Wappen in ihrer Rangliste.
- `.github/workflows/monitor.yml` steht auf `*/15`, lief seit der Einrichtung (2026-12-10 21:49) aber nur einmal per Zeitplan (2026-12-11 10:46).

## Ziel & Scope
- Spalte `emblem` (JSON) in `standings`, Schema-Version 1 → 2 mit Migration (`ALTER TABLE`).
- `Standing` und `SeasonStanding` (Protokoll) bekommen `emblem: Emblem | null`; ältere Zeilen ohne Wappen liefern `null`.
- Admin-Ansicht „Seasons“: Wappen vor dem Namen in der Abschlussrangliste.
- Monitor-Zeitplan auf krumme Minuten (`7,22,37,52 * * * *`), ein paar Tage beobachten.
- **Nicht** im Scope: Nachtragen aus alten rohen Spielständen (bisher ist keine Season beendet; ein erneutes `npm run season -- archive` schreibt die Rangliste der laufenden Partie samt Wappen neu), Hall of Fame für Spieler, externer Uptime-Dienst.

## Entscheidungen
- **Speicherform:** JSON-Text wie `research`/`stats`; beim Lesen mit `parseEmblem` + `isValidEmblem` geprüft, sonst `null`.
- **Version:** Minor 0.71.0, weil Server und Season-Datenbank betroffen; Protokollversion bleibt (nur ein zusätzliches Feld in der Admin-Antwort, ein älterer Client ignoriert es).

## Arbeitspakete
- [x] Server: Migration, `standingsFrom`, `archive`, `standings()`, `toSeasonStanding`
- [x] Protokoll: `SeasonStanding.emblem`
- [x] Unit-Tests: Wappen wird archiviert und gelesen; Migration einer Datenbank mit Schema 1 behält alte Zeilen (`emblem` null)
- [x] Web: Wappen in der Abschlussrangliste der Admin-Seasonansicht
- [x] Monitor-Cron auf krumme Minuten
- [x] Version 0.71.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-11: Phase angelegt.
- 2026-12-11: Umgesetzt. Spalte `emblem` (Schema 2, `ALTER TABLE`), `Standing`/`SeasonStanding.emblem`, Wappen in der Admin-Rangliste, Monitor auf `7,22,37,52 * * * *`. Typecheck ✅, Unit-Tests ✅ (game-core 688, server 205, web 300; neu: Archivieren mit Wappen, Migration von Schema 1), Web-Build ✅, E2E `admin.spec.ts` „Seasons“ (chromium) ✅ mit neuer Wappen-Prüfung, `mobile.spec.ts` „Seasons passen“ (mobile, iphone) ✅, Screenshot geprüft.
- 2026-12-11: Patch 0.71.1 (nur Client, Backlog C): Anteil je Gebäude an den Quadranten in der Kommandozentrale; Glückwunsch-Panel nach dem letzten Auftrag nur, solange `MISSION_COMPLETED` unter den letzten 10 Ereignissen steht. Typecheck ✅, Unit-Tests ✅ (688/205/302), Build ✅, E2E `game.spec.ts` „Gebäude-Icons in Kommandozentrale“ (chromium) ✅, `mobile.spec.ts` „Mehrere Aufträge und Statistik“ (mobile, iphone) ✅.

## Offene Punkte
- Monitor nach ein paar Tagen prüfen (`gh run list --workflow=monitor.yml`); läuft er weiter unzuverlässig, einen externen Uptime-Dienst einrichten.
