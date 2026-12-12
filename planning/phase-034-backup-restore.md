# Phase 34: Sicherung wiederherstellen (Kommandozeile)

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-07 (Version 0.34.0)

## Ziel & Scope
Seit Phase 29 legt der Server Sicherungssets an (automatisch und mit `npm run backup`). Zurückspielen ging bisher nur von Hand: Server stoppen, Dateien kopieren, `-wal`/`-shm` löschen, starten. Das ist fehleranfällig, gerade unter Zeitdruck nach einem kaputten Spielstand. Ein Kommando soll das sicher erledigen.

**In dieser Phase:**
- `npm run backup -- restore <name>`: ein Sicherungsset aus `BACKUP_DIR` zurückspielen, nur bei gestopptem Server.
- `npm run backup -- restore latest` als Kurzform für das neueste Set.
- Vor dem Zurückspielen automatisch eine Sicherung des aktuellen Stands, damit das Wiederherstellen selbst rückgängig gemacht werden kann.
- Erkennen, ob der Server läuft (Sperrdatei), damit nicht unter einem laufenden Server Dateien ausgetauscht werden.

**Nicht in dieser Phase:** Wiederherstellen über die Admin-Ansicht oder bei laufendem Server, Sicherungen an einen anderen Ort, Spielstände im Einzelspiel (Browser).

## Entscheidungen (vom User bestätigt am 2026-12-07)
- **Server läuft?** Der Server legt beim Start eine Sperrdatei neben `DATA_FILE` an (`<DATA_FILE>.lock` mit PID, Rolle, Port und Startzeit) und entfernt sie beim Beenden (`process.on('exit')`). Ein zweiter Server mit demselben `DATA_FILE` startet dann ebenfalls nicht.
  - Die Datei wird exklusiv erzeugt (`wx`), zwei gleichzeitig startende Prozesse gewinnen nicht beide.
  - Bleibt sie nach einem Absturz liegen, gilt sie als verwaist, wenn der Prozess mit der PID nicht mehr existiert (`process.kill(pid, 0)`, `EPERM` zählt als laufend); dann wird sie ersetzt. Unlesbare Sperrdateien zählen als frei.
  - `restore` hält während des Zurückspielens selbst die Sperre (Rolle `restore`), damit in der Zeit kein Server startet. Kein `--force`.
- **Umfang:** standardmäßig das ganze Set (`game.json`, `accounts.db`, `feedback.db`, `hostility.db`) – nur so passt alles zueinander.
  - Option `--game-only`: nur `game.json` und `hostility.db`; Konten und Feedback bleiben aktuell.
  - Die Zuordnung Konto → Imperium steht im Spielstand (`players[].accountId`). Konten, die nach der Sicherung angelegt wurden, haben im alten Spielstand kein Imperium und gründen beim Anmelden ein neues (normaler Ablauf).
  - Imperien von Konten, die seit der Sicherung gelöscht wurden, übernimmt beim Serverstart die KI (`GameRoom.releaseDeletedAccounts`, wie beim Löschen eines Kontos). Als gelöscht gilt ein Konto nur, wenn seine ID schon vergeben war (`sqlite_sequence`, AUTOINCREMENT vergibt keine ID zweimal) und es fehlt – eine leere oder ältere Kontendatenbank (falsche `ACCOUNTS_FILE`) nimmt so niemandem sein Imperium.
  - Dateien, die im Set fehlen, bleiben unverändert (mit Hinweis in der Ausgabe). Fehlt `game.json` im Set, bricht es ab.
- **Ablauf:**
  1. Set finden und prüfen: `game.json` mit `loadSnapshot` lesbar und passende Spielstandversion; Datenbanken lassen sich öffnen und bestehen `PRAGMA integrity_check`.
  2. Sicherung des aktuellen Stands als `<Zeit>-tick<N>-before-restore`. Die aktuellen Dateien werden ungeprüft gesichert, auch ein kaputter Spielstand (gerade dann wird oft zurückgespielt); Datenbanken über `VACUUM INTO`, bei Fehlern roh mit ihren WAL-Dateien.
  3. Alle Dateien neben die Ziele kopieren (`<Ziel>.restore-tmp`); bei einem Fehler werden die Kopien entfernt, nichts ist geändert.
  4. Erst dann je Datei: alte `-wal`/`-shm` entfernen, umbenennen, eventuelle WAL-Dateien aus dem Set mitkopieren. Schlägt hier etwas fehl, meldet `RestorePartialError` die schon ersetzten Dateien und die Vorher-Sicherung.
  5. Ausgabe: welches Set (Tick, Zeit), welche Dateien ersetzt, was fehlte, Name der Vorher-Sicherung und der Befehl zum Rückgängigmachen.
