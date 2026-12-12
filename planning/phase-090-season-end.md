# Phase 90: Seasons mit angekündigtem Ende

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (Version 0.85.0) (User, 2026-12-12, Backlog A „Seasons bzw. Spielende“ in Minimalform; die öffentliche Übersicht aus Backlog D gibt es seit Phase 88)

## Ausgangslage
Seit Phase 69/70 gibt es das Season-Archiv und die Admin-Ansicht, seit Phase 88 die öffentliche Season-Übersicht mit einem geplanten Ende aus `SEASON_END_AT` – aber nur als Anzeige. Eine Season endet bisher nur von Hand (`npm run season -- end` bei gestopptem Server), und Spieler erfahren im Spiel nichts davon.

## Ziel & Scope
- Admin kündigt das Ende im Web an (festlegen, verschieben, aufheben); gespeichert im Spielstand.
- Alle Spieler sehen das Ende im Spiel (Hinweis mit Restzeit) und auf der Startseite.
- Zum Termin: Ticks anhalten, Season als beendet markieren, speichern und archivieren; danach eingefroren (keine Aktionen, keine Admin-Änderungen, keine neuen Imperien), Ansehen, Chat und Berichte gehen weiter.
- **Nicht** im Scope: automatischer Start der nächsten Season, Admin-Knopf „neue Season starten“, Siegbedingung, Hall of Fame, „meine Seasons“ im Konto.

## Entscheidungen (User, 2026-12-12)
- **Neustart:** von Hand durch den Betreiber (Entscheidungskarte): Welt bleibt eingefroren, bis `npm run season -- end` und ein Neustart die nächste Partie anlegen.
- **Ankündigung** (Vorschlag, ohne Widerspruch): Admin-Ansicht „Seasons“, Hinweis über dem offenen Reiter im Onlinespiel, Startseite.
- `SEASON_END_AT` bleibt nur Vorgabe beim Start (wenn noch kein Ende angekündigt, nicht beendet und in der Zukunft), damit ein abgelaufener Wert nicht in die nächste Season wandert.
- Betriebsgrenze `SEASON_END_MAX_DAYS` = 366 im Server-Handler (fängt Tippfehler im Jahr ab), keine Balancing-Konstante.
- Version 0.85.0, Protokoll 41 (Server, Protokoll und Spielstand betroffen), beides zusammen mit Phase 89, weil 0.85.0 beim Zusammenführen noch nicht veröffentlicht war.

## Arbeitspakete
- [x] Protokoll: `ADMIN_SEASON_SCHEDULE`, `SEASON_UPDATE`, `SeasonSchedule` in `WELCOME`, Fehlercode `SEASON_ENDED`, `parseServerMessage` mit typisiertem Record
- [x] Server: `GameRoom` (`season`, `scheduleEnd`, `endDue`, `end`, Sperren), Spielstand `endsAt`/`endedAt`, Zeitgeber plant Tick bzw. Ende, `endSeason()` archiviert, `/health` bleibt ok, `season end` behält das Ende, `main.ts` ergänzt keine KI in beendeter Welt
- [x] Web: `SeasonEndNotice`, Statusleiste „Season beendet“, Formular in `AdminSeasons`, Startseite „beendet am …“, Texte de/en
- [x] Tests: Room, Server (Ankündigen, Ablehnen, Ende per Zeitgeber, Einfrieren, Archiv, /health, Vorgabe), Protokoll, Client (Reducer, Restzeit, Hinweis), E2E `admin.spec.ts` und `mobile.spec.ts`
- [x] Version 0.85.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Typecheck grün, Unit-Tests grün (siehe PR). Browser-Tests: `admin.spec.ts` „Season“ (2) und `online.spec.ts` komplett (13) auf chromium, `mobile.spec.ts` „Seasons passen“ und „Startbildschirm“ auf mobile (412/360) grün; `iphone` läuft nur auf GitHub. Screenshots geprüft.
- 2026-12-12: master mit Phase 89 (0.85.0, Protokoll 41, noch ohne Tag) zusammengeführt. Laut Versionsregel landet Phase 90 in der offenen Version 0.85.0 (gemeinsamer CHANGELOG- und Neuigkeiten-Eintrag), Protokoll bleibt 41. Typecheck grün, Unit-Tests 1.356 grün, Browser-Tests „Season“ (admin, mobile) grün.
- 2026-12-12: Zusammen mit Phase 91 (Allianzen) auf master gemergt; alle drei Phasen in 0.85.0, Protokoll 41. Typecheck grün, Unit-Tests 1379 grün, Browser-Tests (Allianz, Season, Nexium, Markt, online, mobile/iphone) grün.

## Offene Punkte
- Admin-Knopf „Neue Season starten“ (Partie im laufenden Betrieb austauschen) – bewusst nicht in dieser Phase.
- Endrangliste für Spieler bzw. Hall of Fame nach dem Ende (heute zeigt die eingefrorene Rangliste den Endstand).
- Nach dem Mergen: Ende auf dem Live-Server in der Admin-Ansicht ankündigen, sobald ein Termin feststeht.
