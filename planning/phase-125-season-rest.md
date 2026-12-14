# Phase 125: Seasons – neue Season per Knopf, Siegbedingung, „Meine Seasons“

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14, überarbeitet 2026-12-14 (automatischer Start der nächsten Season) (Version 0.96.0) (Backlog „Seasons bzw. Spielende“, offene Punkte nach Phase 104)

## Ausgangslage
Seit Phase 90 endet eine Season zum angekündigten Termin, wird eingefroren und archiviert. Eine neue Season brauchte danach einen Server-Neustart mit neuem Spielstand (SSH). Eine Siegbedingung gab es nicht, und Spieler sahen ihre früheren Seasons nur in der Hall of Fame (Phase 104), nicht im eigenen Konto.

## Ziel & Scope
- **Admin-Knopf „Neue Season starten“** (Admin → Seasons, mit Bestätigung): beendet eine laufende Season (Archiv wie beim Termin), startet sofort eine frische Galaxie mit neuem Seed und den konfigurierten KI-Gegnern (`AI_OPPONENTS`), ohne Server-Neustart. Alle Verbindungen werden mit `CLOSE_CODE_NEW_SEASON` (4002) getrennt; Clients verbinden neu und treten neu bei (Konten bleiben, Imperien nicht).
- **Siegbedingung:** Hält ein Imperium mindestens `seasonVictoryShare` Prozent aller Punkte `SEASON_VICTORY_HOLD_TICKS` (48) Ticks am Stück, frühestens ab Tick `SEASON_VICTORY_MIN_TICK` (480), endet die Season mit diesem Sieger. Einstellung im Admin-Bereich (Servereinstellung, 0 = aus, Vorgabe aus `SEASON_VICTORY_SHARE`, Standard 0).
- **Automatischer Start der nächsten Season (Überarbeitung 2026-12-14, Entscheidung des Users):** Endet die Season zum geplanten Termin oder durch die Siegbedingung, wird sie wie bisher eingefroren und archiviert; danach startet automatisch die nächste Season auf demselben Weg wie der Knopf (`startNewSeason`). Optionaler Startzeitpunkt `nextStartsAt` (Admin → Seasons, neben dem Ende): leer = sofort beim Ende, sonst Pause mit eingefrorener alter Galaxie bis dahin. Der Knopf startet weiterhin sofort, auch während der Pause.
- **Anzeige:** Season-Hinweis nennt, was nach dem Ende kommt („… danach startet sofort die nächste Season“ bzw. „Die nächste Season startet am …“); während der Pause „Season beendet – die nächste Season startet am … (in …)“.
- **Hinweis „Neue Season gestartet“:** einmalig nach dem Wechsel, auf dem Beitrittsbildschirm (Text) und im Spiel (Verweise auf Hall of Fame in der Rangliste und „Meine Seasons“ im Konto); auch für Spieler, die beim Wechsel nicht verbunden waren.
- **„Meine Seasons“ im Konto:** beendete Seasons, in denen das Konto ein Imperium hatte, mit Platz, Punkten, Rasse und Enddatum (`ACCOUNT_SEASONS_QUERY` → `ACCOUNT_SEASONS`).
- **Nicht** im Scope: Erfolge je Konto (eigener Backlog-Eintrag „Achievements“), mehrere Welten gleichzeitig.

