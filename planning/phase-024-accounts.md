# Phase 24: Benutzerkonten (Stufe 1)

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen (0.24.0)

## Ziel & Scope
Online-Imperien gehören einem Konto statt einem Token im Browser. Wer sich mit Benutzername und Passwort anmeldet, spielt sein Imperium auf jedem Gerät weiter; der Verlust der Browserdaten kostet das Imperium nicht mehr.

**In dieser Phase (Stufe 1):**
- Registrieren, Anmelden, Abmelden, Sitzungen.
- Neue Imperien gehören immer einem Konto.
- Bestehende Token-Imperien lassen sich mit einem Konto verknüpfen.
- Admin-Rechte je Konto.

**Nicht in dieser Phase (spätere Stufen):** E-Mail, Passwort vergessen (bis dahin setzt der Betreiber ein Passwort zurück), Passwort ändern, Konto löschen und Datenexport (DSGVO), mehrere Partien je Konto, Spielstand in der Datenbank.

## Entscheidungen (mit dem User abgestimmt am 2026-12-06)
- **Anmeldung mit Benutzername und Passwort**, ohne E-Mail. So entstehen keine personenbezogenen Kontaktdaten und kein Mailversand.
  - Benutzername: 3–20 Zeichen aus Buchstaben, Ziffern, `_` und `-`, Unicode-normalisiert (NFC).
  - Eindeutig ohne Rücksicht auf Groß-/Kleinschreibung; angezeigt wird die Schreibweise der Registrierung.
  - Passwort: 8–200 Zeichen.
  - Die Grenzen stehen in `game-core/src/protocol.ts`, weil Web und Server sie teilen; sie sind keine Spielregel.
- **Speicherung in SQLite über `node:sqlite`** (in Node 24 eingebaut, keine zusätzliche Abhängigkeit):
  - Datei `ACCOUNTS_FILE` (Standard `data/accounts.db`).
  - Tabellen `accounts` (id, username, username_key, password_hash, created_at) und `sessions` (token_hash, account_id, created_at, expires_at).
  - Der Spielstand bleibt in `game.json`.
- **Passwörter:** scrypt aus `node:crypto` (N = 2¹⁵, r = 8, p = 1, 16 Byte Salz, 32 Byte Hash), gespeichert als `scrypt$N$r$p$salt$hash`.
  - Prüfung zeitkonstant.
  - Bei unbekanntem Benutzernamen wird trotzdem ein Hash gerechnet, damit die Antwortzeit nicht verrät, ob es den Namen gibt.
- **Sitzungen:**
  - Zufälliges Token (32 Byte), in der Datenbank nur als SHA-256-Hash gespeichert, wie die bisherigen Zugangs-Tokens.
  - Gültig `SESSION_DAYS` Tage (Standard 30). Jede Anmeldung mit der Sitzung verlängert sie.
  - Abmelden löscht die Sitzung auf dem Server.
  - Der Browser speichert die Sitzung statt des Imperiums-Tokens, nie das Passwort.
- **Verknüpfung mit dem Imperium:** `PlayerRecord` in `game.json` bekommt `accountId`.
  - Ein Konto hat ein Imperium je Partie.
  - Beim Verknüpfen eines Token-Imperiums wird dessen Token ungültig (`tokenHash: null`), danach gilt nur noch das Konto.
- **Übergang:**
  - Wer noch ein Token im Browser hat, kann wie bisher ohne Konto weiterspielen.
  - Nach der Anmeldung bietet der Startbildschirm an, das gespeicherte Imperium zu übernehmen.
  - Neue Imperien gibt es nur mit Konto (`ACCOUNT_REQUIRED`).
- **Protokoll 5:**
  - Neu: `AUTH { protocol, mode: 'login' | 'register', username, password }` bzw. `AUTH { protocol, mode: 'session', session }`.
  - Antwort `AUTH_OK { username, session, empireId, empireName }`.
  - `JOIN` nach der Anmeldung:
    - hat das Konto ein Imperium, wird es übernommen;
    - sonst verknüpft `token` ein bestehendes Imperium;
    - sonst legen Name und Rasse ein neues an.
  - `LOGOUT` löscht die Sitzung und beendet die Verbindung.
  - `WELCOME.token` entfällt für Konto-Imperien; neu ist `WELCOME.username`.
  - Neue Fehlercodes:
    - `INVALID_USERNAME`, `INVALID_PASSWORD`, `USERNAME_TAKEN`
    - `BAD_CREDENTIALS`, `SESSION_EXPIRED`, `AUTH_RATE_LIMITED`
    - `ACCOUNT_REQUIRED`, `ALREADY_LINKED`, `ALREADY_AUTHENTICATED`
- **Schutz** (Serverkonfiguration, `security.ts`):
  - Fehlgeschlagene Anmeldungen je IP und Stunde: `LOGIN_ATTEMPTS_PER_IP_PER_HOUR`, Standard 20.
  - Neue Konten je IP und Stunde: `ACCOUNTS_PER_IP_PER_HOUR`, Standard 5.
  - Während eine Anmeldung geprüft wird (scrypt läuft asynchron), lehnt die Verbindung weitere Nachrichten ab.
