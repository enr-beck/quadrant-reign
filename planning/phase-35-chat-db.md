# Phase 35: Chat in SQLite

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-07 (Version 0.35.0)

## Ziel & Scope
Der Chat einer Partie liegt bisher als Ringpuffer (`CHAT_HISTORY`, Standard 100) im Spielstand `game.json`. Er ist kein Teil von `game-core` und wird nur angehängt – das passt besser in eine eigene Datenbank wie Feedback und Angriffsprotokoll. Damit bleibt er länger erhalten (Grundlage für Suche, Melden und Moderation, Backlog E) und der Spielstand wird kleiner.

**In dieser Phase:**
- Eigene SQLite-Datenbank `CHAT_FILE` (Standard `data/chat.db`), je Nachricht mit Partie (`matchId`).
- Beim Beitritt weiterhin die letzten `CHAT_HISTORY` Nachrichten; Aufbewahrung `CHAT_KEEP_DAYS`.
- Der Chat steht nicht mehr im Spielstand; ein `chat`-Feld in älteren Spielständen wird beim Laden ignoriert.
- Sicherungen und `npm run backup -- restore` kennen `chat.db`.

**Nicht in dieser Phase:** ältere Nachrichten im Web nachladen, Suche, Melden, Moderationsansicht, Direktnachrichten. Das Protokoll zum Browser bleibt unverändert.

## Entscheidungen (vom User bestätigt am 2026-12-07)
- **Aufbewahrung:** `CHAT_KEEP_DAYS`, Standard 90 (wie `HOSTILITY_KEEP_DAYS`), `0` = unbegrenzt. Aufräumen beim Start und stündlich.
- **`restore --game-only`:** Der Chat bleibt (Kommunikation wie Feedback). Beim vollen Wiederherstellen wird `chat.db` mit zurückgespielt.
- **Gelöschte Konten:** Wie bisher verschwinden alle Nachrichten des Imperiums – jetzt alle in der Datenbank, nicht nur die letzten 100. Auch beim Abgleich gelöschter Konten beim Start (Phase 34).
- **Datenexport des Kontos:** enthält alle gespeicherten Nachrichten des Imperiums in dieser Partie.
- **Neue Partie** (alter Spielstand beiseitegelegt, neue `matchId`): beginnt mit leerem Chat; alte Nachrichten bleiben bis zum Ablauf der Aufbewahrung in der Datenbank.
- **Technik:** `ChatStore` (node:sqlite, Muster wie `FeedbackStore`/`HostilityStore`) ersetzt `ChatLog`; der `GameRoom` bekommt ihn über `RoomOptions` (ohne Angabe eine Datenbank im Speicher, für Tests) und liest/schreibt mit seiner `matchId`. Nachrichten-IDs vergibt SQLite (AUTOINCREMENT, steigen weiter monoton). `CHAT_HISTORY` 0 heißt wie bisher: kein Verlauf beim Beitritt.
- **Spielstand:** Format bleibt 2; `chat` wird nicht mehr geschrieben und beim Laden ignoriert. **Keine Übernahme des alten Chats** (Entscheidung des Users vom 2026-12-07): Die laufende Partie hatte 0 Chatnachrichten; eine zuerst gebaute einmalige Übernahme wurde vor dem Commit wieder entfernt. Folge: Wird ein Set von vor 0.35.0 zurückgespielt, fehlt dessen Chat – der Spielstand lädt normal.
- **Version:** 0.35.0. Protokoll bleibt 13.

## Arbeitspakete
- [x] AP1 – Server: `ChatStore` (Anlegen, letzte n, je Imperium, Löschen je Imperium, Aufräumen), Konfiguration `CHAT_FILE`/`CHAT_KEEP_DAYS`, Room und Server umstellen; altes `chat`-Feld im Spielstand ignorieren. Tests
- [x] AP2 – Sicherungen/Wiederherstellen mit `chat.db` (nicht bei `--game-only`), Playwright-Testserver mit temporärem `CHAT_FILE`. Tests
- [x] AP3 – Probelauf mit echtem Server
- [x] AP4 – README, Version 0.35.0, Changelog, Neuigkeiten, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-07 | Phase angelegt, Entscheidungen bestätigt | – | – |
| 2026-12-07 | AP1 `ChatStore`, Room/Server/Konfiguration, Übernahme aus `game.json` | ✅ | ✅ Server 156 (chat.test neu: 10) |
| 2026-12-07 | Übernahme behält die alten Nachrichten-IDs (gelesen-Markierung im Client) | ✅ | ✅ Server 157 |
| 2026-12-07 | AP2 Sicherungen/Wiederherstellen mit `chat.db`, Testserver mit temporärem `CHAT_FILE` | ✅ | ✅ Server 156 |
| 2026-12-07 | AP3 Probelauf (Port 8791, temporäre Dateien) | – | ✅ |
| 2026-12-07 | AP4 README, Version 0.35.0, CHANGELOG, Neuigkeiten, plan.md | ✅ | ✅ game-core 392, Server 157, Web 194; e2e 114; Build ✅ |
| 2026-12-07 | Einmalige Übernahme des alten Chats entfernt (laufende Partie ohne Chat); Test: alter Spielstand mit `chat` lädt, Feld wird ignoriert | ✅ | ✅ Server 154 |

## Implementierungsnotizen
- **Probelauf** (noch mit der später entfernten Übernahme): Chat aus einem Spielstand im alten Format landete in `chat.db`, `game.json` danach ohne `chat`, Neustart ohne doppelte Übernahme; `npm run backup` sichert `chat.db` mit.
- Der Room bekommt den `ChatStore` über `RoomOptions.chat`; ohne Angabe öffnet er eine Datenbank im Speicher. So brauchen die bestehenden Room- und Server-Tests keine Dateien.
- Wie beim Angriffsprotokoll: Tests, die `readConfig` ohne `CHAT_FILE` nutzen, würden die echte `data/chat.db` lesen – Backup-Tests und Playwright-Testserver setzen deshalb eine temporäre Datei.

## Offene Punkte
- Ältere Nachrichten im Web nachladen, Suche, Melden/Moderation (Backlog E) – die Daten liegen jetzt dafür bereit.
