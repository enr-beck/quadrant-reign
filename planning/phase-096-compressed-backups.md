# Phase 96: Sicherungen gepackt ablegen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (Backlog D „Sicherungen gepackt ablegen“; Version 0.88.0, vorher offene Version 0.87.1)

## Ausgangslage
`backup.ts` legte jede Datei eines Sets ungepackt ab, je Set ~50 MB bei 48 aufbewahrten Sets (2026-12-11: 1,8 GB). Gemessen mit gzip: `hostility.db` 48 MB → 6,3 MB, `game.json` 2,1 MB → 0,2 MB (Faktor ~7).

## Ziel & Scope
- Jede Datei eines Sets gzip-gepackt ablegen (`<name>.gz`).
- `restore` und `list` lesen gepackte und alte, ungepackte Sets.
- Größe im Log und in der Ausgabe von `npm run backup` (gepackt und vorher).
- **Nicht** im Scope: Berichtsarchiv beendeter Seasons beim `season end` kürzen (bleibt als eigener Backlog-Punkt D), Aufbewahrung (`BACKUP_KEEP`) ändern.

## Entscheidungen
- **Format:** ein Ordner je Set wie bisher, Dateien einzeln gepackt (`game.json.gz`, `accounts.db.gz` …), kein tar. So bleibt eine einzelne Datei mit `gunzip -k`/`zcat` von Hand erreichbar, und `files` in `BackupInfo` nennt weiter die Namen ohne `.gz` (`restore` vergleicht dagegen).
- **Packen nach dem Schreiben:** Die Quellen (`VACUUM INTO`, Spielstand) schreiben wie bisher in den `.tmp`-Ordner, danach packt `createBackup` jede Datei dort (auch Roh-Kopien mit `-wal` in Vorher-Sets). Fehler beim Packen entfernen den Zwischenordner wie jeder andere Fehler.
- **Speicher begrenzt:** `gzipFile` packt in Abschnitten zu 16 MiB, jeder Abschnitt ein eigenes gzip-Glied (RFC 1952 erlaubt mehrere; `gunzip`, `zcat` und `zlib.gunzipSync` lesen sie als eine Datei). Kompressionsstufe Standard (6).
- **Laufzeit:** Packen läuft synchron wie schon `VACUUM INTO`; bei ~50 MB rund 1 s je Sicherung (stündlich). Die Dauer steht wie bisher im Log.
- **Wiederherstellen:** Alle Dateien werden zuerst entpackt neben die Ziele gelegt (`.restore-tmp`) und dort geprüft, erst dann wird der aktuelle Stand gesichert und umbenannt. Kaputte gzip-Datei → „lässt sich nicht entpacken“, nichts geändert. Entpackt wird im Speicher (nur Kommandozeile, Server gestoppt).
- **Alte Sets:** ungepackte Dateien werden kopiert wie bisher; `list` markiert solche Sets mit `[ungepackt]`. `createBackup(..., { compress: false })` nur für Tests.
- **Version:** Server-Änderung → Minor. Die offene, ungetaggte Version 0.87.1 wird zu 0.88.0 (wie 0.74.4 → 0.75.0); Protokoll und Spielstand unverändert. Erst ein Minor-Tag deployt den Server (`deploy-server.yml` auf `v*.*.0`).

## Arbeitspakete
- [x] `backup.ts`: `gzipFile`, `setFilePath`, Packen in `createBackup`, `compressed`/`rawBytes`, Entpacken und Prüfen beim Wiederherstellen
- [x] `backupCli.ts`: Größe gepackt/vorher, `[ungepackt]` in der Liste
- [x] Unit-Tests: gepacktes Set, Abschnitte und leere Datei, altes Set auflisten und zurückspielen, kaputte gzip-Datei
- [x] README (Backups), Backlog, CHANGELOG
- [x] Version 0.88.0 (aus 0.87.1), Neuigkeiten-Eintrag umbenannt (für Spieler nichts Neues)

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Typecheck grün, Unit-Tests 1417/1417 (Backup-Tests 22, davon 3 neu), Web-Build grün (nur Neuigkeiten-Version geändert, daher kein Browser-Test).

## Offene Punkte
- Nach dem Deployment: alte, ungepackte Sets rotieren in 48 Stunden von selbst heraus; Platz auf dem Server danach prüfen (`du -sh` auf `BACKUP_DIR`).