## Entscheidungen
- **Neustart im laufenden Prozess** (`GameRoom.restart`): Spielstand, Chat-Dienst, Match-ID und Admin-Protokoll werden ersetzt; Kontodatenbank, Season-Archiv und Berichtsarchiv bleiben (die Berichte gehören zur alten Match-ID). So braucht der Betreiber kein SSH, und die Deploy-Skripte bleiben unverändert.
- **Verbindungen trennen statt umschalten:** Jeder Client hat Sicht, Chat-Historie und Beitrittsdaten der alten Season im Speicher; ein sauberer Neuaufbau ist einfacher und sicherer als ein Zurücksetzen jedes Zustands. Der Client verbindet sich wie nach einem Serverneustart neu.
- **Siegbedingung standardmäßig aus:** Sie ändert die Spielregeln der laufenden Season; der Betreiber schaltet sie bewusst ein. Prozentwert als Servereinstellung (wie das Season-Ende), Haltedauer und Mindest-Tick als Balancing in `constants/rules.ts`.
- **Sieger = Halter der Serie:** Die Serie (`victoryStreak`) gehört dem Führenden; wechselt die Führung oder fällt der Anteil unter die Schwelle, beginnt sie neu. Mindest-Tick verhindert einen Sieg in der Startphase, wenn wenige Imperien fast gleich viele Punkte haben. Serie und Sieger stehen im Raum-Snapshot und überstehen einen Neustart.
- **Anzeige:** Laufende Serie im Season-Hinweis („X hält Y % – Sieg in Z Ticks“), nach dem Ende „gewonnen von X“. Reine Funktionen in `game-core/src/victory.ts`, damit Server und Client gleich rechnen.
- **„Meine Seasons“** aus der vorhandenen Abschlussrangliste (`standings.account_id`), ohne neue Tabelle.
- **Startzeitpunkt nur mit Ende** und danach (`SEASON_NEXT_START_WITHOUT_END`, `SEASON_NEXT_START_BEFORE_END`, höchstens `SEASON_END_MAX_DAYS` entfernt → `SEASON_END_TOO_FAR`). Ohne Ende hätte der Hinweis nichts, worauf er sich bezieht; endet die Season vorher durch die Siegbedingung, gilt die Pause bis zum gesetzten Start.
- **Pause im Raum-Snapshot** (`nextStartsAt`, wie `endsAt`/`endedAt`), damit sie einen Neustart übersteht; `schedule()` plant nach dem Ende nur noch `scheduleRestart()` (gleiche Kappung auf ~24,8 Tage wie beim Ende). Ist der Start beim Hochfahren schon vorbei, startet die Season sofort.
- **Bestandsschutz:** Der automatische Start ohne Pause passiert direkt beim Beenden (`seasonOver`). Eine Season, die vor dieser Version ohne Startzeitpunkt endete, bleibt nach einem Deploy eingefroren, bis der Admin den Knopf drückt – ein Deploy startet also keine Season ungewollt neu.
- **Season-Wechsel im Client erkennen:** über den Start der Season (`SeasonSchedule.startedAt`, zusätzlich `AUTH_OK.seasonStartedAt`, weil Spieler nach dem Wechsel ohne Imperium auf dem Beitrittsbildschirm landen) statt der Match-ID, die Clients nicht kennen und die öffentlich nicht gezeigt wird. Der Client merkt sich den Wert je Server im localStorage (`quadrant-reign.seasonSeen`); ein anderer Wert = neue Season. Der erste Besuch auf einem Server zählt nicht als Wechsel. So reagiert der Hinweis nicht nur auf `CLOSE_CODE_NEW_SEASON`.
- **Version:** in die offene Version 0.96.0 eingearbeitet (noch kein Tag); Protokollversion 49 → 50 (neue Nachrichten, neue Felder in `SeasonSchedule`), Spielstand unverändert.

