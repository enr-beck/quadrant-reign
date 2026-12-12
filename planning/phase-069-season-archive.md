# Phase 69: Season-Archiv

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-11 (Version 0.69.0; Backlog A „Seasons bzw. Spielende“ → „Season-Archiv in SQLite“, Vorbereitung des Resets der Live-Runde)

## Ausgangslage
Vor der nächsten Runde wird der Live-Server zurückgesetzt. Heute heißt das: Server stoppen, `game.json` entfernen, Server starten. Dabei gehen die Ergebnisse der Runde verloren (Abschlussrangliste, Rassen, Statistik, Forschungsstand). Chat und Angriffsprotokoll liegen zwar mit `match_id` in SQLite, werden aber nach `CHAT_KEEP_DAYS`/`HOSTILITY_KEEP_DAYS` (je 90 Tage) unabhängig von der Partie gelöscht. Der Verlauf je Imperium (`history`) reicht nur `EMPIRE_HISTORY_TICKS` (1.000) Ticks zurück; die Live-Runde steht bei Tick ~3.900.

Für die Rassen-Auswertung (Backlog B „Rassen-Auswertung … in der nächsten Season wiederholen“) braucht es die Werte der aktuellen Runde als Vergleich.

## Ziel & Scope
- Neue Datenbank `seasons.db` (`SEASONS_FILE`, Standard neben dem Spielstand) mit:
  - `seasons`: eine Zeile je archivierter Partie (matchId, Tick, Zeitpunkte, Tickzeit, Version, Zahl der Imperien/Menschen, Pfad der Rohdatei).
  - `standings`: Abschlussrangliste je Imperium (Platz, Punkte, Name, Rasse, KI/Mensch, accountId, Quadranten, Punkte aufgeteilt in Quadranten/Gebäude/Schiffe, Forschungsstand und `stats` als JSON).
  - `samples`: Verlauf je Imperium (Tick, Punkte, Platz, Quadranten, Credits, Titanium).
- Der Server schreibt alle `SEASON_SAMPLE_TICKS` (Standard 100) Ticks einen Messpunkt je Imperium in `samples` (ab sofort, also auch für den Rest der Live-Runde).
- Kommando `npm run season`:
  - `archive`: liest `game.json`, schreibt Season und Abschlussrangliste (wiederholbar, ersetzt den Stand derselben matchId), übernimmt die Messpunkte aus `history`, die noch fehlen, und kopiert die rohe `game.json` nach `<Ordner>/seasons/<matchId>.json`. Darf bei laufendem Server laufen (Zwischenstand).
  - `end`: nur bei gestopptem Server (Sperrdatei): `archive` als Abschluss (Season als beendet markiert), danach `game.json` beiseitelegen, damit der nächste Start eine neue Partie anlegt. Konten, Chat, Protokoll und Feedback bleiben.
  - `races [matchId]`: Rassen-Auswertung (je Rasse, KI und Menschen getrennt: Anzahl, Ø/bester Platz, Ø Punkte, Quadranten-/Gebäude-/Schiffspunkte, Angriffe/Verteidigungen gewonnen/verloren); ohne matchId die zuletzt archivierte Season.
  - `list`: archivierte Seasons.
- Chat und Angriffsprotokoll archivierter Seasons werden nicht mehr nach Ablauf der Frist gelöscht.
- `seasons.db` gehört in die Sicherungen (automatisch und `npm run backup`).
- **Nicht** im Scope: Spielende im Spiel (Endzeitpunkt, Siegbedingung, Anzeige für Spieler), Hall of Fame und „meine Seasons“ im Web, Erfolge. Protokoll und Spielstand bleiben unverändert.

