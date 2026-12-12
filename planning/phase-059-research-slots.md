# Phase 59: Forschungsplätze auf Ebene 3

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.59.0) (Wunsch des Betreibers, 2026-12-09; Prüfung in [Phase 58](phase-058-tier3-research.md))

## Ausgangslage
Forschung begrenzt heute nur die Zeit: Alle 210 Stufen dauern etwa 5.900 Ticks. In langen Runden haben am Ende alle
Imperien alles erforscht, keiner spezialisiert sich. Mit Phase 58 gibt es zehn Ebene-3-Forschungen.

## Ziel & Scope
- Ein Imperium darf höchstens **4 der 10 Ebene-3-Forschungen** gleichzeitig haben. Ebene 1 und 2 bleiben offen.
- Neue Aktion **Forschung aufgeben** (`ABANDON_RESEARCH`): Stufe fällt sofort auf 0, keine Erstattung, der Platz wird frei.
- Anzeige der belegten Plätze, Ablehnungsgrund, Rückfrage vor dem Aufgeben.
- **Nicht** im Scope: Plätze auf Ebene 2, Teilerstattung.

## Entscheidungen (mit dem Betreiber, 2026-12-09)
- **Platz belegt:** jede Ebene-3-Forschung mit Stufe ≥ 1 und die gerade laufende Ebene-3-Forschung. In der Warteschlange
  zählen auch geplante Einträge (`getPlannedResearchLevels`), damit man nicht mehr einreihen kann, als Plätze frei sind.
- **Grenze:** `RESEARCH_TIER_SLOTS = { 3: 4 }` in `constants.ts`. Neuer Grund `RESEARCH_SLOTS_FULL` beim Start einer
  Forschung mit Stufe 0 und beim Einreihen. Bereits begonnene Forschungen lassen sich immer weiter ausbauen.
- **Bestand:** Imperien mit mehr als 4 Ebene-3-Forschungen behalten alle Stufen und dürfen sie ausbauen; neue beginnen sie
  erst, wenn sie unter die Grenze kommen. Keine Migration nötig (Spielstand-Format bleibt 21).
- **Aufgeben:** nur Forschungen einer Ebene mit Plätzen (Ebene 3 ist nie Voraussetzung), nur mit Stufe ≥ 1 und nicht
  während sie läuft. Einträge derselben Forschung in der Warteschlange fallen weg. Ereignis `RESEARCH_ABANDONED`.
- **KI:** `isResearchAvailable` berücksichtigt die Plätze, die KI nimmt so die ersten vier Ebene-3-Forschungen ihres Plans
  und gibt nichts auf. Die Pläne nennen je Rasse zwei weitere passende Ebene-3-Forschungen (sonst wären Platz 3 und 4 nur
  zufällig Spurenanalyse und Schnelle Einsatzplanung): Terraner Bollwerke + Trägerdocks, Drakoniden/Chitari/Pyrarchen
  Invasionsdoktrin + Bergung, Nyxari Einsatzplanung + Einsatzreserve, Kollektiv Trägerdocks + Bollwerke, Korund Bergung +
  Invasionsdoktrin, Lumen Bollwerke + Spurenanalyse, Sylphen Pionierprogramm + Trägerdocks, Umbriten Einsatzplanung.
- **Version:** Minor 0.59.0 (neue Aktion im Protokoll), Protokollversion 29.

## Arbeitspakete
- [x] game-core: Plätze, Grund, Aktion `ABANDON_RESEARCH` (+ `validateAction`, Protokoll), Ereignis
- [x] Unit-Tests: Grenze bei Start und Warteschlange, Ausbau bestehender, Bestand über der Grenze, Aufgeben, KI
- [x] Web: Plätze in Tabelle und Baum, Knopf „Aufgeben“ mit Rückfrage, Ereignistext, Hilfe, Texte de/en
- [x] Browser-Test Desktop und Smartphone
- [x] Simulation
- [x] Version 0.59.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-09: Phase angelegt.
- 2026-12-09: Umgesetzt. `RESEARCH_TIER_SLOTS`, `hasFreeResearchSlot` in `checkCanResearch`, `isResearchAvailable` und der
  Warteschlange; Aktion `ABANDON_RESEARCH`, Ereignis `RESEARCH_ABANDONED`, Protokoll 29. Web: Plätze in Tabelle und Baum,
  „Aufgeben“ mit Rückfrage, Hilfe. Unit-Tests `researchSlots.test.ts` (11), KI-Plantest angepasst, Protokolltest ergänzt.
  Browser-Tests „Forschungsplätze …“ (chromium) und „Forschungsplätze und Aufgeben passen …“ (mobile/iphone) grün,
  Screenshots 62/63 geprüft. Simulation (20 KI, 3000 Ticks, 3 Seeds): KI-Schnitt 12.337 statt 12.352 Quadranten. Version 0.59.0.

## Offene Punkte
- Keine.
