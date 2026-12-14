# Phase 125: Seasons – neue Season per Knopf, Siegbedingung, „Meine Seasons“

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14 (Version 0.96.0) (Backlog „Seasons bzw. Spielende“, offene Punkte nach Phase 104)

## Ausgangslage
Seit Phase 90 endet eine Season zum angekündigten Termin, wird eingefroren und archiviert. Eine neue Season brauchte danach einen Server-Neustart mit neuem Spielstand (SSH). Eine Siegbedingung gab es nicht, und Spieler sahen ihre früheren Seasons nur in der Hall of Fame (Phase 104), nicht im eigenen Konto.

## Ziel & Scope
- **Admin-Knopf „Neue Season starten“** (Admin → Seasons, mit Bestätigung): beendet eine laufende Season (Archiv wie beim Termin), startet sofort eine frische Galaxie mit neuem Seed und den konfigurierten KI-Gegnern (`AI_OPPONENTS`), ohne Server-Neustart. Alle Verbindungen werden mit `CLOSE_CODE_NEW_SEASON` (4002) getrennt; Clients verbinden neu und treten neu bei (Konten bleiben, Imperien nicht).
- **Siegbedingung:** Hält ein Imperium mindestens `seasonVictoryShare` Prozent aller Punkte `SEASON_VICTORY_HOLD_TICKS` (48) Ticks am Stück, frühestens ab Tick `SEASON_VICTORY_MIN_TICK` (480), endet die Season mit diesem Sieger. Einstellung im Admin-Bereich (Servereinstellung, 0 = aus, Vorgabe aus `SEASON_VICTORY_SHARE`, Standard 0).
- **„Meine Seasons“ im Konto:** beendete Seasons, in denen das Konto ein Imperium hatte, mit Platz, Punkten, Rasse und Enddatum (`ACCOUNT_SEASONS_QUERY` → `ACCOUNT_SEASONS`).
- **Nicht** im Scope: Erfolge je Konto (eigener Backlog-Eintrag „Achievements“), mehrere Welten gleichzeitig.

## Entscheidungen
- **Neustart im laufenden Prozess** (`GameRoom.restart`): Spielstand, Chat-Dienst, Match-ID und Admin-Protokoll werden ersetzt; Kontodatenbank, Season-Archiv und Berichtsarchiv bleiben (die Berichte gehören zur alten Match-ID). So braucht der Betreiber kein SSH, und die Deploy-Skripte bleiben unverändert.
- **Verbindungen trennen statt umschalten:** Jeder Client hat Sicht, Chat-Historie und Beitrittsdaten der alten Season im Speicher; ein sauberer Neuaufbau ist einfacher und sicherer als ein Zurücksetzen jedes Zustands. Der Client verbindet sich wie nach einem Serverneustart neu.
- **Siegbedingung standardmäßig aus:** Sie ändert die Spielregeln der laufenden Season; der Betreiber schaltet sie bewusst ein. Prozentwert als Servereinstellung (wie das Season-Ende), Haltedauer und Mindest-Tick als Balancing in `constants/rules.ts`.
- **Sieger = Halter der Serie:** Die Serie (`victoryStreak`) gehört dem Führenden; wechselt die Führung oder fällt der Anteil unter die Schwelle, beginnt sie neu. Mindest-Tick verhindert einen Sieg in der Startphase, wenn wenige Imperien fast gleich viele Punkte haben. Serie und Sieger stehen im Raum-Snapshot und überstehen einen Neustart.
- **Anzeige:** Laufende Serie im Season-Hinweis („X hält Y % – Sieg in Z Ticks“), nach dem Ende „gewonnen von X“. Reine Funktionen in `game-core/src/victory.ts`, damit Server und Client gleich rechnen.
- **„Meine Seasons“** aus der vorhandenen Abschlussrangliste (`standings.account_id`), ohne neue Tabelle.
- **Version:** in die offene Version 0.96.0 eingearbeitet (noch kein Tag); Protokollversion 49 → 50 (neue Nachrichten, neue Felder in `SeasonSchedule`), Spielstand unverändert.

## Arbeitspakete
- [x] game-core: `victory.ts`, Werte in `constants/rules.ts`, Protokoll (`ADMIN_SEASON_NEW`, `ACCOUNT_SEASONS_QUERY`, `ACCOUNT_SEASONS`, `seasonVictoryShare`, `CLOSE_CODE_NEW_SEASON`), Unit-Tests `victory.test.ts`
- [x] Server: `GameRoom.restart`/`updateVictory`, `startNewSeason`, Handler, `SeasonStore.accountSeasons`, Konfiguration `SEASON_VICTORY_SHARE`; Server-Tests `server/seasons.test.ts`, `handlers.test.ts`
- [x] Web: Knopf mit Bestätigung im Admin-Bereich, Siegbedingung im Season-Hinweis, Panel „Meine Seasons“ im Konto, Texte DE/EN; Tests `render.test.tsx`, `seasonEnd.test.tsx`
- [x] Browser-Tests: `online/accounts.spec.ts` (Meine Seasons), `mobile/admin.spec.ts` (Neue Season: Bestätigen/Abbrechen), `mobile/online.spec.ts` (Konto); Screenshot Konto geprüft
- [x] CHANGELOG und Neuigkeiten 0.96.0

## Statuslog
- 2026-12-14: umgesetzt. Typecheck grün, `npm test` 124 Dateien / 1593 Tests grün, Web-Build grün; Playwright `accounts` (chromium), `mobile/admin` „Seasons passen“ und `mobile/online` „Konto passt auf“ (mobile, iphone) grün.

## Offene Punkte
- Live testen: Siegbedingung einschalten und den Hinweis beobachten; ob 48 Ticks Haltedauer passen, nach der ersten echten Season prüfen.
- „Neue Season“ trennt alle Verbindungen; ein Hinweis im Client („Neue Season gestartet“) statt des normalen Wiederverbindens wäre schöner (klein, Backlog).
