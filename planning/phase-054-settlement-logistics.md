# Phase 54: Siedlungslogistik

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.54.0) (Wunsch des Betreibers, 2026-12-09, aus der Baumansicht 0.53.1; Backlog P „Forschungsbaum ausbauen“)

## Ausgangslage
Wirtschaftsentwicklung ist die einzige Forschung der Ebene 1 ohne Nachfolger auf Ebene 2. Kolonialverwaltung
(Wirtschaftsentwicklung 3) und Pionierprogramm (Wirtschaftsentwicklung 5) hängen direkt an ihr. In der neuen Baumansicht
überspringen ihre Linien Ebene 2 und laufen hinter deren Knoten durch. Inhaltlich fehlt ein Expansionszweig.

## Ziel & Scope
- Neue Forschung **Siedlungslogistik** (`settlementLogistics`), Ebene 2, Voraussetzung Wirtschaftsentwicklung 2, Höchststufe 10:
  Annexion dauert je Stufe 5 % kürzer (Stufe 10: halb so lange).
- Kolonialverwaltung setzt Siedlungslogistik 2 voraus, Pionierprogramm Siedlungslogistik 3 (statt Wirtschaftsentwicklung 3 bzw. 5).
- KI-Pläne, Hilfe, Texte, Doku, Migration.
- **Nicht** im Scope: laufende Annexionen nachträglich verkürzen (die Dauer gilt ab Auftrag, wie bei Einrichtungen).

## Entscheidungen
- **Prozent statt −1 Tick je Stufe:** Die Annexion dauert 20 Ticks, für Terraner 15 und für Sylphen 10 (Rassenbonus
  `buildingTicks`). −1 Tick je Stufe brächte Sylphen auf Stufe 10 auf 1 Tick. Mit `effectPerLevel` 0,05 gilt:
  Dauer = max(`MIN_BUILD_TICKS`, aufgerundet(Grunddauer mit Rasse × (1 − Stufe × 0,05))). Auf Stufe 10 ergibt das 10 / 8 / 5 Ticks.
- **Voraussetzungen:** Wirtschaftsentwicklung 2 → Siedlungslogistik; Siedlungslogistik 2 → Kolonialverwaltung,
  Siedlungslogistik 3 → Pionierprogramm. Wer Kolonialverwaltung oder Pionierprogramm schon erforscht hat, behält die
  Stufen; neue Voraussetzungen sperren nur weitere Stufen.
- **KI:** `researchPlan()` stellt fehlende Voraussetzungen eines Planschritts automatisch davor. So bleibt kein Plan
  hängen, wenn sich Voraussetzungen ändern. Siedlungslogistik steht dadurch vor der Kolonialverwaltung. Wirkung per Simulation prüfen.
- **Version:** Minor 0.54.0. Spielstand-Format 18 (neue Forschung mit Stufe 0), Protokollversion 25 (neue `ResearchId`).

## Arbeitspakete
- [x] game-core: Forschung, `getAnnexTicks` mit Forschung, Voraussetzungen, Migration 17 → 18, Protokoll 25
- [x] KI: Voraussetzungen in `researchPlan()` automatisch ergänzen
- [x] Unit-Tests: Annexionsdauer je Stufe und Rasse, Untergrenze, Voraussetzungen, Migration, KI-Pläne
- [x] Web: Texte de/en, Wirkung in Forschung und Hilfe
- [x] Doku `npm run docs` (unverändert, dort stehen nur Rassen und Schiffe)
- [x] Browser-Tests anpassen (Forschungsbaum: Linien und Fixture)
- [x] Simulation vorher/nachher
- [x] Version 0.54.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-09: Phase angelegt.
- 2026-12-09: Umgesetzt. `settlementLogistics` (Ebene 2, Wirtschaftsentwicklung 2, 5 % je Stufe), `getAnnexTicks` mit
  Forschung (aufgerundet, Untergrenze `MIN_BUILD_TICKS`), Kolonialverwaltung ← Siedlungslogistik 2, Pionierprogramm ←
  Siedlungslogistik 3, Migration 17 → 18, Protokoll 25. `researchPlan()` ergänzt fehlende Voraussetzungen (`withPrerequisites`).
  Web: Namen/Wirkung de/en, Hilfe nennt Annexionsdauer und Siedlungslogistik. Unit-Tests `settlementLogistics.test.ts` (5),
  KI-Test „Voraussetzungen vor jedem Schritt“ (10), angepasst `research.test.ts`/`ai.test.ts`; alle 573 + 173 + 246 grün,
  Typecheck grün. Browser: Forschungsbaum-Tests (Desktop, mobile, iphone) und Pionier-/Quadranten-Tests grün.
  Simulation (20 KI, 1500 Ticks, 3 Seeds): KI-Schnitt 3426 statt 3439 Quadranten, 89.130 statt 87.312 Punkte,
  Angriffe 6410 statt 6492, auf Spieler 7 wie vorher. Die KI erforscht Siedlungslogistik nur bis 2 (Voraussetzung).

- 2026-12-11: Nachtrag (0.75.0): Wirkung flach statt anteilig. `effectPerLevel` 0,05 → 1, `getAnnexTicks` =
  max(`MIN_BUILD_TICKS`, Grunddauer − Stufe). Stufe 10: Standard 20 → 10, Terraner 15 → 5, Sylphen 10 → 1 (1 Tick bei den
  Sylphen ist als Rassenbonus gewollt, Entscheidung des Users). Laufende Annexionen behalten ihre Restzeit (`ticksLeft` wird
  beim Einreihen gesetzt). Geändert: `constants.ts`, `modifiers.ts`, `settlementLogistics.test.ts`, `Research.tsx`
  (`ABSOLUTE_EFFECT`), `Help.tsx` (`minTicks`), `i18n/de|en/game.ts` und `help.ts`. Aus einer parallelen Sitzung; landete
  in Commit a74b833, dessen Message nur die Client-Änderungen von 0.74.4 nennt (Historie bleibt unverändert). Typecheck,
  Unit-Tests, Web-Build und betroffene E2E-Tests (Chromium) waren dort grün.

## Offene Punkte
- Keine.
