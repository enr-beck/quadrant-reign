# Phase 46: Weniger Grundverteidigung, Größenschutz und längerer Anfängerschutz

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-08 (Version 0.46.0, veröffentlicht 2026-12-08) (Idee des Betreibers, Backlog „Grundverteidigung der Quadranten senken oder streichen“; Test im nächsten Match)

## Ausgangslage
Jeder Quadrant bringt 5 Grundverteidigung (`QUADRANT_BASE_DEFENSE`), unabhängig von Schiffen. Bei großen Reichen macht sie
rund 40 % der Verteidigung aus und macht sie schwer angreifbar. Kleine Imperien haben gegen größere Gegner (bis zum
Doppelten innerhalb des Punktekorridors) keinen Schutz bei Verlusten: Erobert werden immer 10 % der Quadranten, und der
Verlierer verliert umso mehr Schiffe, je unterlegener er ist.

## Messung (Simulation, 2026-12-08)
Vorübergehender Eingriff in `combat.ts`/`state.ts`, nicht committet. 20 KI, je 2 passive und 2 friedlich-aktive Spieler,
5 Seeds × 3.000 Ticks (`runSimulation` aus `apps/server/src/simulateCli.ts`).

| Variante | Angriffe | Erfolg | KI-Quadranten kleinstes/Median/größtes | Gini | passiv (Start 50) | friedlich: 1. Angriff |
|---|---|---|---|---|---|---|
| heute (5, kein Größenschutz, Anfängerschutz 48) | 9.287 | 85 % | 1.142 / 11.197 / 57.818 | 0,41 | 37 | Tick 1.136 |
| 0, kein Größenschutz, 48 | 37.444 | 60 % | 1.017 / 5.900 / 30.630 | 0,44 | 23 | Tick 58 |
| 2 + Größenschutz Schiffe & Quadranten, 48 | 20.732 | 74 % | 3.222 / 8.670 / 20.255 | 0,26 | 31 | nie |
| 0 + Größenschutz Schiffe & Quadranten, 96 | 41.559 | 59 % | 2.879 / 7.369 / 14.819 | 0,23 | 49 | Tick 2.578 |
| **1 + Größenschutz Schiffe & Quadranten, 96** | **26.489** | **68 %** | **2.950 / 8.196 / 17.373** | **0,25** | **49** | **Tick 2.243** |

Befunde: Der Größenschutz wirkt fast nur über die Quadranten und senkt die Ungleichheit stark; Schiffe zusätzlich zu
schützen hilft friedlichen Spielern. Neulinge schützt er nicht (direkt nach dem Anfängerschutz sind alle gleich groß) –
das leistet der längere Anfängerschutz: Danach sind passive Neulinge aus dem Punktekorridor herausgefallen. Die
Grundverteidigung steuert vor allem die Zahl der Kämpfe (1 ≈ 2,9×, 0 ≈ 4,5× so viele wie heute).

## Ziel & Scope
- Grundverteidigung 1 statt 5 je Quadrant.
- **Größenschutz:** Ist der Angreifer größer (Punkte), verliert der Verteidiger nur (1/r)² seiner Schiffs- und
  Quadrantenverluste, r = Punkte Angreifer / Punkte Verteidiger (bei doppelt so großem Angreifer 25 %). Wirkt zusätzlich
  zum Angriffs-Status (gelb/rot).
- Anfängerschutz 96 statt 48 Ticks (der Zusatz für Nachzügler kommt wie bisher dazu).
- Kampfrechner, Kampfbericht, Hilfe und Doku zeigen bzw. erklären das.
- **Nicht** im Scope: KI-Zielwahl nach Größenschutz (in der Simulation ohne), Änderungen am Punktekorridor
  (Backlog „Angriffsschutz nur nach unten“), Grundverteidigung als Serverkonfiguration.

## Entscheidungen
- **Variante** vom User gewählt (2026-12-08) nach Vergleich 0 / 1: Grundverteidigung 1, Größenschutz für Schiffe und
  Quadranten mit Exponent 2, Anfängerschutz 96. Die Konstante `QUADRANT_BASE_DEFENSE` bleibt, damit sich 0–2 schnell
  einstellen lassen.
- **Punkte:** `getEmpireScore` zum Zeitpunkt des Kampfs (Angreifer inklusive seiner Flotten, wie im Korridor).
- **Rechnung:** `settleBattle` bekommt den Größenfaktor zusätzlich zum Angriffs-Status-Faktor; echter Kampf und
  Kampfrechner nutzen also dieselbe Formel. Im Rechner kommen die Punkte des Ziels aus der Galaxie, bei unbekanntem Ziel
  geschätzt aus den eingegebenen Werten.
- **Kampfbericht:** neues optionales Feld `defenderSizeFactor` (nur wenn < 1). Kein neues Spielstandformat nötig.
- **Version:** Minor 0.46.0 (Balancing und Kampfregel des Servers ändern sich; Test im nächsten Match).

## Arbeitspakete
- [x] game-core: Konstanten, `getSizeProtectionFactor`, `settleBattle`/`resolveBattle`, `simulateCombat`, Bericht
- [x] Unit-Tests: Faktor, Kampf mit Größenschutz (Schiffe, Quadranten, mit Angriffs-Status), Rechner = Kampf
- [x] Web: Kampfrechner (Faktor anzeigen), Kampfbericht, Texte in `de.ts`/`en.ts`, Hilfe
- [x] Doku `docs/gameplay*.md` (`npm run docs`), README falls nötig
- [x] Browser-Tests (Kampfrechner, Kampfbericht)
- [x] Version 0.46.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-08: Phase angelegt, Simulation siehe oben.
- 2026-12-08: Umgesetzt. Typecheck ✅, Unit-Tests ✅ (game-core 505, server 172, web 240), Build ✅, `npm run e2e` komplett (lokal, da der Anfängerschutz viele Ansichten betrifft): 171 ✅, 4 ❌ im Smartphone-Test des Kampfrechners (Flotte daheim gewinnt mit Grundverteidigung 1 schon sicher, „+n“ fehlte) → Test angepasst, danach 4/4 ✅.

## Implementierungsnotizen
- `getSizeProtectionFactor(attackerScore, defenderScore)` in `protection.ts`; `getEmpireScore` nimmt jetzt `Pick<Empire, 'quadrants' | 'buildings' | 'ships' | 'fleets'>` (für die Schätzung im Rechner ohne Flotten).
- `settleBattle(…, siegeFactor, sizeFactor = 1)`: beide Faktoren wirken multipliziert auf Schiffsverluste und Eroberung des Verteidigers; `resolveBattle` nimmt die Punkte zum Kampfzeitpunkt.
- `simulateCombat` hat jetzt ein Optionsobjekt (`siege`, `attackerScore`, `defenderScore`, `variance`) und liefert `sizeFactor`.
- Tests mit festen 48 Ticks Anfängerschutz nutzen jetzt `NEWBIE_PROTECTION_TICKS` (Browser-Tests, Simulationstest); der Admin-Render-Test prüft „Keine Flotte auf dem Hinflug“ nur noch, wenn keine Flotte anfliegt.
- Kampfrechner (en): „Attack status“ → „Siege status“ wie in der Galaxie.

## Offene Punkte
- Nach dem Test-Match auswerten: Zahl der Kämpfe, Abstände, Rückmeldungen der Spieler; ggf. Grundverteidigung 0 oder 2.
