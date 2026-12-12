# Phase 97: Berichtsarchiv beendeter Seasons löschen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (Backlog D „Berichtsarchiv beendeter Seasons kleiner halten“, abgetrennt aus Phase 96; Version 0.88.0)

## Ausgangslage
`hostility.db` enthält das Angriffsprotokoll für die Spielleitung (`hostility`) und seit Phase 66 das Berichtsarchiv der Spieler (`reports`, jedes Ereignis als JSON je Empfänger). Seit Phase 69 nimmt `prune` beendete Seasons ganz aus, also bleiben ihre Berichte für immer (im Backlog stand fälschlich „90 Tage“). Abrufen kann sie niemand mehr: Berichte, Admin-Protokoll und Konto-Export lesen nur die laufende Partie. Am 2026-12-11 brachte einmaliges Löschen von Hand 54 MB → 6,3 MB.

## Ziel & Scope
- `npm run season -- end` löscht das Berichtsarchiv der beendeten Season und verkleinert die Datei (`VACUUM`).
- `--keep-reports` behält es; `npm run season -- drop-reports [matchId]` löscht es für schon beendete Seasons (ohne matchId: alle beendeten).
- **Nicht** im Scope: Angriffsprotokoll (`hostility`) und Chat beendeter Seasons (bleiben wie seit Phase 69), Fristen für die laufende Partie.

## Entscheidungen
- **Umfang (Enrico, 2026-12-12):** Variante „Berichte bei season end löschen“, das Angriffsprotokoll bleibt. Abgewogen gegen eine Frist `ENDED_SEASON_KEEP_DAYS` und gegen das Löschen von Berichten und Protokoll.
- **Nur bei gestopptem Server:** beide Befehle halten die Sperrdatei (wie `end`), weil `VACUUM` die Datenbank exklusiv braucht. `drop-reports` lehnt Partien ab, die nicht als beendet archiviert sind; die laufende ist damit nie betroffen.
- **Fehler beim Löschen** nach erfolgreichem `end`: Exit-Code 1 mit Hinweis, die Season ist trotzdem beendet; nachholen mit `drop-reports <matchId>`.
- `reports_progress` bleibt stehen (eine Zeile je Partie), damit ein wieder eingespielter alter Spielstand nichts doppelt archiviert.
- **Version:** in die offene Version 0.88.0 (ungetaggt, siehe Phase 96).

## Arbeitspakete
- [x] `HostilityStore`: `dropReports`, `reportCounts`, `compact`
- [x] `seasonCli.ts`: `end [--keep-reports]`, `drop-reports [matchId]`, gemeinsame Sperre `withLock`, Größe vorher/nachher
- [x] Unit-Tests: end löscht nur die eigene Season, Protokoll bleibt, Datei kleiner; `--keep-reports`; `drop-reports` (nicht beendet, Server läuft, alle beendeten, nichts mehr da)
- [x] README, `setup-server.sh` (Kommentar des Wrappers, Argumente gehen schon durch), Skill `server-ops`, CHANGELOG, Backlog

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Typecheck grün, Unit-Tests 1420/1420 (3 neue in `seasons.test.ts`); kein Web-Code geändert.

## Offene Punkte
- ~~Live-Server nach dem Deployment von 0.88.0: `drop-reports` ausführen~~ erledigt 2026-12-12: Dienst kurz gestoppt, Ausgabe „Keine Berichte beendeter Seasons im Archiv.“ (einzige beendete Season 038bfda7 aus 0.72.0 hatte keine); `hostility.db` bleibt bei 26 MB (laufende Season + Angriffsprotokoll), Dienst wieder aktiv.
