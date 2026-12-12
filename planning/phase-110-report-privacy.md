# Phase 110: Kampfberichte verraten weniger (getarnte Angriffe, Untergrundhangars)

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12, offene Version 0.89.0 (Backlog A, offene Punkte aus Phasen 83 und 65)

## Ausgangslage
- Bei einem getarnten Angriff (Phase 83) sieht der Verteidiger zwar nicht, wer angegriffen hat, aber die Verluste des Angreifers nach Schiffstyp sowie Recycling, Bergung, Rückholung und Assimilation der Angreiferseite. Die Flottenzusammensetzung grenzt den Angreifer ein.
- Der Angreifer sieht „Durch Untergrundhangars gerettet“ und erfährt so, dass das Ziel Hangars hat (Phase 65).

## Ziel & Scope
- Bericht des Verteidigers bei getarntem Angriff: Verluste des Angreifers nur als Summe (`attackerLossesTotal`), ohne Schiffstypen; die Rassenboni der Angreiferseite (Recycling, Bergung, Rückholung, Assimilation) entfallen.
- Bericht des Angreifers: ohne `defenderSheltered` (nur noch der Verteidiger sieht die geretteten Schiffe).
- Gilt für neue Berichte und, über `toViewEvent`, auch für gespeicherte (Spielstand und Berichtsarchiv).
- **Nicht** im Scope: Hinweis „getarnt“ selbst (nur eine Rasse tarnt, der Hinweis verrät also die Rasse; der Angreifer bleibt trotzdem unbekannt). Admin-Protokoll bleibt vollständig.

## Entscheidungen
- **Summe statt Typen** (User, 2026-12-12).
- **Hangars nur beim Verteidiger** (User, 2026-12-12).
- **Version:** in offene Version 0.89.0 eingearbeitet; Protokollversion bleibt 45 (in 0.89.0 schon erhöht).

## Arbeitspakete
- [x] game-core: `combatReportFor` für beide Rollen, Verteidigerbericht im Tick darüber, `toViewEvent` filtert beide Rollen
- [x] Unit-Tests
- [x] Web: Summe im Bericht (Details, Text zum Kopieren), Texte de/en
- [x] Hilfe prüfen
- [x] CHANGELOG/Neuigkeiten 0.89.0 ergänzen

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Typecheck ok; game-core 885 Tests ok (neu: cloakedAttacks.test.ts 2, buildings.test.ts Hangar-Sicht), Web 331 ok; Web-Build ok; Playwright mobile/reports.spec.ts -g "Getarnter Angriff" (mobile) 2/2.

## Offene Punkte
- keine
