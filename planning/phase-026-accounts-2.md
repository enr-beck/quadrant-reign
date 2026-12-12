# Phase 26: Benutzerkonten (Stufe 2)

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen (0.26.0) · Vorgänger: [phase-024-accounts.md](phase-024-accounts.md)

## Ziel & Scope
Spieler verwalten ihr Konto selbst, und der Betreiber kann bei vergessenem Passwort helfen. Dazu gehören die Datenschutzrechte auf Auskunft und Löschung (DSGVO).

**In dieser Phase:**
- Passwort ändern.
- Zurücksetzen durch den Betreiber (Kommandozeile), weil es keine E-Mail gibt.
- Datenexport des eigenen Kontos.
- Konto löschen.

**Nicht in dieser Phase:** E-Mail und „Passwort vergessen“ per Mail, Übersicht und gezieltes Abmelden einzelner Geräte, Konto löschen ohne Imperium vom Startbildschirm aus, Löschen durch den Betreiber.

## Entscheidungen
- **Konto löschen → die KI übernimmt das Imperium** (mit dem User abgestimmt am 2026-12-06, Alternativen: Imperium ganz entfernen oder eingefroren stehen lassen).
  - Neuer Name aus `AI_EMPIRE_NAMES` der Rasse (erster freier, sonst mit Zählung „Synthex 2“), damit der gewählte Name aus der Partie verschwindet. `abandonEmpire()` und `freeAiEmpireName()` in `game-core/src/state.ts`.
  - Ereignisse verweisen nur über IDs auf Imperien und zeigen danach den neuen Namen.
  - Chatnachrichten des Imperiums werden aus dem Verlauf entfernt. Im Änderungsprotokoll der Spielleitung bleibt der Eintrag, aber mit dem neuen Namen.
  - Der Spielerplatz wird frei (`MAX_PLAYERS`).
  - Konto und alle Sitzungen werden aus der Datenbank gelöscht; der Name ist danach wieder frei.
  - Andere Verbindungen des Kontos werden mit dem Close-Code `CLOSE_CODE_ACCOUNT_DELETED` (4001) getrennt und verbinden sich nicht neu.
- **Passwort ändern:** braucht das aktuelle Passwort. Alle anderen Sitzungen enden und ihre Verbindungen werden getrennt; die eigene bleibt.
- **Zurücksetzen durch den Betreiber:** `npm run accounts -- reset-password <Benutzername>` erzeugt ein zufälliges Übergangspasswort (12 Byte, 16 Zeichen base64url), gibt es einmal aus und beendet alle Sitzungen. Der Spieler ändert es danach im Reiter „Konto“. Die Datenbank kommt wie beim Server aus `ACCOUNTS_FILE`; SQLite erlaubt den Aufruf auch bei laufendem Server.
- **Datenexport:** JSON mit allem, was der Server zum Konto speichert, ohne Geheimnisse (keine Passwort- und Sitzungs-Hashes):
  - Konto (Name, Anlagedatum), Sitzungen (angelegt, gültig bis, eigene markiert),
  - eigene Spielersicht (`PlayerView`), eigene Chatnachrichten im Verlauf, Einträge im Änderungsprotokoll mit dem eigenen Imperium.
  - Der Browser lädt die Datei direkt herunter (`quadrant-reign-<Name>-<Datum>.json`).
- **Schutz:** Falsche Passwörter beim Ändern und Löschen zählen wie fehlgeschlagene Anmeldungen (`LOGIN_ATTEMPTS_PER_IP_PER_HOUR`). Während scrypt läuft, gilt wie bei der Anmeldung `AUTH_PENDING`.
- **Protokoll 7:**
  - Neu vom Client: `CHANGE_PASSWORD { requestId, currentPassword, newPassword }`, `EXPORT_DATA { requestId }`, `DELETE_ACCOUNT { requestId, password }`.
  - Antwort `ACCOUNT_RESULT { requestId, request, result, export? }`; Fehler im `result` (`BAD_CREDENTIALS`, `INVALID_PASSWORD`, `AUTH_RATE_LIMITED`, `AUTH_PENDING`, neu `NOT_AUTHENTICATED`).
  - Die Versionsnummer steigt, damit ein alter Client gegen einen neuen Server (und umgekehrt) klar „unterschiedliche Versionen“ meldet.
