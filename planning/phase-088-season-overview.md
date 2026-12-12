# Phase 88: Öffentliche Season-Übersicht auf der Startseite

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (Version 0.84.0) (User, 2026-12-12, Backlog D „Übersicht der Server bzw. Seasons“)

## Ausgangslage
Wer die Startseite öffnet, sieht nicht, ob und wie lange eine Partie läuft, wie viele Spieler mitspielen und wie schnell sie tickt. Die Season-Übersicht aus Phase 70 gibt es nur für Admins (`ADMIN_SEASONS_QUERY`). Ein geplantes Season-Ende gibt es nicht, und den Startzeitpunkt einer Partie speichert der Server bisher nicht.

## Ziel & Scope
- Startseite, ohne Anmeldung: laufende Season dieses Servers (Spieler, Imperien, Tickdauer, aktueller Tick, Start, geplantes Ende) und beendete Seasons aus dem Archiv (Start, Ende, Spieler, Tickdauer).
- Geplantes Ende nur als Anzeige aus der Serverkonfiguration `SEASON_END_AT` (ISO-Zeit).
- Startzeitpunkt: neu `startedAt` im Spielstand und `started_at` im Season-Archiv.
- **Nicht** im Scope: mehrere Server bzw. Serverauswahl (Backlog „Welten mit eigenem Tempo“), automatisches Season-Ende (Backlog „Seasons bzw. Spielende“), Ranglisten beendeter Seasons für Spieler.

## Entscheidungen (User, 2026-12-12)
- **Ort:** Startseite ohne Login.
- **Umfang:** dieser Server, laufende und beendete Seasons.
- **Ende:** nur Anzeige per Konfiguration, kein automatisches Ende.
- **Transport:** neue Nachricht `SEASONS_INFO_QUERY` → `SEASONS_INFO` über eine kurze WebSocket-Verbindung ohne Beitritt (wie `sendFeedbackOnce`). Origin-Prüfung, Verbindungs- und Nachrichtenlimits gelten damit schon; kein CORS für HTTP nötig. In der Verteiltabelle ohne `needs`.
- **Keine Interna:** keine `matchId`, keine Namen, nur Zahlen und Zeitpunkte.
- **Start alter Partien:** fehlt `startedAt` im Spielstand, setzt der Server beim Laden einmalig `jetzt − Tick × Tickdauer` (geschätzt, danach gespeichert). Archivierte Seasons ohne `started_at` werden genauso aus Ende bzw. Archivzeit geschätzt.
- **Version:** 0.84.0 (lückenlos nach 0.83.0), weil Protokoll, Server und Spielstand betroffen; Protokollversion steigt.

## Arbeitspakete
- [x] Protokoll: `SEASONS_INFO_QUERY`/`SEASONS_INFO`, Typ `PublicSeason`, Protokollversion +1
- [x] Server: `startedAt` im Spielstand, `started_at` im Archiv (Migration), `SEASON_END_AT` in `config.ts`, Handler; Server-Tests
- [x] Web: Abfrage ohne Beitritt, Abschnitt auf der Startseite, Texte in `i18n/de`/`en` (`start.ts`)
- [x] Browser-Test Desktop und Smartphone (`mobile.spec.ts`), Screenshots prüfen
- [x] Version 0.84.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-12: Phase angelegt.
- 2026-12-12: Umgesetzt. Protokoll 40 (`SEASONS_INFO_QUERY`/`SEASONS_INFO`, `PublicSeason`), Handler ohne `needs` in `handlers/seasons.ts`, `publicSeasons()` in `seasonAdmin.ts`, `GameRoom.startedAt` (Spielstand `startedAt`, Schätzung beim Laden alter Stände), Archiv-Migration 4 (`started_at`), `SEASON_END_AT` in `config.ts`. Web: `fetchSeasonsInfo` (`game/seasonsInfo.ts`), `SeasonOverview` im Online-Bereich der Startseite. Typecheck grün, Unit-Tests 1.324 grün (neu: Room-/Config-, Archiv-, Server- und Client-Tests; Verteiltabellen-Test ergänzt, Migrationstests auf Schema 4). Browser-Tests: `online.spec.ts` komplett (13) auf chromium, `mobile.spec.ts` „Startbildschirm passt …“ auf mobile (412/360) und iphone (390/375) grün; Screenshot geprüft.
- Stolperstein: Der Abschnitt hieß zuerst „Seasons auf diesem Server“ – `getByLabel('Server')` in den Online-Tests fand dann zwei Elemente. Umbenannt in „Season-Übersicht“.

## Offene Punkte
- `SEASON_END_AT` auf dem Live-Server setzen (Betreiber), sobald ein Termin feststeht.