## Entscheidungen
- **Umfang:** Archiv plus laufender Verlauf alle 100 Ticks (User, 2026-12-11).
- **Reset-Kommando:** `npm run season -- end` archiviert und legt `game.json` beiseite (User, 2026-12-11).
- **Rohdatei statt normalisiertem Spielstand:** Der volle Stand liegt nur als JSON-Datei vor (Backlog: kaum Nutzen, viel Aufwand).
- **Pfad:** Ohne `SEASONS_FILE` liegt `seasons.db` neben `DATA_FILE` (nicht relativ `data/`), weil die bestehende env-Datei auf dem Live-Server die Variable nicht kennt und das Archiv sonst im Release-Ordner landen würde. `setup-server.sh` schreibt `SEASONS_FILE` in neue Konfigurationen und installiert `quadrant-reign-season`.
- **Prune-Ausnahme:** nur für beendete Seasons (`end`), nicht für Zwischenstände, damit die laufende Partie normal aufräumt.
- **Punkte-Aufteilung:** aus game-core (`getEmpireScore` und die Faktoren `SCORE_PER_*`), keine eigene Formel im Server.
- **Version:** Minor 0.69.0, weil der Server betroffen ist; Protokollversion bleibt, Spielstand unverändert.

## Arbeitspakete
- [x] game-core: Punkte-Aufteilung (Quadranten/Gebäude/Schiffe) als exportierte Funktion neben `getEmpireScore`, mit Unit-Test
- [x] Server: `SeasonStore` (`seasons.ts`) mit Tabellen, `archive`, `addSamples`, `list`, `raceSummary`, `archivedMatchIds`
- [x] Server: Messpunkte alle `SEASON_SAMPLE_TICKS` Ticks (Konfiguration in `config.ts`)
- [x] Server: `prune` in `ChatStore`/`HostilityStore` lässt archivierte Partien aus
- [x] Server: `seasons.db` in den Sicherungen und beim Wiederherstellen
- [x] CLI `seasonCli.ts` (`archive`, `end`, `races`, `list`), Skript `season` in beiden `package.json`
- [x] Unit-Tests: Store, Kommandos (inkl. Sperrdatei bei `end`), Prune-Ausnahme, Messpunkte
- [x] Doku: Ablauf „Runde beenden und neu starten“ (Server-Betrieb, `server-ops`-Skill)
- [x] Version 0.69.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-11: Phase angelegt.
- 2026-12-11: Umgesetzt. `getEmpireScoreParts` (game-core), `SeasonStore` (`seasons.ts`), `seasonCli.ts` (archive/end/races/list), Messpunkte alle `SEASON_SAMPLE_TICKS` im Server (`main.ts`, über `onChange`), Prune-Ausnahme in Chat/Protokoll, `seasons.db` in Sicherung und Wiederherstellung, Sperrrolle `season`, Doku in README und `server-ops`-Skill. Typecheck grün; Unit-Tests game-core 687, Server 199, Web 298 grün. Kurzprobe mit erzeugter Partie (150 Ticks, 13 Imperien): archive, races, end, list laufen.

- 2026-12-11: Patch 0.69.1 (nur Client, Backlog C): Admin-Ansicht eines Imperiums auf Untertabs mit eigener Adresse verteilt, `routeHash` kodiert Segmente einzeln. Typecheck grün, Web-Unit-Tests grün, E2E admin.spec (chromium, 3 Tests) und Admin-Tests in mobile.spec (mobile, iphone, 8 Tests) grün; Screenshots Desktop und 360 px geprüft.

## Offene Punkte
- Live-Server: Wrapper `quadrant-reign-season` gibt es erst nach erneutem Lauf von `setup-server.sh`; bis dahin `node --import tsx src/seasonCli.ts …` mit geladener env (siehe `server-ops`-Skill). `SEASONS_FILE` muss in der bestehenden env nicht ergänzt werden (Standard neben `DATA_FILE`).
- Nach dem Deploy von 0.69.0: `archive` als Zwischenstand und `races` ansehen (Vergleichswert für Backlog B); zum Reset `end`.
- Messpunkte vor 0.69.0 fehlen für die Live-Runde, abgesehen von den letzten 1.000 Ticks aus dem Verlauf (werden beim Archivieren übernommen).
