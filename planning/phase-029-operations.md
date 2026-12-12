# Phase 29: Betrieb absichern – Backups und Statusabfrage

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-06 (Version 0.29.0)

## Ziel & Scope
Bevor die ersten Tester kommen, soll ein kaputter Spielstand oder ein hängender Server nicht alle Spieler auf einmal treffen.

**In dieser Phase:**
- **Automatische Sicherungen** von `game.json`, `accounts.db` und `feedback.db` mit Rotation, dazu `npm run backup` (von Hand, auch bei laufendem Server).
- **Statusabfrage `GET /health`** für eine Überwachung von außen.
- **Speichern messen:** Dauer und Größe, Warnung bei langsamem Speichern.

**Nicht in dieser Phase:** automatisches Wiederherstellen (bleibt ein dokumentierter Handgriff bei gestopptem Server), Sicherung an einen anderen Ort (Cloud, zweiter Rechner), Metriken-Export (Prometheus o. ä.), verzögertes Speichern.

## Entscheidungen (vom User beauftragt am 2026-12-06: „setz punkt 1 als phase 29 um“)
- **Messung vorab:** 15 KI-Imperien bei Tick 1.100 (Verlauf 1.000 Ticks): Snapshot 1,3 MB, Speichern ≈ 5 ms, Tick ≈ 1,4 ms. Kein verzögertes Speichern nötig; der Server speichert weiter nach jeder Änderung. Messung und Warnung (`SAVE_WARN_MS`, Standard 250) zeigen, wenn sich das ändert.
- **Sicherungsset:** je Sicherung ein Ordner `<BACKUP_DIR>/<Zeit UTC>-tick<N>/` mit `game.json`, `accounts.db`, `feedback.db`. Erst in `<Name>.tmp` geschrieben, dann umbenannt – kein halbes Set.
  - `game.json` im Server aus dem Speicher (`room.snapshot()`), im Kommando als Kopie der Datei (vorher auf Lesbarkeit geprüft).
  - Datenbanken über SQLite `VACUUM INTO`: konsistente Kopie auch bei laufendem Server, ohne WAL-Dateien.
- **Wann:** beim Serverstart (vor jeder Änderung, z. B. nach einem Update) und dann alle `BACKUP_INTERVAL_MINUTES` (Standard 60; 0 = keine automatischen Sicherungen).
- **Rotation:** die neuesten `BACKUP_KEEP` Sets (Standard 48 = zwei Tage stündlich) bleiben. Gelöscht werden nur Ordner im eigenen Namensschema und liegengebliebene `.tmp`-Ordner – fremde Dateien (z. B. eine manuelle Sicherung) bleiben.
- **Ort:** `BACKUP_DIR`, Standard `backups/` neben `DATA_FILE` (also `data/backups`). Testserver mit temporärem `DATA_FILE` sichern so nie in den echten Ordner.
- **Fehler** beim Sichern werden geloggt und in `/health` gemeldet, beenden den Server aber nie.
- **`/health`:** `GET`/`HEAD`, JSON, `Cache-Control: no-store`. Inhalt: Status, Version, Protokoll, Tick, Sekunden seit dem letzten Tick, Tick-Intervall, Spieler, Verbindungen, Laufzeit, letzte Speicherung (Dauer, Größe), letzte Sicherung (Zeit, Erfolg). Keine Namen, keine IP-Adressen. Status `stalled` mit HTTP 503, wenn seit mehr als `HEALTH_STALL_TICKS` (Standard 3) Tick-Intervallen kein Tick lief. Alle anderen HTTP-Anfragen bleiben bei 426.
- **Wiederherstellen:** dokumentiert im README (Server stoppen, Dateien des Sets zurückkopieren, starten).
- **Version:** 0.29.0. Protokoll bleibt 9 (keine Änderung an Nachrichten), Server und Web bleiben kompatibel. Premium wird Phase 31 (Phase 30: große Zahlen abkürzen, Wunsch des Users während Phase 29).

## Arbeitspakete
- [x] AP1 – Server: Sicherungssets mit Rotation (`backup.ts`), `backupTo` in Konten- und Feedback-Speicher, Zeitplan im Server, `npm run backup`; Tests
- [x] AP2 – Server: `/health`, Messung beim Speichern, Konfiguration; Tests
- [x] AP3 – README (Sicherung, Wiederherstellung, Statusabfrage, Variablen), Playwright-Testserver ohne Sicherungen
- [x] AP4 – Version 0.29.0, Changelog, Neuigkeiten, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-06 | AP1 `backup.ts`, `backupCli.ts`, Zeitplan in `main.ts` | ✅ | ✅ Server (backup.test 11) |
| 2026-12-06 | AP2 `/health`, letzter erfolgreicher Tick, Speichermessung, Konfiguration | ✅ | ✅ Server 119 |
| 2026-12-06 | Probelauf mit echtem Server (Port 8790, temporäre Dateien): Startsicherung, `/health`, `npm run backup` bei laufendem Server | – | ✅ |
| 2026-12-06 | AP3 README, Playwright-Testserver mit `BACKUP_INTERVAL_MINUTES=0`; Layout-Prüfung in mobile.spec wartet auf stehendes Layout | ✅ | ✅ e2e 104, Build ✅ |
| 2026-12-06 | AP4 Version 0.29.0, CHANGELOG, Neuigkeiten, plan.md | ✅ | ✅ game-core 360, Server 119, Web 183 |

## Implementierungsnotizen
- **`backup.ts`:** `createBackup(dir, sources, {now, tick, keep})` schreibt in `<Name>.tmp`, benennt um, rotiert. Quellen: `snapshotSource` (Server, aus dem Speicher), `snapshotFileSource` (Kommando, Datei vorher mit `loadSnapshot` geprüft), `sqliteSource` (eigene Read-only-Verbindung, `VACUUM INTO ?`, fehlende Datei wird übersprungen). Gleicher Name → Zähler `-2`. `.tmp`-Ordner erst nach einer Stunde aufräumen (ein zweiter Prozess könnte gerade sichern).
- **`BackupService`** fängt Fehler, loggt sie und merkt den letzten Stand für `/health`.
- **`/health`:** `lastTickAt` wird nur nach erfolgreichem `room.tick()` gesetzt; `runTick` fängt Fehler ab und plant weiter, ein dauerhaft kaputter Tick fiele sonst nicht auf.
- **Browser-Tests:** `expectMobileLayout` wiederholt die Prüfung bis 5 s. Diagramme messen ihre Breite erst nach dem ersten Zeichnen; in CI und WebKit kam die Prüfung manchmal davor (zuerst beim neuen Rückkehr-Test, dann beim Update-Hinweis-Test).

## Offene Punkte
- Sicherungen zusätzlich an einen anderen Ort kopieren (anderer Rechner/Cloud) – erst, wenn der Server dauerhaft läuft.