- **Web:** neuer Reiter „Konto“ (nur online und nur mit Konto) mit vier Bereichen: Angemeldet als, Passwort ändern, Meine Daten, Konto löschen (Passwort und Rückfrage „Endgültig löschen“). Nach dem Löschen erscheint der Startbildschirm im Online-Reiter mit Hinweis.
- **Version:** 0.26.0. Phase 25 (Warteschlangen, 0.25.0) entstand parallel; Premium wird Phase 27.

## Arbeitspakete
- [x] AP1 – game-core: Protokoll 6, `abandonEmpire`, `freeAiEmpireName`; Tests
- [x] AP2 – Server: `AccountStore`/`AuthService` (Passwort ändern, zurücksetzen, löschen, Export), `GameRoom.releaseAccount`/`exportEmpire`, Handler in `server.ts`; Tests
- [x] AP3 – Kommandozeile `accountsCli.ts` (`npm run accounts`); Tests
- [x] AP4 – Web: Reducer und Hook (Ergebnis, Download, Konto gelöscht), Reiter „Konto“, Texte; Reducer- und Render-Tests
- [x] AP5 – Browser-Tests: Passwort ändern, Export, Löschen (Desktop); Konto-Ansicht und Löschen auf dem Smartphone
- [x] AP6 – Version 0.26.0, Changelog, Neuigkeiten, Spielanleitung, README, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-06 | AP1 game-core | ✅ | ✅ game-core 317 |
| 2026-12-06 | AP2/AP3 Server und Kommandozeile | ✅ | ✅ Server 92 |
| 2026-12-06 | AP4/AP5 Web | ✅ | ✅ Web 162; e2e 67 (Desktop, Pixel 7), Build ✅ – WebKit/iPhone lokal nicht installiert, siehe offene Punkte |
| 2026-12-06 | AP6 Version 0.26.0, Doku | ✅ | ✅ alle |
| 2026-12-06 | Auf master mit Phase 25 (Warteschlangen, Protokoll 6) neu aufgesetzt: Phase 26, Protokoll 7 | ✅ | ✅ game-core 345, Server 92, Web 163; e2e 70 (Desktop, Pixel 7); Build ✅ |

## Implementierungsnotizen
- **Server:** `withPassword()` in `server.ts` bündelt Anmeldeprüfung, `AUTH_PENDING`, Limit und Zählung der Fehlversuche für Ändern und Löschen. `AuthService.deleteAccount(id, password, beforeDelete)` ruft nach der Passwortprüfung `room.releaseAccount()` auf, erst dann wird das Konto gelöscht.
- **Raum:** `ChatLog.removeFrom(empireId)`, `AdminLog.rename(empireId, name)`. Die Speicherdatei enthält danach den alten Namen nicht mehr (Test).
- **Web:** `AccountApi` in `GameApi.online.account` (null ohne Konto). Der Hook lädt den Export über `download.ts` herunter und ruft bei „gelöscht“ bzw. Close-Code 4001 `accountGone()` auf (Zugang vergessen, `leave` mit `ACCOUNT_DELETED`). `ACCOUNT_ONLY_TABS` blendet den Reiter für Imperien ohne Konto aus.
- Hinweise unter Passwortfeldern stehen außerhalb des `<label>` und hängen per `aria-describedby` am Feld, damit sie nicht Teil des Feldnamens sind.

## Offene Punkte
- WebKit (Projekt `iphone`) war in dieser Umgebung nicht installiert; die iPhone-Läufe von `mobile.spec.ts` bitte lokal bzw. in CI prüfen.
- Ein Konto ohne Imperium in der Partie kann sich nur löschen, nachdem es eins gegründet hat (der Reiter „Konto“ gibt es erst im Spiel).
- Laufende Verbindungen eines Kontos, dessen Passwort der Betreiber zurücksetzt, bleiben bis zum nächsten Verbindungsaufbau bestehen (die Kommandozeile erreicht den laufenden Server nicht).
- Nach dem Update: Server neu starten (Protokoll 7).
