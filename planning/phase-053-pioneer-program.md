# Phase 53: Pionierprogramm

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.53.0) (Wunsch des Betreibers, 2026-12-09; Backlog J „Forschungsabgleich“)

## Ausgangslage
Neue Quadranten gibt es nur durch Annexion (Credits, Wartezeit) und Eroberung. Die Vorlage kennt die
„Kolonisierungsversorgung“: freie Pioniere erschließen je Forschungsstufe eine kleine Zahl Quadranten je Tick (bis
10 je Tick), mit wachsender Imperiumsgröße immer weniger. In unserem Tempo (30 s je Tick) wären 10 je Tick fast
29.000 Quadranten am Tag – viel zu viel.

## Ziel & Scope
- Forschung **Pionierprogramm** (eigener Name), Höchststufe 10.
- Pioniere erschließen je Tick `Stufe × 0,1 / (1 + Quadranten / 500)` Quadranten; Bruchteile sammeln sich
  (`Empire.pioneerProgress`), ganze Quadranten kommen leer dazu wie annektierte.
- Ereignis `QUADRANTS_ARRIVED` mit `pioneers: true`; Quadranten-Ansicht zeigt die Rate, Hilfe erklärt die Formel.
- **Nicht** im Scope: Kosten oder Unterhalt für Pioniere.

## Entscheidungen
- **Formel:** Rate = Stufe × `RESEARCH.pioneerProgram.effectPerLevel` (0,1) / (1 + Quadranten / `PIONEER_HALF_EFFECT_QUADRANTS`
  (500)). Bei 500 Quadranten halbiert, bei 1.500 ein Viertel. Beispiele Stufe 10: 50 Quadranten ≈ 0,91/Tick,
  500 → 0,5, 3.000 → 0,14. Gegenüber Annexion (Kosten wachsen mit der Größe) hilft das vor allem kleinen und
  mittleren Imperien – ein Aufholmechanismus. Werte per Simulation prüfen.
- **Ebene 3**, Voraussetzung Wirtschaftsentwicklung 5 (Voraussetzungen müssen auf einer niedrigeren Ebene liegen,
  Kolonialverwaltung ist selbst Ebene 3).
- **Zeitpunkt:** im Tick direkt nach den annektierten Quadranten, mit Forschungsstand und Quadranten vom Tickbeginn.
- **KI:** Pionierprogramm am Ende aller Pläne. Ein Versuch, es bei Terranern, Nyxari und Lumen vorzuziehen, schadete
  in der Simulation (Lumen 1500 Ticks: 3652 → 3115 Quadranten): Bei KI-Größen (Tausende Quadranten) bringt es kaum
  etwas, kostet aber 10 Stufen Ebene-3-Forschungszeit.
- **Version:** Minor 0.53.0. Spielstand-Format 17 (`pioneerProgress`, neue Forschung), Protokollversion 24.

## Arbeitspakete
- [x] game-core: Forschung, `getPioneerQuadrantsPerTick`, Tick-Schritt, Ereignis, Migration 16 → 17
- [x] Unit-Tests
- [x] Web: Quadranten-Ansicht (Rate, nächster Quadrant), Ereignistext, Hilfe, Texte de/en
- [x] Browser-Test Desktop und Smartphone
- [x] Simulation, Werte anpassen
- [x] Version 0.53.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-09: Phase angelegt.
- 2026-12-09: Umgesetzt. Forschung, `getPioneerQuadrantsPerTick`/`getTicksToNextPioneerQuadrant`, Tick-Schritt nach den
  annektierten Quadranten, Ereignis `QUADRANTS_ARRIVED` mit `pioneers`, Migration 16 → 17, Protokoll 24. Web: Rate und
  nächster Quadrant unter „Quadranten annektieren“, Ereignistext, Hilfe. Unit-Tests `pioneers.test.ts` (6), Browser-Test
  „Pionierprogramm: …“ (Screenshot 60). Simulation (20 KI, 1500 Ticks): KI-Schnitt 3439 statt 3434 Quadranten, Feindseligkeit
  gegenüber Spielern unverändert; 3000 Ticks 12335 statt 12018. Version 0.53.0.

## Offene Punkte
- Keine. Mit dieser Phase ist die Forschungsliste der Vorlage (Backlog J) abgeglichen.
