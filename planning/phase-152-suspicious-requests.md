# Phase 152: Auffällige Anfragen am Server protokollieren

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-20 (Version 0.109.0; Wunsch des Users vom 2026-12-20)

## Ausgangslage
Der Server prüft jede Nachricht und jede Aktion selbst, Cheat-Versuche über veränderte Anfragen bleiben also wirkungslos. Zu sehen sind sie aber nicht:
- Geloggt werden schon: falscher Origin, zu viele Verbindungen, Nachrichtenflut, zu viele Anmeldeversuche, Admin-Anfragen ohne Admin-Rechte.
- **Nicht** geloggt werden kaputte oder unbekannte Nachrichten (`INVALID_MESSAGE` in `server.ts`) und abgelehnte Spielaktionen (`room.act()`, Antwort in `handlers/game.ts`).

## Ziel & Scope
- Auffällige Anfragen erkennen und zusammengefasst ins Server-Protokoll schreiben, damit Manipulationsversuche (und nebenbei Fehler im eigenen Client) auffallen.
- Datenschutzerklärung in allen Sprachen anpassen.
- **Nicht** im Scope: automatische Sperren, Liste im Admin-Bereich (erst, wenn das Protokoll wirklich etwas zeigt), Erkennung von Bots, Mehrfachkonten und Absprachen (schicken gültige Anfragen, brauchen eine eigene Auswertung).

## Entscheidungen
- **Zwei Klassen:** *Verdächtig* ist, was die Oberfläche nie schickt: kaputte oder unbekannte Nachrichten sowie Ablehnungsgründe wie `UNKNOWN_ACTION`, `UNKNOWN_BUILDING`, `UNKNOWN_SHIP_TYPE`, `WRONG_RACE`. *Normal* ist alles, was auch ehrlichen Spielern passiert (`INSUFFICIENT_*`, `NOT_ENOUGH_*`, Schutzregeln, Angaben, die ein Tick überholt hat); das wird nur gezählt und erst bei auffälliger Häufung gemeldet. Ein neuer, nicht eingeordneter Grund gilt als normal.
- **Zusammenfassen:** je Konto bzw. Imperium, vor der Anmeldung je IP, und Zeitfenster eine Zeile mit Anzahl, Nachrichten- bzw. Aktionstyp und Grund. Zahl der gleichzeitig gemerkten Absender begrenzt, damit niemand Protokoll oder Arbeitsspeicher füllen kann.
- **Kein Inhalt im Protokoll:** nur bekannte Typen und Gründe, nie Rohdaten (könnten Passwörter, Tokens, Chattexte enthalten). Unbekannte Typen erscheinen als „unbekannt“, der geschickte Text wird nicht übernommen (sonst ließen sich Protokollzeilen fälschen).
- **Keine Folgen für den Absender:** Antworten an den Client bleiben unverändert, keine Trennung, keine Sperre.
- **Ort:** eigenes Modul in `apps/server/src/`, Grenzwerte als Serverkonfiguration bei `security.ts`/`config.ts` (Betriebsgrenzen, kein Balancing). `game-core` bleibt unverändert.
- **Version:** 0.109.0 (0.108.1 ist veröffentlicht; Server betroffen); Protokollversion bleibt 55.

## Arbeitspakete
- [x] Gründe aus `game-core/src/reasons.ts` einordnen; bei Zweifelsfällen (z. B. `INVALID_COUNT`, `INVALID_PRICE`, `UNKNOWN_FLEET`) prüfen, ob die Oberfläche sie auslösen kann
- [x] Server: Modul zum Zählen und Zusammenfassen (Uhr von außen, damit testbar), Grenzwerte in der Konfiguration
- [x] Server: anbinden in `server.ts` (kaputte Nachrichten) und `handlers/game.ts` (abgelehnte Aktionen); offene Zusammenfassungen beim Beenden noch schreiben
- [x] Unit-Tests: Einordnung, Schwelle für normale Ablehnungen, eine Zeile je Zeitfenster, Obergrenze der Absender, kein Inhalt in der Zeile
- [x] Server-Tests: kaputte Nachricht und verdächtige Aktion über eine echte Verbindung (`test/server/connection.test.ts`)
- [x] Datenschutzerklärung „Sicherheit und Server-Protokoll“ in allen acht Sprachen (`i18n/<sprache>/legal.ts`): auffällige Anfragen mit IP-Adresse bzw. Konto/Imperium; Löschung nach 14 Tagen bleibt
- [x] Skill `server-ops`: Suche nach den neuen Protokollzeilen ergänzen
- [x] Version 0.109.0, CHANGELOG, Neuigkeiten (`/release`)

## Implementierungsnotizen
- `apps/server/src/requestLog.ts` (`RequestLog`), angebunden in `server.ts` und `handlers/game.ts`; fällige Zeilen schreibt der Heartbeat (alle 30 s), beim Beenden auch laufende Zeitfenster.
- **Einordnung:** Der Web-Client prüft jede Aktion vor dem Senden mit demselben Regelcode (`validateActionInView`). Verdächtig sind deshalb genau die Gründe, die nicht vom Spielstand abhängen, auch `INVALID_COUNT`, `INVALID_PRICE` und `SELF_TARGET`. `UNKNOWN_FLEET`, `UNKNOWN_TARGET` und `INVALID_QUEUE_POSITION` kann ein Tick auslösen, sie gelten als normal.
- IP-Adresse nur ohne Anmeldung; mit Konto stehen Benutzername und Imperium in der Zeile.
- Konfiguration: `REQUEST_LOG_WINDOW_SECONDS`, `REQUEST_LOG_REJECTED_THRESHOLD`, `REQUEST_LOG_MAX_SENDERS`.

## Statuslog
- 2026-12-20: Phase angelegt.
- 2026-12-20: Umgesetzt. Typecheck grün, 1929 Unit-Tests grün, Web-Build grün, Browser-Tests Datenschutz (chromium, mobile, iphone) und Online-Beitritt (chromium) grün, Screenshots erneuert (nur Versionsnummer).
- 2026-12-20: Veröffentlicht als v0.109.0 (Tag auf `d4f8197`, voller E2E-Lauf grün auf `1fde258`); Release, Pages, Deploy web und Deploy server erfolgreich, `/health` meldet 0.109.0 mit Status ok.

## Offene Punkte
- Länge des Zeitfensters und Schwelle für normale Ablehnungen: Vorschlag 10 Minuten und 30 Ablehnungen; nach dem ersten Betrieb am Live-Server nachstellen.