## Arbeitspakete
- [x] game-core: `victory.ts`, Werte in `constants/rules.ts`, Protokoll (`ADMIN_SEASON_NEW`, `ACCOUNT_SEASONS_QUERY`, `ACCOUNT_SEASONS`, `seasonVictoryShare`, `CLOSE_CODE_NEW_SEASON`), Unit-Tests `victory.test.ts`
- [x] Server: `GameRoom.restart`/`updateVictory`, `startNewSeason`, Handler, `SeasonStore.accountSeasons`, Konfiguration `SEASON_VICTORY_SHARE`; Server-Tests `server/seasons.test.ts`, `handlers.test.ts`
- [x] Web: Knopf mit Bestätigung im Admin-Bereich, Siegbedingung im Season-Hinweis, Panel „Meine Seasons“ im Konto, Texte DE/EN; Tests `render.test.tsx`, `seasonEnd.test.tsx`
- [x] Browser-Tests: `online/accounts.spec.ts` (Meine Seasons), `mobile/admin.spec.ts` (Neue Season: Bestätigen/Abbrechen), `mobile/online.spec.ts` (Konto); Screenshot Konto geprüft
- [x] CHANGELOG und Neuigkeiten 0.96.0
- [x] Überarbeitung: Protokoll (`nextStartsAt`, `startedAt`, `AUTH_OK.seasonStartedAt`, ohne neue Protokollversion), `GameRoom` (`nextStart`, `restartDue`, Snapshot), Server (`seasonOver`, `scheduleRestart`), Handler-Prüfungen; Tests `room.test.ts`, `server/seasons.test.ts` (Start beim Ende mit/ohne Pause, nach Sieg mit/ohne Pause, Knopf in der Pause, ungültige Startzeitpunkte, Pause übersteht Neustart), `protocol.test.ts`
- [x] Überarbeitung Web: Feld „Start der nächsten Season“ im Admin-Bereich, Season-Hinweis mit nächstem Start und Pause, `NewSeasonNotice` + `seasonSeen.ts`; Tests `seasonEnd.test.tsx`, `render.test.tsx`; Browser-Tests `online/season.spec.ts` (Hinweis mit nächstem Start und Pause per `routeSeason`, „Neue Season gestartet“ per `rememberOlderSeason`), `mobile/admin.spec.ts` (Startzeitpunkt-Feld), `mobile/online.spec.ts` (Hinweis passt); Screenshots geprüft
- [x] Backlog-Eintrag „Neue Season gestartet“ erledigt

## Statuslog
- 2026-12-14: umgesetzt. Typecheck grün, `npm test` 124 Dateien / 1593 Tests grün, Web-Build grün; Playwright `accounts` (chromium), `mobile/admin` „Seasons passen“ und `mobile/online` „Konto passt auf“ (mobile, iphone) grün.

- 2026-12-14: Überarbeitung (automatischer Start der nächsten Season, Pause, Hinweis „Neue Season gestartet“). Typecheck grün; Server-Tests `room` (48) und `server/seasons` (12) grün, `protocol.test.ts` grün, `seasonEnd`/`render` (76) grün; Web-Build grün; Playwright `online/season.spec.ts` (chromium, 5), `mobile/admin` „Seasons passen“, `mobile/online` „Neue Season gestartet“ und „Konto passt auf“ (mobile, iphone, 12) grün. verify: `npm test` 125 Dateien / 1632 Tests grün (`server/accounts` erwartet jetzt `AUTH_OK.seasonStartedAt`; neue Server-Tests warten per `expect.poll` statt fester Pausen, unter Last kam das Trennen später).
- 2026-12-14: veröffentlicht als v0.96.0 (Commit 6c750cf; E2E 49362353819 vollständig grün mit chromium, mobile, iphone; Release, Pages und Deploy server grün; `/health` meldet 0.96.0, Protokoll 51).

## Offene Punkte
- Live testen: Siegbedingung einschalten und den Hinweis beobachten; ob 48 Ticks Haltedauer passen, nach der ersten echten Season prüfen.
- ~~Hinweis „Neue Season gestartet“~~ → mit der Überarbeitung erledigt.
- Während der Pause lässt sich der Startzeitpunkt nicht mehr ändern (`scheduleEnd` lehnt nach dem Ende ab); nur „Neue Season starten“ geht. Bei Bedarf eigenes Verschieben in der Pause ergänzen.
- Die öffentliche Season-Übersicht auf der Startseite zeigt den geplanten Start der nächsten Season noch nicht (nur im Spiel).
- Live: Der laufende Server hat ggf. eine Season ohne Startzeitpunkt beendet; sie bleibt eingefroren, bis der Admin den Knopf drückt (Bestandsschutz).
