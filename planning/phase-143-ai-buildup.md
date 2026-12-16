# Phase 143: KI-Aufbauphase im Anfängerschutz

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-16 (in offene Version 0.103.0 eingearbeitet; User nach Season-Start: „Pseudonormalo ist schon wieder weit voraus bei den Quadranten“)

## Ausgangslage
Die KI baute vom ersten Tick an ihren breiten Endspiel-Mix (nur ~17–24 % Raumhäfen; Docks, Späher-Stationen, Hallen, Naniten, Bunker, Hangar, Geheimdienst) und Schiffe, und sie annektierte erst, wenn ihre Flotte `AI_ANNEX_MIN_FLEET_SHARE` (50 %) des Flottenziels erreichte. Im Anfängerschutz (`NEWBIE_PROTECTION_TICKS` = 96) kann sie aber niemand angreifen. Die KI kannte ihren eigenen Schutz nicht (`isNewbieProtected` kam in `ai.ts` nicht vor). Simulation vorher: 50 Quadranten bis etwa Tick 50, 65 bei Tick 100, 104 bei Tick 200. Menschen wie Pseudonormalo bauen in dieser Zeit fast nur Raumhäfen und Quadranten.

## Ziel & Scope
- Im Schutz wächst die KI schnell (Raumhäfen, Quadranten), ohne Schiffe.
- Rechtzeitig vor Schutzende baut sie die Gebäude, die die Flotte braucht (Konstruktionshallen, fehlende Titanium-Minen, Docks), und danach die Flotte, die zum Schutzende fertig ist.
- **Nicht** im Scope: Abriss überzähliger Raumhäfen nach dem Schutz (der vorhandene `aiDemolish` gleicht Minen/Raumhäfen langsam an), Änderungen an der Schutzregel selbst.

## Entscheidungen
- **Drei Stufen im Schutz** (`aiProtectionStage`), Zeitpunkte aus den Bauzeiten des Imperiums statt fester Ticks (User: „noch später, wenn man Schiffe schneller bauen kann“):
  - **Aufbau:** nur Raumhäfen und Minen (Minen höchstens `AI_BUILDUP_MAX_MINE_SHARE` = 20 %), keine Schiffe, Annexion ohne Flottenbedingung (`AI_BUILDUP_ANNEX_FREE_SHARE` 0,4, `…_MAX_GROWTH_PER_TURN` 0,2, `…_BUDGET_SHARE` 1).
  - **Vorbereitung** ab `aiPrepareTicks` = Aufrüsten + Bauzeit einer Konstruktionshalle vor Schutzende: feste Reihenfolge Docks → Konstruktionshallen (wenn `aiHallsWorthIt`) → fehlende Minen (`aiPrepareExtraMines`) → übrige → Raumhäfen; Späher-Stationen, Naniten usw. bleiben, wie sie sind. Noch keine Schiffe. Annexion wie im Aufbau nur, solange neue Quadranten (`ANNEX_TICKS`) vor dem Aufrüsten ankommen (`aiBuildupAnnex`), sonst nähmen sie den Schiffen die Credits.
  - **Aufrüsten** ab `aiArmamentTicks` = Bauzeit des stärksten Angriffs- und Verteidigungsschiffs (Rasse, `modularShipyards`; ohne Spezialschiffe, die eine im Schutz unerreichbare Stufe-3-Forschung brauchen) + `AI_BUILDUP_ARMAMENT_EXTRA_TICKS` vor Schutzende: Schiffe mit vollem Budget (`AI_BUILDUP_ARMAMENT_SHIP_BUDGET_SHARE` = 1), Annexion wieder mit Flottenbedingung.
  - Vorzeitiges Schutzende (`END_PROTECTION`) → sofort normal.
