# Phase 104: Endrangliste und Hall of Fame

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12, Version 0.89.0 (offener Punkt aus Phase 90, Backlog A „Seasons“; Wunsch von Enrico vor dem ersten angekündigten Season-Ende)

## Ausgangslage
Nach dem Season-Ende (Phase 90) zeigt nur die eingefrorene Rangliste den Endstand, und nur bis zum Neustart. Frühere Sieger sieht kein Spieler; die Endranglisten liegen nur im Archiv (`seasons.db`) und in der Admin-Ansicht.

## Ziel & Scope
- Hall of Fame: je beendeter Season der Sieger und die komplette Endrangliste.
- Auf der Startseite (unter der Season-Übersicht, ohne Anmeldung) und im Spiel im Reiter Rangliste (nur online).
- Rangliste heißt nach dem Ende „Endstand der Season“, mit Hinweis.
- **Nicht** im Scope: Siegbedingung, „meine Seasons“ im Konto, Erfolge je Konto, Admin-Knopf „neue Season starten“.

## Entscheidungen
- **Umfang (Enrico, Entscheidungskarte 2026-12-12):** komplette Endrangliste je beendeter Season; Sieger ist Platz 1, auch ein KI-Imperium (bei Punktgleichstand mehrere). Verworfen: „Top 3 Menschen + Top 10“ und „Platz 1 + Top 10“.
- **Transport:** Erweiterung von `SEASONS_INFO` (`PublicSeason.standings`), keine neue Nachricht; im Spiel holt `OnlineHallOfFame` die Übersicht über eine kurze eigene Verbindung wie die Startseite und lädt neu, wenn die Season endet.
- **Datenschutz:** `PublicStanding` nur mit dem, was die Rangliste im Spiel ohnehin zeigt (Platz, Punkte, Name, Rasse, Wappen, KI, Quadranten), ohne Imperiums- oder Konto-Kennungen.
- **Anzeige:** Endrangliste in `<details>` eingeklappt (lange Listen mit vielen KI-Imperien), Sieger darüber; `table.data` mit `data-label` für die Kartenansicht.
- **Version:** Minor 0.89.0 (Server und Protokoll 44 → 45); Spielstand unverändert. Liegt nach 0.88.2 (Phase 103, PR #25). Ist 0.88.2 beim Mergen noch nicht getaggt, werden beide Einträge zu 0.89.0 zusammengelegt.

## Arbeitspakete
- [x] game-core: `PublicStanding`, `PublicSeason.standings`, `PROTOCOL_VERSION` 45, `getSeasonWinners`/`SEASON_WINNER_RANK`
- [x] Server: `publicSeasons` füllt `standings` aus dem Archiv bzw. für die beendete laufende Season aus dem Spielstand
- [x] Unit-Tests: `ranking.test.ts` (Sieger), `apps/server/test/seasons.test.ts` (Endrangliste ohne Kennungen, laufende erst nach dem Ende)
- [x] Web: `components/HallOfFame.tsx` (`HallOfFame`, `OnlineHallOfFame`, `endedSeasons`), `SeasonOverview`, `Ranking.tsx`, Texte `ranking.hallOfFame`, `finalTitle`, `finalNote` (de/en), Styles mit Theme-Variablen
- [x] Browser-Tests: `online.spec.ts` (Startseite mit gestellter Antwort `routeHallOfFame`, Rangliste ohne beendete Season), `mobile/start-nav.spec.ts` (Hall of Fame passt); Screenshots geprüft
- [x] Version 0.89.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Typecheck grün; Unit-Tests 1449/1449; Build grün; Playwright chromium (online.spec „Hall of Fame|Season-Übersicht“ 3/3) und mobile (start-nav „Hall of Fame|Startbildschirm“ 4/4) grün. `iphone` läuft nur auf GitHub.

## Offene Punkte
- Nach dem Deployment (Minor-Tag): Startseite des Live-Servers öffnen; bis zum ersten Season-Ende steht dort nur „Noch keine beendete Season“ in der Rangliste.
