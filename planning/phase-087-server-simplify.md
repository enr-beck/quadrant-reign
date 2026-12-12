# Phase 87: Server-Code vereinfachen

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-12, Version 0.83.0 (PR #12) (Backlog E „Code vereinfachen“, Punkte 2 und 3; User, 2026-12-12)

## Ausgangslage
Die Code-Durchsicht vom 2026-12-10/11 (Backlog E) fand im Server und im Online-Client viel Wiederholung:
- Fünf SQLite-Stores mit je eigenem `static open()` (Ordner, WAL), eigener `user_version`-Migration im Konstruktor und eigenem `close()`; `ChatStore` und `SeasonStore` mit je eigener `transaction()`, `HostilityStore` schrieb `BEGIN`/`COMMIT`/`ROLLBACK` zweimal von Hand.
- `server.ts`: `startGameServer` mit rund 700 Zeilen, alle 20 Handler als Closures, verteilt über eine `if/else`-Kette; 22 wiederholte Prüfungen auf `NOT_JOINED`/`NOT_ADMIN`.
- `useOnlineGame.ts`: die Anfrage-Nummer wurde an acht Stellen von Hand hochgezählt (`sendChatRequest`, `sendAccount`, `sendAdminRequest` als drei gleiche Kopien).
- Fünf Ansichten merkten sich eine Anfrage-Nummer und glichen die Antwort von Hand ab, jede etwas anders.

## Ziel & Scope
- Basisklasse `SqliteStore` für alle Stores.
- Verteiltabelle der Client-Nachrichten mit den Prüfungen an einer Stelle.
- `startGameServer` zerlegen: Handler je Bereich in `apps/server/src/handlers/`, gemeinsames Kontextobjekt.
- Online-Client: `sendRequest(make, needs)` und Hook `useRequest`.
- **Verhalten unverändert**: gleiche Nachrichten, Fehlercodes, Reihenfolge der Prüfungen, Schema-Versionen, Protokollversion.
- **Nicht** im Scope: große Ansichten aufteilen (Backlog E, Punkt e), Berichtsarchiv (`useArchive` in `Reports.tsx`) auf `useRequest` umstellen.

## Entscheidungen
- **Migrationen als Liste von SQL-Texten** (`MIGRATIONS[i]` hebt Version `i` auf `i + 1`), jede samt neuer `user_version` in einer eigenen Transaktion. Bisher liefen manche Schritte ohne Transaktion (Chat Version 1, Protokoll beide Schritte); das Ergebnis ist für neue und bestehende Datenbanken gleich, nur ein Abbruch mittendrin hinterlässt jetzt keinen halben Stand. Fehlermeldung für zu neue Datenbanken unverändert („Kontendatenbank ist neuer als dieser Server …“).
- **Fremdschlüssel:** `node:sqlite` schaltet sie ohnehin ein; `openDatabase(file, { foreignKeys: true })` setzt das PRAGMA für die Kontendatenbank weiter ausdrücklich.
- **Verteiltabelle:** `HANDLERS: HandlerTable<ClientMessage['type']>` – der Typ erzwingt genau einen Eintrag je Nachrichtentyp des Protokolls. Jeder Eintrag hat `needs?: 'joined' | 'admin'`; der Verteiler (`dispatch`) prüft beigetreten → `NOT_JOINED`, dann Admin → `NOT_ADMIN`, und übergibt dem Handler eine `JoinedConnection` (`empireId` nicht null). Die Reihenfolge entspricht den bisherigen Handlern (Beitritt zuerst).
- **Protokollzeile bei abgelehnten Admin-Anfragen** jetzt für alle Admin-Nachrichten (`Admin-Anfrage abgelehnt (kein Admin): <Typ> von <Imperium> (<IP>)`), bisher nur für `ADMIN_ACTION`. Einzige bewusste Abweichung, betrifft nur das Server-Log.
- **Kontext statt Closures:** `ServerContext` (`handlers/context.ts`) bündelt Raum, Stores, Limits, Uhr, Log und die Sende-/Verteilfunktionen; `createContext.ts` baut ihn. `server.ts` behält HTTP (`/health`, `/test/tick`), Upgrade-Prüfungen, Tick-Takt, Heartbeat und Verbindungsaufbau. Neu `broadcastState(except?)` für das wiederholte Paar „Spielersicht an alle + Admin-Übersicht“.
- **`sendRequest(make, needs = 'joined')`**: `needs: 'session'` für die Kontoverwaltung (angemeldet genügt). Auch Aktionen (`ACTION`) und Feedback laufen darüber.
- **`useRequest(send, last, onResult?)`** liefert `run`, `requestId`, `pending`, `result` (letzte Antwort auf eine eigene Anfrage, bleibt beim nächsten Laden stehen), `current` (nur die Antwort auf die letzte Anfrage) und `reset`. `onResult` läuft genau einmal je Antwort.
- **Berichtsarchiv bleibt eigen:** `useArchive` sammelt Seiten je Schlüssel (Imperium, Ziel) aus einer Liste von Antworten; die laufende Anfrage gehört dort zum Archivzustand und wird beim Schlüsselwechsel verworfen. Eine Umstellung brächte keine Vereinfachung.
- **Version:** 0.83.0 (Server betroffen, v0.82.0 ist veröffentlicht; ursprünglich als Phase 86 / 0.82.0 begonnen, parallel vergab eine andere Sitzung diese Nummern an das Admin-Label); Protokollversion und `STATE_VERSION` bleiben.

## Arbeitspakete
- [x] `apps/server/src/sqlite.ts`: `openDatabase`, `SqliteStore` (Migrationen, `transaction`, `close`); fünf Stores umgestellt
- [x] Unit-Test `test/sqlite.test.ts` (Migration neu und schrittweise, zu neue Datenbank, Rollback)
- [x] `apps/server/src/handlers/`: `context.ts`, `createContext.ts`, `index.ts` (Tabelle + `dispatch`), `account.ts`, `game.ts`, `chat.ts`, `feedback.ts`, `admin.ts`, `seasons.ts`, `reports.ts`
- [x] Unit-Test `test/handlers.test.ts` (Voraussetzung je Nachrichtentyp)
- [x] Web: `sendRequest` in `useOnlineGame.ts`, `game/useRequest.ts`; `Account.tsx`, `Admin.tsx`, `AdminEmpireDetails.tsx`, `AdminSeasons.tsx`
- [x] Browser-Tests der betroffenen Abläufe (`online.spec.ts`, `admin.spec.ts`, `return-feedback.spec.ts`, chromium)
- [x] Version 0.83.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. `startGameServer` von ~960 auf ~370 Zeilen (`server.ts`), Handler in 10 Dateien. Typecheck grün, Unit-Tests 99 Dateien / 1317 Tests grün (Server 14 Dateien / 221), Web-Build grün, Playwright chromium: `online.spec.ts` + `admin.spec.ts` 18/18, `return-feedback.spec.ts` 6/6. Volle E2E-Suite läuft auf GitHub nach dem Merge.
- 2026-12-12: `master` mit Phase 86 (Admin-Label, 0.82.0, veröffentlicht) zusammengeführt; diese Phase wird zu 87 / 0.83.0. `adminEmpires` in den Handler-Kontext übernommen. Typecheck grün, Unit-Tests 99 / 1318 grün, Playwright chromium `online` + `admin` + `return-feedback` 25/25.
- 2026-12-12: PR #12 gemergt; Nachtrag auf `master` 87dd1c9 (sqlite.test schließt die Datenbank, Windows EPERM). E2E auf `master` grün, Tag `v0.83.0` vorhanden. Phase abgeschlossen.

## Offene Punkte
- Große Ansichten aufteilen (Backlog E, Punkt e) bleibt offen.
- ~~Nach dem Merge: E2E auf `master` und Tag `v0.83.0`~~ erledigt (E2E grün, Tag gesetzt).