- **Minenbedarf** (User: Minen rechtzeitig, falls Titanium für die Verteidigungsschiffe fehlt): Titanium der Schiffe bis zum Flottenziel (`aiShipDemand`), skaliert auf den Teil der Flotte, den die Credits bis Schutzende bezahlen; minus Vorrat über der Rücklage und Förderung bis Schutzende; geteilt durch die Förderung einer neuen Mine ab ihrer Fertigstellung. Ohne die Skalierung baute die KI in der Probe 31 Minen und hatte 41.000 Titanium übrig.
- **`AI_BUILDUP_ARMAMENT_EXTRA_TICKS` = 0** (User-Vorschlag: Aufrüsten ab Tick 76 reicht). Gemessen 0/5/10 (4 Seeds, 600 Ticks): Quadranten bei Tick 600 1037 / 945 / 933, Schiffe bei Tick 125 13 / 14 / 16 % der Punkte, Angriffe auf die KI 2,08 / 2,12 / 2,10 je 100 Ticks. Mit 0 ist nur der erste Auftrag bis Schutzende fertig, der Rest kurz danach; die ersten Angriffe auf KIs kommen ohnehin erst ab Tick ~109.
- **Version:** in die offene Version 0.103.0 eingearbeitet (Tag `v0.103.0` existiert noch nicht); Spielstand und Protokoll unverändert, betrifft die Server-KI (Minor-Version, Deployment mit dem Tag).

## Arbeitspakete
- [x] game-core: `aiProtectionStage`, `aiArmamentTicks`, `aiPrepareTicks`, `aiInBuildup`, `aiBuildupAnnex`, `aiPrepareExtraMines`, Ziele für Aufbau/Vorbereitung in `aiBuildingTargets`, Reihenfolge in `aiBuild`, `aiAnnex`, `aiBuildShips`; Werte in `constants/ai.ts`
- [x] Unit-Tests: `test/aiBuildup.test.ts` (Stufen, Zeitpunkte je Rasse/Forschung, Ziele, Reihenfolge, Minenbedarf, Schiffe, Annexion, ganze Schutzzeit); bestehende KI-Tests für das Verhalten nach dem Schutz mit `protectionOver: true`
- [x] `simulate`: Quadranten Ø je Gruppe im Verlauf (`Qu.`)
- [x] Server-Test Siegbedingung: Sieg nicht mehr tick-genau bei `SEASON_VICTORY_MIN_TICK` erwartet (Führungswechsel durch die neue KI)
- [x] CHANGELOG, Neuigkeiten (de/en) in 0.103.0

## Statuslog
- 2026-12-16: Phase angelegt. Simulation vorher (6 Seeds, 300 Ticks, Abschnitte 25): KI-Quadranten 50/50/58/65 bei Tick 25/50/75/100, 175 bei Tick 300; 600 Ticks (4 Seeds): 741.
- 2026-12-16: Erster Entwurf (nur Aufbau, Aufrüsten 30 Ticks vor Ende): Tick 100 94, Tick 600 1002 Quadranten, Flotte bei Tick 100 aber nur 5 % der Punkte. Probe zeigte: In der Vorbereitung fehlte Platz, Hallen kamen erst bei Tick 80.
- 2026-12-16: Drei Stufen mit fester Reihenfolge, skaliertem Minenbedarf und Annex-Fenster; Zeitpunkte aus Bauzeiten, Puffer 0. Simulation (6 Seeds, 300 Ticks): 50/56/90/90 bei Tick 25–100, 280 bei Tick 300; 600 Ticks: 1037 Quadranten (aktive Simulationsspieler nutzen dieselbe KI: 1004 → 1406). Angriffe auf die KI 2,05 → 2,08 je 100 Ticks, kein Verfall. Typecheck grün, Unit-Tests 1850/1850.

## Offene Punkte
- Live beobachten: Abstand der KI zu Spitzenspielern bei Schutzende und danach; werden KIs direkt nach Schutzende häufiger erobert (Flotte zum Schutzende kleiner als vorher)?
- Nach dem Schutz bleiben viele Raumhäfen; `aiDemolish` tauscht im 600-Tick-Lauf ~174 Gebäude je 4 Seeds zu Minen um. Falls das live auffällt, Abriss/Umbau in andere Einrichtungen prüfen (Backlog „KI reißt gezielt Gebäude ab“).