- **Admin je Konto:** `ADMIN_ACCOUNTS` (kommagetrennte Benutzernamen). `ADMIN_EMPIRES` gilt weiter.
- **Web:**
  - Online-Start mit „Anmelden“ / „Registrieren“ (Benutzername, Passwort, Server).
  - Nach der Anmeldung ohne Imperium: Imperium gründen (Name, Rasse) oder das im Browser gespeicherte Token-Imperium übernehmen.
  - Gespeicherte Sitzung: „Fortsetzen“ und „Abmelden“; im Spiel „Abmelden“ neben „Partie verlassen“.
- **Version:** 0.24.0.

## Arbeitspakete
- [x] AP1 – Protokoll 5 in game-core: Nachrichten, Fehlercodes, `normalizeUsername`, Passwortgrenzen; Tests
- [x] AP2 – Server: Datenbank (`accounts.ts`), Passwörter (`passwords.ts`), Sitzungen; Tests
- [x] AP3 – Server: Anmeldung im Protokoll, Konto-Imperien im Raum, Verknüpfen, Admin je Konto, Limits, Konfiguration; Tests
- [x] AP4 – Web: Zustand und Hook (Sitzung statt Token, Ablauf Anmelden → Imperium), Startbildschirm, Abmelden, Texte
- [x] AP5 – Tests: Reducer, Render, Browser (Registrieren, Anmelden auf zweitem Gerät, Abmelden, Fehler), Smartphone; Verknüpfen über Server-Tests (siehe Notizen)
- [x] AP6 – Version 0.24.0, Changelog, Neuigkeiten, Hilfe, README, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-06 | AP1 Protokoll 5 | ✅ | ✅ game-core 312 |
| 2026-12-06 | AP2/AP3 Server: Konten, Sitzungen, Anmeldung, Verknüpfen, Admin je Konto, Limits | ✅ | ✅ Server 81 (davon 7 in `accounts.test.ts`) |
| 2026-12-06 | AP4/AP5 Web: Hook, Startbildschirm, Abmelden; Reducer-, Render- und Browser-Tests | ✅ | ✅ Web 158; e2e 85 (Desktop, Pixel 7, iPhone 13); Build ✅ |
| 2026-12-06 | AP6 Version 0.24.0, Changelog, Neuigkeiten, README, Spielanleitung | ✅ | ✅ alle |

## Implementierungsnotizen
- **Dateien Server:** `accounts.ts` (`AccountStore` = SQL, `AuthService` = Regeln/Hashing), `passwords.ts` (scrypt), `room.ts` (`joinAccount`, `accountEmpire`; `PlayerRecord.tokenHash` darf `null` sein, Snapshot verlangt `tokenHash` oder `accountId`), `server.ts` (`handleAuth`, `handleLogout`, `isAdmin` über Imperium oder Konto).
- **Verbindungsablauf:** `AUTH` → `AUTH_OK` (mit `empireId` oder `null`) → `JOIN` (leer = eigenes Imperium, `token` = übernehmen, Name/Rasse = gründen) → `WELCOME`. Ohne Konto ist nur `JOIN` mit Token eines bestehenden Imperiums erlaubt (sonst `ACCOUNT_REQUIRED`). Während scrypt läuft, gibt es `AUTH_PENDING`.
- **Raum-`join` ohne Token** bleibt für Unit-Tests erhalten; der Server ruft ihn nur noch mit Token auf.
- **Web:** neue Phase `authenticated` (angemeldet, noch kein Imperium). Nach `AUTH_OK` ersetzt die Sitzung das Passwort in der gespeicherten Anfrage; das Passwort liegt nie im Zustand nach der Anmeldung und nie im `localStorage`. `OnlineRecord` hat `session`, `username`, `token` (nur Altbestand); das alte Format wird weiter gelesen.
- **Abmelden** bei geschlossener Verbindung: kurze eigene Verbindung (`AUTH session` → `LOGOUT`). Nach dem Abmelden im Spiel öffnet der Startbildschirm den Online-Reiter (`startOnline`).
- **Browser-Tests:** `e2e/online-helpers.ts` (`registerOnline`, eindeutige Benutzernamen). Beide Testserver bekommen eigene temporäre `ACCOUNTS_FILE` und hohe Kontolimits (playwright.config.ts). Ein Token-Imperium lässt sich über die Oberfläche nicht mehr anlegen, deshalb prüfen das Verknüpfen die Server-Tests (`server.test.ts`) und Render-Tests (Übernahme-Box), nicht Playwright.
- Der Text „Partie beitreten“ (`newGame.join`) entfällt.

## Offene Punkte
- `node:sqlite` gibt in Node 24 noch eine ExperimentalWarning aus; harmlos.
- Nach dem Update: Server neu starten (Protokoll 5). „Cap“ und „Test“ registrieren je ein Konto und übernehmen ihr Imperium im selben Browser. Admin dann mit `ADMIN_ACCOUNTS=<Benutzername von Cap>` (oder weiter `ADMIN_EMPIRES=empire-04`).
- ~~Stufe 2: Passwort ändern, Zurücksetzen durch den Betreiber (Kommandozeile), Konto löschen, Datenexport.~~ Erledigt in [Phase 26](phase-026-accounts-2.md).
