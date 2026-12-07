# Phase 38: Spieler-Feedback – Tutorial-Aufträge und KI-Aggressivität

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (AP1 fertig) 2026-12-07 (Wunsch des Users vom 2026-12-07, Backlog K: Feedback #2, #3, #4)

## Ziel & Scope
Zwei Punkte aus dem Spieler-Feedback beheben bzw. klären:

1. **Tutorial-Aufträge zählen den Startbestand mit** (Feedback #2, #3). `MISSIONS[0]` „Baue 15 Weltraumhäfen“ vergleicht mit dem Bestand, das Imperium startet aber schon mit 10 (`STARTING_BUILDINGS.spaceport`): Es sind nur 5 zu bauen, der Text verspricht 15. Genauso bei „Baue 8 Minen“ (Start 5) und „Annektiere bis 60 Quadranten“ (Start 50).
2. **KI-Aggressivität prüfen** (Feedback #4, „Bots sind sehr aggressiv“, gemeldet bei Tick 7). Erst messen, dann gezielt anpassen.

Außerdem gehen die beiden KI-Bau-Fixes nach 0.37.0 (Docks nur bei knapper Kapazität, Prozent-Einrichtungen bis zur Wirkungsgrenze; Commits `8142b71`, `2520d26`) mit dieser Version online. Ihre Einträge in `CHANGELOG.md` und den Neuigkeiten wandern von 0.37.0 nach 0.38.0, weil 0.37.0 schon ohne sie veröffentlicht ist.

**Nicht in dieser Phase:** Spionage-Schiffswahl (Feedback #5), Anzeige der Spionzahl bei abgewehrter Spionage (Feedback #6), KI-Baulogik aus Backlog M.

## Entscheidungen
- **Tutorial: Ziel als „n weitere“, gemessen am Startbestand** (vom User gewählt am 2026-12-07): Fortschritt = Bestand − Startwert (`STARTING_BUILDINGS`, `STARTING_QUADRANTS`), Text z. B. „Baue 5 weitere Weltraumhäfen“. Kein neues Feld im State, keine Migration. Wer vor dem Auftrag schon mehr gebaut hat, hat ihn sofort erfüllt – wie heute auch. Verworfen: Stand beim Start des Auftrags merken (bräuchte `STATE_VERSION` 13 mit Migration) und nur Texte anpassen („Erreiche 15 …“).
- **KI-Aggressivität (noch offen):** Welche Größe angepasst wird, ergibt sich aus der Messung (AP2).

## Arbeitspakete
- [x] **AP1 – Tutorial-Aufträge:** gewählte Variante in `missions.ts`/`constants.ts`, Texte in `de.ts`/`en.ts` (Titel und Hinweise), Anzeige in der Kommandozentrale prüfen. Unit-Tests: Startbestand zählt nicht, Fortschritt und Erfüllung für Häfen, Minen und Quadranten; Browser-Test für die Auftragsanzeige anpassen.
- [ ] **AP2 – Messung der KI-Angriffe:** Simulation (Vitest-Hilfe oder Skript unter `scripts/`) über einige hundert Ticks mit Spielern und KI-Imperien: Angriffe je Tick, erster Angriff, Ziele (Spieler/KI), Stärkeverhältnis, Erfolg. Mit Anfängerschutz (`NEWBIE_PROTECTION_TICKS` 48, Nachzügler-Schutz) und Flugzeit seit Phase 32 abgleichen. Klären, was der Spieler bei Tick 7 gesehen hat (Angriffe auf andere Imperien? Berichte? Galaxie?).
- [ ] **AP3 – Anpassung:** je nach Messung z. B. `attackChancePerTick` der Profile, `AI_ATTACK_FLEET_SHARE`, `attackMargin` oder ein Mindestabstand zwischen Angriffen eines KI-Imperiums. Balancing nur in `constants.ts`; Unit-Tests für jede neue Regel.
- [ ] **AP4 – Abschluss:** Version 0.38.0 in allen `package.json` (danach `npm install`), `CHANGELOG.md` (inkl. der verschobenen KI-Bau-Fixes), Neuigkeiten (`news.ts`, `news.entries` in `de.ts`/`en.ts`), `npm run docs` falls Tabellen betroffen, Backlog K in `plan.md` abhaken.

## Statuslog
- 2026-12-07: Phase angelegt; Tutorial-Variante „n weitere ab Start“ gewählt.
- 2026-12-07: AP1 fertig. Neues optionales Feld `beyondStart` an den Zielen `buildings` und `quadrants`; die ersten drei Aufträge sind jetzt 5 weitere Weltraumhäfen, 3 weitere Minen und 10 weitere Quadranten (vorher 15/8/60 insgesamt – gleiche Endstände). Texte DE/EN „Baue n weitere …“ / „Annektiere n weitere Quadranten“. Typecheck ✅, Unit-Tests 800 ✅ (game-core 425, server 169, web 206), Build ✅, E2E 122 ✅ (64 übersprungen).

## Implementierungsnotizen
- Missionsfortschritt: `getMissionProgress()` in `packages/game-core/src/missions.ts`, Ziele in `MISSIONS` (`constants.ts`).
- KI-Angriff: `aiAttack()` in `packages/game-core/src/ai.ts` – Würfel gegen `attackChancePerTick`, Flotte = `AI_ATTACK_FLEET_SHARE` der Kampfschiffe, Ziel mit dem besten Stärkeverhältnis ≥ `attackMargin`, Rache-Ziele zuerst.
- Laufende Spielstände brauchen keine Migration: Die Endstände der drei Aufträge sind dieselben wie vorher, nur Fortschritt und Text zählen ab dem Start.
- Nachzügler starten mit zusätzlichen Quadranten (`LATE_JOIN_QUADRANT_SHARE`); bei ihnen kann der Quadranten-Auftrag wie bisher sofort erfüllt sein. Bewusst so gelassen (Startbestand je Imperium wäre Variante (b)).

## Offene Punkte
- Welche Größe für die KI-Aggressivität angepasst wird – nach der Messung (AP2) mit dem User besprechen.
