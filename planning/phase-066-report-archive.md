# Phase 66: Berichtsarchiv und Aufklärungsübersicht

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-10 (Version 0.66.0; User, 2026-12-10; Backlog „Übersicht der vergangenen Spionageberichte“)

## Ausgangslage
- Je Imperium bleiben nur die neuesten `MAX_EVENTS_PER_EMPIRE` (100) Ereignisse im Spielstand. Routine-Meldungen (Bau fertig, Warteschlange, Markt) verdrängen so Kampf- und Spionageberichte.
- Der Server schreibt Angriffe und Spionage zwar in `hostility.db`, aber nur als Kurzfassung für die Spielleitung (ohne Aufklärungswerte, Kräfteaufschlüsselung usw.); Spieler kommen nicht daran.
- Den letzten Aufklärungsstand je Ziel gibt es seit Phase 63 (`empire.knownIntel`), sichtbar aber nur im Zielbereich der Galaxie.

## Ziel & Scope
- **Berichtsarchiv (Server):** jeder Kampf- (`COMBAT`) und Spionagebericht (`SPY_REPORT`, `SPY_INCIDENT`) wird beim Empfänger vollständig in SQLite archiviert, genau in der Fassung seiner Spielersicht.
- **Protokoll:** `REPORTS_QUERY` (ältere Berichte seitenweise, nur eigene) → `REPORTS_PAGE`.
- **Web, Berichte:** Knopf „Ältere Berichte laden“ unter der Liste (nur online); archivierte Berichte lassen sich wie die übrigen aufklappen.
- **Verlauf je Ziel** (nachträglich, Backlog-Variante B; 0.66.0 war noch nicht ausgerollt): Knopf „Verlauf“ je Zeile der Tafel „Aufklärung“ mit allen erfolgreichen Aufklärungen über das Ziel und der Veränderung zum vorigen Stand; Quelle Ereignisse plus (online) Archiv, gefiltert nach Gegner und Art.
- **Nachträglich ebenfalls in 0.66.0:** archivierte Berichte im Datenexport des Kontos (Format 4), „Alle Berichte“ zu einem Imperium in „Berichte“ (`#reports/with-<id>`, Archiv gefiltert nach Gegner), Kampfrechner auch für archivierte Aufklärungsberichte (Übergabe im Speicher, `reportStash.ts`).
- **Web, Aufklärungsübersicht:** Tafel „Aufklärung“ in „Berichte“ mit dem letzten Stand je Ziel aus `knownIntel` (Alter, Quadranten, Ressourcen, geschätzte Verteidigung und Spionageabwehr), mit Sprung zu „Spionieren“/„Angreifen“ in der Galaxie. Auch im Einzelspiel.
- **Nicht** im Scope: Verlauf je Ziel im Spielstand (Variante A, verworfen zugunsten des Archivs), Archiv im Einzelspiel (IndexedDB, Backlog), Season-Archiv.

## Entscheidungen
- **Ablage:** neue Tabelle `reports` in der bestehenden `hostility.db` (Schema-Version 2) statt einer neuen Datei: gleiche Lebensdauer (`HOSTILITY_KEEP_DAYS`), gleiches Backup, gleiche Abgleichlogik beim Start (`reconcile`). Eigene Fortschrittstabelle `reports_progress`, damit die Migration die noch im Spielstand vorhandenen Berichte nachträgt.
- **Inhalt:** das Ereignis als JSON nach `toViewEvent` (dieselbe Schwärzung wie `getPlayerView`), Spalte `empire_id` = Empfänger. Der Server liefert nur Zeilen mit `empire_id` = eigenes Imperium; damit gelten automatisch die Sichtregeln.
- **Abfrage ohne Kategorie:** immer alle archivierten Arten, gefiltert wird im Client. So bleibt das Nachladen lückenlos, auch wenn der Filter wechselt.
- **Spalte `opponent_id`** in `reports` (aus `getReportOpponent`, mit Index) für den Verlauf; direkt in Schema 2, weil 0.66.0 noch nicht live war. `REPORTS_QUERY` mit Filtern `opponentId`/`reportType`. Der Client hält die letzten 8 Antworten und ordnet sie über `requestId` zu (Liste und Verlauf laden gleichzeitig).
- **Version:** Minor 0.66.0 (Server, Protokoll, Datenbank). `PROTOCOL_VERSION` 30 → 31.

## Arbeitspakete
- [x] game-core: `isArchivedReport`, `toViewEvent` exportieren, `REPORTS_QUERY`/`REPORTS_PAGE` in `protocol.ts` mit `REPORT_QUERY_MAX_LIMIT`
- [x] Unit-Tests game-core (Parser, Auswahl)
- [x] Server: Tabelle `reports`, Migration v1 → v2, `record`/`reconcile`/`prune`, `queryReports`, Handler; Tests
- [x] Web: `OnlineInfo.reports`, Nachladen in „Berichte“, Tafel „Aufklärung“, Texte in `de.ts`/`en.ts`, Galaxie-Unterziel `spy-<id>`
- [x] Browser-Test Desktop und Smartphone, Screenshots prüfen
- [x] Version 0.66.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-10: Phase angelegt.
- 2026-12-10: Umgesetzt. Typecheck grün; Unit-Tests game-core 666, Server 183, Web 294 grün (neu: Parser `REPORTS_QUERY`, `isArchivedReport`, Archiv in `hostility.db` inkl. Migration v1 → v2, Abgleich, Aufräumen, Seiten, WebSocket-Abfrage nur eigener Berichte, Reducer, `knownQuadrants` aus `knownIntel`, `spy-`-Unterziel). Playwright: neue Tests in `game.spec.ts` und `online.spec.ts` (chromium) sowie `mobile.spec.ts` (mobile, iphone) grün, bestehende Berichtstests grün; Screenshots geprüft, Anleitungsbilder neu erzeugt.

- 2026-12-10: Verlauf je Ziel ergänzt (Variante B). Typecheck grün; Unit-Tests game-core 668, Server 185, Web 294 grün; Playwright: neuer Verlauf-Test (chromium), Smartphone-Test erweitert (mobile, iphone), Berichtstests grün; Screenshots geprüft.

- 2026-12-10: Datenexport mit Berichten, „Alle Berichte“ je Imperium, Kampfrechner für archivierte Berichte; überholten Backlog-Eintrag „Grund-Spionageabwehr ohne Spione erklären“ verworfen. Typecheck grün; Unit-Tests game-core 668, Server 185, Web 296 grün; Playwright chromium (Phase-66-, Berichts-, Rechner- und Exporttests, 18) sowie mobile/iphone grün; Screenshots geprüft, Anleitungsbilder neu.

## Implementierungsnotizen
- Archiv liegt in `hostility.db` (Tabellen `reports`, `reports_progress`); `record()` schreibt zuerst die Berichte, dann das Admin-Protokoll.
- Client: `useReportArchive` in `Reports.tsx` fragt unterhalb der kleinsten bekannten Ereignis-ID an und führt die Seiten zusammen; Filter wirkt im Client. Archivierte Berichte ohne Gegenstück im Spielstand zeigen keinen Kampfrechner-Link (der Rechner liest nur `view.events`).
- Ein Online-E2E-Test prüft den Weg zum Server mit leerem Archiv; echte ältere Berichte decken die Server-Tests ab.

## Offene Punkte
- Archiv im Einzelspiel bleibt im Backlog (mit „Einzelspiel-Stand in IndexedDB“); dort zeigt der Verlauf nur die Berichte aus den Ereignissen.
