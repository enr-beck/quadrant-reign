# Phase 158: Web-Push-Benachrichtigungen

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (Wunsch des Users, 2026-12-21; Backlog D „Web-Push-Benachrichtigungen“)

## Ausgangslage
Seit 0.57.1/0.60.3 gibt es Text-, Ton- und System-Benachrichtigungen, aber nur, solange das Spiel offen ist (System-Benachrichtigung bei Fenster im Hintergrund). Ist der Tab bzw. die App geschlossen, erfährt der Spieler von einem Angriff erst beim nächsten Öffnen. Bei Tickzeiten von 30–60 min (Vega, Altair) ist das der wichtigste Grund, das Spiel wieder zu öffnen.

## Ziel & Scope
- Push-Benachrichtigungen über den Push-Dienst des Browsers (Web Push, VAPID), auch bei geschlossener App.
- Ereignisse wie bei den bisherigen Benachrichtigungen: Angriff auf dich (inkl. bemerkter Spionage und entdeckter Flotten), eigener Kampf, Spionagebericht, Fertigmeldungen, Aufträge, Markt, Direktnachrichten. Reaktionen nicht (zu kleinteilig).
- Auswahl je Ereignisart in der vorhandenen Tabelle der Einstellungen (neue Spalte „Push“) und ein Schalter „Push auf diesem Gerät“; nur online mit Konto.
- Gilt für alle Welten des Kontos: Jede Welt schickt Push für das Imperium des Kontos in dieser Welt, der Text nennt die Welt.
- **Nicht** im Scope: Premium-Beschränkung (offen in [premium.md](premium.md)), Push ohne Konto (Imperium per Token), Sprung in die richtige Welt beim Antippen (öffnet die zuletzt gespielte Welt, siehe Offene Punkte).

## Entscheidungen
- **Eigene Umsetzung statt Paket `web-push`:** VAPID-Signatur (ES256) und Verschlüsselung (RFC 8291, `aes128gcm`) mit `node:crypto`, Versand per `fetch`. Keine neue Abhängigkeit (Lockfile-Probleme der Cloud-Sitzung, Lieferkette); ein Unit-Test entschlüsselt die Nachricht wie ein Browser.
- **Eigene Datenbank `push.db`** neben `accounts.db` (`PUSH_FILE`), von allen Welten geteilt: Seit Phase 157 können Welten auf unterschiedlichen Server-Versionen laufen. Eine Migration in `accounts.db` würde ältere Welten beim Neustart aussperren („Kontendatenbank ist neuer als dieser Server“). In die Sicherung geht sie wie `accounts.db` nur, wenn `BACKUP_ACCOUNTS` gilt.
- **VAPID-Schlüssel** erzeugt der erste Server selbst und legt sie in `push.db` ab (alle Welten nutzen denselben Schlüssel, weil es nur einen Service Worker und damit nur ein Push-Abo je Gerät gibt). Kein Einrichtungsschritt auf dem Server. Absender (`sub` im VAPID-Token): `PUSH_SUBJECT`, sonst der erste https-Eintrag aus `ALLOWED_ORIGINS`.
- **Abo hängt an der Sitzung:** Gespeichert wird der Hash des Sitzungs-Tokens. Endet die Sitzung (Abmelden, Passwort geändert, abgelaufen, Konto gelöscht), verfällt das Abo beim nächsten Versand. Beim Löschen des Kontos werden die Abos sofort gelöscht.
- **Nur wenn nicht verbunden:** Eine Welt schickt Push nur, wenn das Konto mit dieser Welt gerade keine Verbindung hat. Bei offener App melden sich die bisherigen Hinweise.
- **Texte vom Client:** Der Server hat keine Anzeigetexte. Der Client schickt beim Abo je gewählter Ereignisart Titel, Text und Sprungziel in der eingestellten Sprache (Platzhalter `{world}`, bei Direktnachrichten `{name}`); der Server prüft Länge und Form und setzt nur die Platzhalter ein. Ändern sich Sprache oder Auswahl, schickt der Client das Abo neu.
- **Schutz gegen Missbrauch:** Push-Adressen nur per https an bekannte Push-Dienste (Google/FCM, Mozilla, Apple, Microsoft); höchstens 10 Abos je Konto (das älteste fällt weg); je Abo und Ereignisart höchstens ein Push je Minute, gleiche Art ersetzt die vorige Meldung (`tag`/`Topic`). Antwortet der Push-Dienst mit 404/410, wird das Abo gelöscht.
- **Datenexport** (Format 6) nennt je Abo Anlage, Push-Dienst und Ereignisarten, ohne die geheime Adresse.
- **Version:** Server und Protokoll ändern sich → Minor. 0.111.0 wurde während der Arbeit getaggt, daher eigene Version 0.112.0; Protokollversion 56 → 57.

