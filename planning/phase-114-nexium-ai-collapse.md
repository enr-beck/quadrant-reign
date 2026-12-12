# Phase 114: KI-Einbruch von Korund und Sylphen nach Nexium-Synthese

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (Version 0.89.0) (Vergleichssimulation zu den Spezialschiffen, User, 2026-12-12; Backlog „Beobachten: Nexium und Spezialschiffe“)

## Ausgangslage
Eine Vergleichssimulation (1.500 Ticks, 12 Seeds, 20 KI, temporäres Skript auf Basis von `runSimulation`) sollte den Nutzen der Spezialschiffe messen. Dabei fiel auf: Sobald die KI von Korund und Sylphen Nexium-Synthese 2 erforscht (hier nach den ersten vier Schritten ihres Forschungsplans eingefügt), enden sie mit rund einem Viertel der Quadranten – unabhängig von Sonderprojekten und Spezialschiffen:

| KI | ohne | nur Nexium-Synthese 2 | + Sonderprojekte, ohne Schiffe |
|---|---|---|---|
| Korund | 4.518 | 1.196 | 1.167 |
| Sylphen | 4.875 | 1.539 | 1.343 |
| Chitari (Vergleich) | 4.014 | 3.768 | 3.698 |
| Terraner (Vergleich) | 6.280 | 6.250 | 6.047 |

Im normalen KI-Plan steht Nexium-Synthese 2 (Voraussetzung für Sonderprojekte) vor dem ersten Ebene-3-Schritt; die 600-Tick-Simulationen der Phasen 92/93 reichten nicht so weit. In längeren Runden auf dem Live-Server dürften Korund- und Sylphen-KIs deshalb ebenso einbrechen.

Vermutung (noch nicht belegt): Raffinerien (50 Ti + 200 Cr je Tick) oder der Nexium-Einkauf der KI belasten Rassen, deren Schiffe nur Titanium kosten.

## Ziel & Scope
- Ursache finden (Zeitreihen je Rasse: Quadranten, Einkommen, Vorräte, Raffinerien, Nexium-Käufe).
- KI so korrigieren, dass Nexium-Synthese keine Rasse ruiniert; Korrektur per Simulation belegen (ohne/mit Nexium-Synthese für alle Rassen).
- Ist die Ursache eine Spielregel (z. B. Raffinerie für bestimmte Rassen grundsätzlich unrentabel), Vorschlag an den User statt eigenmächtiger Regeländerung.
- **Nicht** im Scope: Werte der Spezialschiffe (eigener Schritt danach), dauerhafte Simulations-Option für den Spezialschiff-Vergleich (ggf. hier mit erledigen, wenn sie für den Nachweis ohnehin nötig ist).

## Entscheidungen
- **Version:** in die offene Version 0.89.0 eingearbeitet (noch nicht veröffentlicht); Protokollversion bleibt.

## Arbeitspakete
- [x] Ursache per Simulation eingrenzen, Ergebnis im Statuslog
- [x] game-core: Korrektur der KI (Werte in `constants/ai*.ts`)
- [x] Unit-Tests für die korrigierte KI-Regel
- [x] Nachweis per Simulation (alle Rassen, mit/ohne Nexium-Synthese)
- [x] CHANGELOG und Neuigkeiten in 0.89.0 ergänzen (`/release`)

## Statuslog
- 2026-12-12: Phase angelegt.
- 2026-12-12: **Ursache:** `aiBuildingTargets` plante Raffinerien stur nach Mix-Anteil (4–6 % der Quadranten), unabhängig vom Nexium-Bedarf. Jede Raffinerie verbraucht 50 Ti + 200 Cr je Tick; bei Korund (83 Raffinerien gegen 69 Minen) fehlte das Titanium für die Flotte, die KI annektiert aber nur mit ausreichender Flotte (`aiFleetReadyForAnnex`) und wächst sonst vor allem durch Eroberung. Das Nexium (bis 45.000) lag ungenutzt. Gegentest: Nexium-Synthese ohne Raffinerien → Korund 5.223 statt 1.296 Quadranten. Verstärkt wurde es durch den Verkauf bis genau aufs Ziel: jede Forschungszahlung drückte den Vorrat darunter, und die KI plante wieder den vollen Anteil.
- 2026-12-12: **Korrektur:** Neue Raffinerien erst unter `AI_REFINERY_BUILD_BELOW` (0,5) × Nexium-Ziel und nur so viele, dass der Fehlbetrag in `AI_REFINERY_DEFICIT_TICKS` (100) gedeckt ist, höchstens bis zum Mix-Anteil; der Rest geht an die anderen Einrichtungen. Test in `nexium.test.ts`. Erster Ansatz („keine neuen, solange Vorrat ≥ Ziel“) reichte nicht (Sylphen 3.961 statt 5.022 ohne Raffinerien).
- 2026-12-12: **Nachweis** (1.500 Ticks, 12 Seeds, 20 KI, Standardprofile, vorher → nachher, Quadranten): Chitari 4.217 → 4.946, Kollektiv 9.066 → 9.131, Drakoniden 3.847 → 4.994, Korund 4.387 → 5.202, **Lumen 589 → 7.417**, **Nyxari 981 → 3.650**, Pyrarchen 3.386 → 4.308, Sylphen 4.811 → 5.329, Terraner 6.396 → 7.237, **Umbriten 1.938 → 3.883**. Raffinerien je KI z. B. Terraner 292 → 17, Korund 257 → 96. Mit erzwungener Nexium-Synthese: Korund 1.296 → 4.809, Sylphen ≈ 1.500 → 4.874.
- 2026-12-12: Typecheck ✅, Unit-Tests 1.477/1.477 ✅.
- 2026-12-12: Vorschlag User: Nexium-Produktion zeitweise pausieren. Die Pause gibt es für Spieler seit Phase 89 (`SET_REFINERIES_PAUSED`); die KI nutzt sie jetzt auch (`aiPauseRefineries`): pausiert bei Vorrat ≥ Nexium-Ziel, läuft wieder unter `AI_REFINERY_BUILD_BELOW` × Ziel, dazwischen bleibt der Zustand (Hysterese). Test in `nexium.test.ts`. Typecheck ✅, Unit-Tests 1.478/1.478 ✅. Simulation (1.500 Ticks, 12 Seeds, Quadranten Bauregel → + Pause): Drakoniden 4.994 → 5.440, Lumen 7.417 → 8.068, Pyrarchen 4.308 → 4.608, übrige im Rahmen der Streuung; am Ende sind 75–100 % der KI-Raffinerien pausiert.

## Offene Punkte
- Die KI wird dadurch deutlich größer (v. a. Lumen, Nyxari, Umbriten). Ob Angriffsdruck auf Spieler und Größenkorridor noch passen, mit `npm run simulate` (Standard 600 Ticks) und im Live-Betrieb beobachten.
- Danach: Werte der Spezialschiffe (Vergleich real/dummy lag im Rauschen, Sprungkorvette in der Simulation unterbewertet).
