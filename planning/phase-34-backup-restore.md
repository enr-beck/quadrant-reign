# Phase 34: Sicherung wiederherstellen (Kommandozeile)

> Übersicht: [plan.md](plan.md) · Stand: ⏳ geplant (Wunsch des Users vom 2026-12-07)

## Ziel & Scope
Seit Phase 29 legt der Server Sicherungssets an (automatisch und mit `npm run backup`). Zurückspielen geht bisher nur von Hand: Server stoppen, Dateien kopieren, `-wal`/`-shm` löschen, starten. Das ist fehleranfällig, gerade unter Zeitdruck nach einem kaputten Spielstand. Ein Kommando soll das sicher erledigen.

**In dieser Phase:**
- `npm run backup -- restore <name>`: ein Sicherungsset aus `BACKUP_DIR` zurückspielen, nur bei gestopptem Server.
- `npm run backup -- restore latest` als Kurzform für das neueste Set.
- Vor dem Zurückspielen automatisch eine Sicherung des aktuellen Stands, damit das Wiederherstellen selbst rückgängig gemacht werden kann.
- Erkennen, ob der Server läuft (Sperrdatei), damit nicht unter einem laufenden Server Dateien ausgetauscht werden.

**Nicht in dieser Phase:** Wiederherstellen über die Admin-Ansicht oder bei laufendem Server, Sicherungen an einen anderen Ort, Spielstände im Einzelspiel (Browser).

## Entscheidungen (Vorschläge, bei Beginn bestätigen)
- **Server läuft?** Der Server legt beim Start eine Sperrdatei neben `DATA_FILE` an (`<DATA_FILE>.lock` mit PID, Port und Startzeit) und entfernt sie beim sauberen Beenden. Ein zweiter Server mit demselben `DATA_FILE` startet dann ebenfalls nicht.
  - Bleibt die Datei nach einem Absturz liegen, gilt sie als verwaist, wenn der Prozess mit der PID nicht mehr existiert (`process.kill(pid, 0)`); dann wird sie ignoriert bzw. ersetzt.
  - `restore` bricht mit klarer Meldung ab, solange ein Server läuft. Kein `--force`.
- **Umfang:** standardmäßig das ganze Set (`game.json`, `accounts.db`, `feedback.db`, `hostility.db`) – nur so passt alles zueinander.
  - Option `--game-only`: nur `game.json` und `hostility.db`; Konten und Feedback bleiben aktuell (z. B. damit Passwortänderungen und neue Konten nach dem Sicherungszeitpunkt erhalten bleiben). Bei Beginn prüfen, wie der Server mit Konten umgeht, deren Imperium im zurückgespielten Spielstand fehlt (Konto ohne Imperium → neu gründen lassen?), und das testen.
  - Dateien, die im Set fehlen, bleiben unverändert (mit Hinweis in der Ausgabe).
- **Ablauf:**
  1. Set finden und prüfen: `game.json` mit `loadSnapshot` lesbar und passende Spielstandversion; Datenbanken lassen sich öffnen (`PRAGMA integrity_check`).
  2. Sicherung des aktuellen Stands (wie `npm run backup`, Name mit Zusatz `-before-restore`, zählt zur Rotation – oder nicht? bei Beginn entscheiden).
  3. Je Datei: in eine temporäre Datei neben dem Ziel kopieren, dann umbenennen. Zugehörige `-wal`/`-shm` des Ziels löschen.
  4. Ausgabe: welches Set, Tick und Zeit des Sets, welche Dateien ersetzt, Name der Vorher-Sicherung.
- **Rückfrage:** keine interaktive Abfrage (läuft auch in Skripten); ohne Set-Namen gibt es nur die Liste und eine Erklärung. Bei Beginn prüfen, ob eine Bestätigung per `--yes` sinnvoll ist.
- **Angriffsprotokoll:** Der Abgleich beim Serverstart (Phase 33) entfernt Einträge aus Ticks, die es im Spielstand nicht mehr gibt, und ergänzt fehlende. Bei `--game-only` ist das der Weg, `hostility.db` passend zu halten – eventuell muss sie dann gar nicht zurückgespielt werden.
- **Version:** 0.34.0. Kein Protokollwechsel (nur Server-Werkzeug), Server und Web von 0.33.0 bleiben kompatibel.

## Arbeitspakete
- [ ] AP1 – Server: Sperrdatei beim Start/Beenden (`main.ts`), Erkennung verwaister Sperren; Start bricht ab, wenn ein anderer Server läuft. Tests
- [ ] AP2 – Server: `restoreBackup(dir, name, targets, options)` in `backup.ts` (Prüfen, Vorher-Sicherung, atomar ersetzen, WAL-Dateien löschen); `restore` und `latest` in `backupCli.ts`. Tests: erfolgreiches Zurückspielen, Server läuft, unbekanntes Set, kaputtes Set, fehlende Datei im Set, `--game-only`
- [ ] AP3 – Probelauf mit echtem Server und temporären Dateien: spielen, sichern, weiterspielen, stoppen, zurückspielen, starten (Tick und Angriffsprotokoll passen)
- [ ] AP4 – README (Abschnitt *Backups*: Wiederherstellen per Kommando statt Handarbeit), Version 0.34.0, Changelog, Neuigkeiten, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-07 | Phase angelegt | – | – |

## Implementierungsnotizen
- `runBackupCommand` lehnt heute jedes andere Argument als `list` mit `USAGE` ab; ein Test prüft `restore` als falschen Aufruf und muss angepasst werden.

## Offene Punkte
- Umfang (`--game-only`) und Umgang mit Konten ohne Imperium bestätigen.
- Zählt die Vorher-Sicherung zur Rotation (`BACKUP_KEEP`)?
