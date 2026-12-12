# Phase 85: Punkte für Forschungen

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-12, Version 0.81.0 (User-Liste 2026-12-12, Backlog B „Punkte für Forschungen?“)

## Ausgangslage
Punkte zählen nur Quadranten (10 je Quadrant), Einrichtungen (5 je Stück) und Schiffe (0,025 je Kampf-/Spionagewert, auch unterwegs). Wer in Forschung investiert, fällt in der Rangliste zurück, obwohl er dafür viele Credits ausgibt.

## Ziel & Scope
- Erforschte Stufen zählen zu den Punkten (Rangliste, öffentliche Punktzahl).
- Folgen mitziehen: Punkte-Aufteilung (`getEmpireScoreParts`), Schiffsschätzung aus Punkten (`guessShipsFromScore`), Season-Archiv (neue Spalte), Admin-Ansicht der Season, Texte (Rangliste, Hilfe).
- **Nicht** im Scope: Forschung in der Rassen-Auswertung des Archivs (Ø je Rasse), neue Gewichte für Quadranten/Einrichtungen/Schiffe.

## Entscheidungen
- **Gewicht nach Kosten:** Jede erreichte Stufe zählt mit ihren Grundkosten (`RESEARCH_TIERS[tier].baseCost × (1 + RESEARCH_COST_GROWTH_PER_LEVEL × (Stufe − 1))`) ohne Rassenmodifikator, geteilt durch `SCORE_RESEARCH_CREDITS_PER_POINT = 2500`. Ohne Rassenmodifikator, damit Rassen mit billiger Forschung nicht weniger Punkte bekommen. Vergleich: Einrichtungen ~500 Credits je Punkt, Quadranten im Spätspiel ~4000. Ebene 1 Stufe 1 = 24 Punkte, Ebene 1 komplett (10 Stufen) = 510, Ebene 3 komplett = 2550.
  - Verworfen: fester Satz je Stufe nach Ebene (10/25/50): am Ende der Simulation nur ~1 % der Punkte.
- **Größenkorridor** hängt seit Phase 81 an den Quadranten, ist also nicht betroffen. **Größenschutz** (Verluste nach Punkteverhältnis) und die KI-Heuristik „Punkte je Quadrant“ nutzen die Gesamtpunkte und damit auch die Forschung; per Simulation geprüft.
- **Schiffsschätzung aus Punkten:** zieht die Forschungspunkte ab, wenn der Bericht die Forschung enthält; sonst liegt die Schätzung etwas höher (vorsichtig, wie bisher bei Flotten unterwegs).
- **Season-Archiv:** neue Spalte `research_points` (Schema-Version 3, alte Ranglisten 0).
- **Version:** 0.81.0 (Spielwerte und Server-Archiv betroffen); Protokollversion 37 → 38 (Admin-Season-Rangliste hat ein neues Feld). `STATE_VERSION` bleibt (Punkte werden berechnet, nicht gespeichert).

## Arbeitspakete
- [x] game-core: `SCORE_RESEARCH_CREDITS_PER_POINT` in `constants.ts`, `research` in `getEmpireScoreParts`/`getEmpireScore`, `guessShipsFromScore`
- [x] Unit-Tests: Punkte je Stufe, ohne Rassenmodifikator, Cache bei geänderter Forschung, Schätzung mit/ohne bekannte Forschung
- [x] Simulation vorher/nachher (`npm run simulate -- --ticks 1200 --seeds 10`)
- [x] Server: Season-Archiv `researchPoints` + Migration, Admin-Protokoll, Tests
- [x] Web: Admin-Season-Spalte, Ranglisten-Hinweis, Hilfe; Texte in `i18n/de/…`/`en/…`
- [x] `docs/gameplay*.md` (Ranglisten-Absatz), `npm run docs` ohne Änderung
- [x] Browser-Tests der betroffenen Ansichten
- [x] Version 0.81.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-12: Phase angelegt. Simulation vorher (10 Seeds × 1200 Ticks): KI Ø 86.607 Punkte, Ø ~50 Forschungsstufen.
- 2026-12-12: Umgesetzt. Simulation nachher: KI Ø 93.937 Punkte (+8 %), Angriffe je KI 5,12 → 4,95, Quadranten 3.894 → 4.028 (im Rauschen). Typecheck ok, Unit-Tests 1312/1312 (neu: Forschungspunkte, Rassenrabatt, Cache, Schiffsschätzung, Schema-Migration 2 → 3). Playwright chromium: game, admin, revenge, routes (76) grün; mobile Admin-Seasons und Neuigkeiten grün, iphone lokal nicht abschließend (Port 5180 von paralleler Sitzung belegt) → GitHub-E2E.
- Neuigkeiten-E2E springt jetzt per Adresse zu 0.8.0, weil jede neue Version die Seiten verschiebt.
- 2026-12-12: iphone „Admin: Seasons passen auf den Bildschirm“ (375/390) grün; zusammen mit der Brut-Anzeige (Phase 84) als 0.81.0 committet.

## Offene Punkte
- Forschungspunkte in der Rassen-Auswertung des Season-Archivs (Ø je Rasse).
