# Phase 82: KI-Expansionsschub gegen schwach wirkende Gegner

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (Version 0.77.0; User, 2026-12-12)

## Ausgangslage
Die KI annektiert nur, wenn weniger als `AI_ANNEX_FREE_SHARE` (20 %) ihrer Quadranten frei sind, höchstens `AI_ANNEX_MAX_GROWTH_PER_TURN` (10 %) pro Zug und erst, wenn ihre Flotte `AI_ANNEX_MIN_FLEET_SHARE` (50 %) des Flottenziels erreicht. In der Simulation (5 Seeds × 600 Ticks) kommt die KI so im Schnitt auf 620 Quadranten, aktive friedliche Spieler auf rund 1.250. Häufigste Bremse ist die Flottenbedingung.

## Ziel & Scope
- Die KI expandiert aggressiver, solange die Gegner, die sie angreifen dürfen, beim Verhältnis Punkte je Quadrant schwach wirken.
- **Nicht** im Scope: Bedarfsplanung (`aiPlannedDemand`/`aiPlannedGrowth`) rechnet weiter mit dem normalen Wachstumsdeckel; `annexBudgetShare` der Profile bleibt.

## Entscheidungen
- **Kriterium (`aiExpansionRush`):** Schub, solange kein Imperium, das die KI laut `checkCanAttack` angreifen darf, mehr als `AI_RUSH_MAX_RIVAL_SCORE_RATIO` (1,25) × ihre eigenen Punkte je Quadrant hat. Darf sie niemand angreifen (Anfängerschutz, Korridor), gilt das als Schub. Nur öffentliche Werte (Punkte, Quadranten). Neue, unbebaute Quadranten senken die eigenen Punkte je Quadrant, der Schub regelt sich dadurch selbst ab.
- **Schwelle 1,25 statt 1:** Gemessen (Seed 1, 20 KI): Das Verhältnis stärkster Angreifer / eigene liegt zwischen KIs meist bei 1,0–1,5. Mit 1 war der Schub nur in ~20 % der Züge aktiv (+4 % Quadranten), mit 1,25 deutlich öfter.
- **Schubwerte:** `AI_RUSH_ANNEX_FREE_SHARE` 0,4, `AI_RUSH_ANNEX_MAX_GROWTH_PER_TURN` 0,2, `AI_RUSH_ANNEX_MIN_FLEET_SHARE` 0,25.
- **Version:** 0.77.0 (0.76.1 ist getaggt; KI-Verhalten läuft auf dem Server); Protokollversion bleibt.

## Arbeitspakete
- [x] game-core: `aiExpansionRush`, `aiAnnex(…, rush)`, `aiFleetReadyForAnnex(…, minShare)`, Werte in `constants.ts`
- [x] Unit-Tests: Schubwerte in `aiAnnex`/`aiFleetReadyForAnnex`, Kriterium inkl. geschütztem Gegner; bestehende Annexionstests prüfen ausdrücklich den Normalfall
- [x] Simulation vorher/nachher
- [x] Version 0.77.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Simulation `--ticks 600 --seeds 5`: KI Ø 620 → 834 Quadranten, Punkte 11.751 → 14.827; Angriffe auf KI unverändert (~3,8 je 100 Ticks); Verfall über Kapazität 8 → 15 Ticks (50 Schiffe, vernachlässigbar). Nebeneffekt: Terraner-KI zu zweitstärkster KI-Rasse 1,68× → 1,09× (Punkte; vgl. Backlog „Terraner-KI bleibt Ausreißer“, mit 10 Seeds × 1200 Ticks gegenprüfen). Typecheck ✅, Unit-Tests 1289/1289 ✅.

## Offene Punkte
- Live beobachten, ob die KI-Imperien Spieler jetzt zu schnell überholen; Stellschraube ist `AI_RUSH_MAX_RIVAL_SCORE_RATIO`.