- **Vorher-Sicherungen** zählen nicht zur Rotation (`BACKUP_KEEP`) und bleiben, bis man sie von Hand löscht. `latest` überspringt sie (sonst würde ein zweites `restore latest` das erste rückgängig machen); `list` markiert sie.
- **Rückfrage:** keine. `restore` braucht einen Set-Namen oder `latest`; durch die Vorher-Sicherung ist es rückgängig zu machen, und es läuft auch in Skripten.
- **Angriffsprotokoll:** Der Abgleich beim Serverstart (Phase 33) entfernt Einträge aus Ticks, die es im Spielstand nicht mehr gibt, und ergänzt fehlende. `--game-only` spielt `hostility.db` trotzdem mit zurück, damit Einträge, die nur aus der Zeit nach der Sicherung stammen, sicher verschwinden.
- **Version:** 0.34.0. Kein Protokollwechsel (nur Server-Werkzeug), Protokoll bleibt 13; Server und Web von 0.33.0 bleiben kompatibel.

## Arbeitspakete
- [x] AP1 – Server: Sperrdatei beim Start/Beenden (`lock.ts`, `main.ts`), Erkennung verwaister Sperren; Start bricht ab, wenn ein anderer Server läuft. Abgleich gelöschter Konten beim Start (`releaseDeletedAccounts`, `AccountStore.wasDeleted`). Tests
- [x] AP2 – Server: `restoreBackup` und `findBackup` in `backup.ts` (Prüfen, Vorher-Sicherung, erst kopieren, dann ersetzen, WAL-Dateien); `restore` und `latest` in `backupCli.ts`. Tests: erfolgreiches Zurückspielen und Rückgängigmachen, Server läuft, verwaiste Sperre, unbekanntes Set, kaputtes Set, fehlende Datei im Set, `--game-only`, kaputter aktueller Spielstand, Rotation
- [x] AP3 – Probelauf mit echtem Server und temporären Dateien
- [x] AP4 – README (Abschnitt *Backups*), Version 0.34.0, Changelog, Neuigkeiten, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-07 | Phase angelegt; Entscheidungen bestätigt (ganzes Set + `--game-only`, Vorher-Sicherung ohne Rotation, keine Rückfrage) | – | – |
| 2026-12-07 | AP1 + AP2 `lock.ts`, `restoreBackup`, CLI, Abgleich gelöschter Konten | ✅ | ✅ Server 150 (17 neu: lock 7, backup 8, room 1, accounts 1) |
| 2026-12-07 | AP3 Probelauf (Port 8790, Tick 1 s, temporäre Dateien): siehe Notizen | – | ✅ |
| 2026-12-07 | AP4 README, Version 0.34.0, CHANGELOG, Neuigkeiten, plan.md | ✅ | ✅ game-core 392, Server 150, Web 194; e2e 114 (60 übersprungen); Build ✅ |

## Implementierungsnotizen
- **Probelauf:** Server gestartet (Sperrdatei mit PID und Port), bei Tick 25 `npm run backup` bei laufendem Server, weitergespielt bis Tick 60. Zweiter Server und `restore` brechen mit Hinweis auf den laufenden Server ab. Server hart beendet (`taskkill /F`, wie ein Absturz): Sperrdatei bleibt liegen, `restore latest` erkennt sie als verwaist, spielt Tick 25 zurück und sichert Tick 60 als `…-tick60-before-restore` (Datenbanken mit offenem WAL über `VACUUM INTO`). Neustart lädt Tick 25, `/health` meldet Tick 25.
- **Windows:** `taskkill` ohne `/F` erreicht einen Node-Prozess nicht als SIGINT; ein hart beendeter Server hinterlässt die Sperrdatei. Genau dafür gibt es die PID-Prüfung.
- **Playwright-Testserver** nutzen je Lauf ein eigenes `DATA_FILE` im Temp-Ordner; liegengebliebene Sperrdateien stören dort nicht.
- Der Test für falsche Aufrufe erwartete `restore` als unbekannten Befehl; angepasst an den neuen Aufruftext.

## Offene Punkte
- Vorher-Sicherungen werden nie automatisch gelöscht; bei häufigem Zurückspielen wächst `BACKUP_DIR`. Bei Bedarf ein eigenes Limit.
- Wiederherstellen aus der Admin-Ansicht (bei laufendem Server) bleibt bewusst außen vor.
