# Phase 100: Server-Einstellungen im Admin-Bereich

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (Version 0.88.0; Wunsch Enrico)

## Ausgangslage
Alle Server-Einstellungen kamen aus Umgebungsvariablen (`apps/server/src/config.ts`, live in `/etc/quadrant-reign/env`) und galten nur ab dem Start. Schon die Tickdauer zu ändern hieß: env-Datei bearbeiten und Dienst neu starten.

## Ziel & Scope
- Admins ändern im Admin-Bereich („Server“, `#admin/server`) zur Laufzeit: `tickSeconds`, `maxPlayers`, `aiPerRace`, `chatHistory`, `chatRoomsPerPlayer`, `chatReportsPerHour`, `chatKeepDays`, `hostilityKeepDays`, `backupIntervalMinutes`, `backupKeep`, `seasonSampleTicks`.
- **Nicht** im Scope (bleibt Umgebungsvariable + Neustart): Port, Host, TLS, Dateipfade, Seed, `ALLOWED_ORIGINS`, `TRUST_PROXY`, Verbindungs-/Login-/Nachrichtenlimits, `ADMIN_ACCOUNTS`, Test-Schalter. Begründung: Sicherheitsgrenzen und Admin-Rechte sollen sich nicht aus dem Browser lockern lassen, falls ein Admin-Konto übernommen wird.

## Entscheidungen
- **Speicherung:** Umgebungsvariable = Standard; Änderungen als Überschreibung in `SETTINGS_FILE` (Standard `settings.json` neben `DATA_FILE`), JSON mit `format`, `overrides`, `history` (neueste 100). Atomar geschrieben (tmp + rename); unlesbare Datei wird beim Start nach `<Datei>.<Zeit>.bak` verschoben. Die Datei gehört zum Serverbetrieb und überdauert Seasons.
- **Grenzen:** `SETTING_RANGES` in `config.ts`, gilt für `readConfig` und für Änderungen (keine doppelten Zahlen).
- **Rechte/Protokoll:** `ADMIN_SETTINGS_QUERY`, `ADMIN_SETTING_SET` (`value: null` = Standard) mit `needs: 'admin'`; Antwort `ADMIN_RESULT`, danach `ADMIN_SETTINGS` an alle Admins. Protokollversion 43 → 44.
- **Verlauf:** eigener Verlauf in der Einstellungsdatei statt im Änderungsprotokoll der Spielleitung (das gehört zur Partie im Spielstand und erwartet ein Ziel-Imperium); zusätzlich Server-Log.
- **Tickdauer:** nächster Tick = letzter Tick + neue Dauer (sofort, wenn das schon vorbei ist); `TICK_TIMING` an alle Clients; `/health` rechnet mit der aktuellen Dauer. Der Spielstand merkt sich `tickChanged`, das Season-Archiv `tick_changed` (Schema 5); Season-Ansichten zeigen „(geändert)“, weil pro Season nur eine Tickdauer gespeichert wird.
- **KI je Rasse:** Erhöhen ergänzt sofort; Senken entfernt keine. **Spielerzahl:** gilt für neue Beitritte. **Sicherungen:** Zeitgeber neu, ohne Sofort-Sicherung; weniger behaltene Sets werden bei der nächsten Sicherung gelöscht.
- **Sicherungen (Enrico, 2026-12-12):** `settings.json` wird mitgesichert; `restore` spielt sie nur mit `--with-settings` zurück, damit ein altes Set die aktuellen Einstellungen nicht still zurückdreht (kombinierbar mit `--game-only`).
- **Kommandozeilen:** `season` und `backup` lesen die Überschreibungen nur (`withStoredSettings`).
- **Version:** in offene Version 0.88.0 eingearbeitet (nicht getaggt).

## Arbeitspakete
- [x] game-core: Typen, `SERVER_SETTING_KEYS`, Nachrichten, `parseClientMessage` + Tests
- [x] Server: `settings.ts`, Handler `handlers/settings.ts`, Zeitgeber/Grenzen in `server.ts`, Aufbewahrung/Sicherungen/Messpunkte in `main.ts`, `tickChanged` in Raum und Archiv
- [x] Unit-/Servertests (`settings.test.ts`, `server.test.ts`, `seasons.test.ts`, `handlers.test.ts`)
- [x] Web: `views/admin/AdminSettings.tsx`, Texte de/en, `TICK_TIMING` im Reducer, „(geändert)“ in Season-Ansichten
- [x] Browser-Tests: `admin.spec.ts` (chromium), `mobile.spec.ts` (mobile 360/412); Screenshots geprüft
- [x] CHANGELOG, Neuigkeiten (0.88.0)
- [x] Sicherung von `settings.json`, `restore --with-settings` (+ Test in `backup.test.ts`, README)

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Typecheck grün, `npx vitest run` 107 Dateien grün, Web-Build grün, Playwright `admin.spec.ts` (Server-Einstellungen, Season-Ende) chromium und `mobile.spec.ts` (Server-Einstellungen) mobile grün; `iphone` läuft nur auf GitHub (kein WebKit in der Cloud-Sitzung).

- 2026-12-12: Nachtrag Sicherung von `settings.json` und `restore --with-settings`; Typecheck und alle Unit-Tests grün.

## Offene Punkte
- Playwright-Konfiguration setzt je Testserver ein eigenes `SETTINGS_FILE`, sonst teilen sich beide Server `settings.json` im temporären Ordner.