## Arbeitspakete
- [x] game-core: `NOTIFY_KINDS`/`notifyKindOf` aus `apps/web` nach `game-core/src/notify.ts` (der Server braucht dieselbe Zuordnung), `PUSH_KINDS`, Grenzen in `constants/limits.ts`, Protokoll `PUSH_SUBSCRIBE`/`PUSH_UNSUBSCRIBE`/`PUSH_RESULT`, `pushKey` in `WELCOME`, Export Format 6
- [x] Server: `webPush.ts` (VAPID, Verschlüsselung, Versand), `push.ts` (Store, Benachrichtiger), Handler, Hook in `changed()` und Direktnachrichten, Konfiguration `PUSH_FILE`/`PUSH_SUBJECT`, Sicherung, Konto löschen/Export
- [x] Client: Einstellungen (Spalte „Push“, Schalter für das Gerät, Hinweise iOS/abgelehnt/nicht unterstützt), Abo-Abgleich, Service Worker `push`
- [x] Texte in allen Sprachen, Datenschutzerklärung (Push-Dienste)
- [x] Tests: Unit (Verschlüsselung, Store, Benachrichtiger, Protokoll, Einstellungen), Server-Test, Browser-Test Einstellungen (Desktop + Smartphone)
- [x] CHANGELOG, Neuigkeiten, Hilfe/Anleitung

## Statuslog
- 2026-12-21: Phase angelegt.
- 2026-12-21: Umgesetzt (game-core, Server mit eigener push.db, Client, Service Worker, 8 Sprachen, Datenschutz). Typecheck grün, `npm test` 149 Dateien / 1979 Tests grün, Web-Build ok; Playwright chromium (Einstellungen, Onlinespiel mit Konto) und mobile (412/360 px) grün; iphone/WebKit läuft auf GitHub. v0.111.0 inzwischen getaggt → Version 0.112.0.
- 2026-12-21: als v0.112.0 veröffentlicht (Tag auf 5d87c72, Release-Sitzung): Prisma läuft 0.112.0; Vega/Altair bleiben bis zur Freigabe auf 0.111.0 (Phase 157, Freigabe zum Test abgelehnt). Stand der Phase hier nicht geändert (wird ggf. parallel bearbeitet).
- 2026-12-22: Fix: Server-Test „Direktnachricht an ein Konto ohne Verbindung“ schlug seit ws 8.23.3 (Dependabot, 8bf259c) immer fehl. Ursache im Server: `accountConnected` zählte eine schließende Verbindung (Close-Frame erhalten, `close` noch nicht ausgelöst, readyState CLOSING) als verbunden → kein Push, obwohl `send` ihr nichts mehr schickt. Jetzt nur `OPEN`. Typecheck grün, `npm test` 149 Dateien / 1981 Tests grün. Noch ohne eigene Version (Server-Änderung → nächste Version beim Release).

## Offene Punkte
- Antippen öffnet die zuletzt gespielte Welt; kommt der Push aus einer anderen Welt, muss der Spieler selbst wechseln (der Text nennt die Welt).
- iOS: Push nur in der installierten App (ab iOS 16.4); die Einstellungen weisen darauf hin.
