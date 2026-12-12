# Phase 95: Flaky Admin-Mobiltest und schnellere Unit-Tests (Wartung)

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (in der offenen Version 0.87.1, nur Tests)

## Ausgangslage
- `mobile.spec.ts` „Admin: Angriffe & Spionage mit Einträgen … 412 px“ schlug im gemeinsamen Lauf gelegentlich fehl, einzeln war er grün.
- Der lokale Unit-Testlauf dauerte ~24 s, davon ~21 s allein `aiMarket.test.ts` (KI-Langzeitsimulation über 3000 Ticks).

## Ursache des flaky Tests
`mobile.spec.ts` läuft mit `mode: 'parallel'`, beide Breiten eines Projekts nutzen denselben Admin-Testserver (Port 8789). „Admin: Seasons …“ löst dort zwei Ticks per `/test/tick` aus; diese gelten für alle Imperien. Die Spione des Angriffs-Tests fliegen genau zwei Ticks (`SPY_TRAVEL_TICKS`) und waren dann schon angekommen, bevor der Test sie in `table.hostile-fleets` „im Anflug“ suchte.

## Umsetzung
- Der Mobiltest löst die Ankunft selbst aus (`SPY_TRAVEL_TICKS` × `/test/tick`) und prüft den Protokolleintrag „Ressourcenraub“ in `table.hostile-log`; zusätzliche Ticks anderer Tests schaden so nicht mehr. Die Flotten im Anflug prüft weiter `admin.spec.ts` (läuft seriell in einer Datei).
- `aiMarket.test.ts`: Die Langzeitsimulation läuft lokal 800 Ticks (~5 s), im CI weiterhin 3000 (`provide: { longSimulations }` in `packages/game-core/vitest.config.ts`, GitHub setzt `CI`). Messung (seed 7): Der Preis fällt bis Tick ~300 von 4,00 auf 2,39 und bleibt danach nahezu stabil (2,39–2,53 bis Tick 3000).

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Typecheck grün, Unit-Tests 1414/1414 (lokal 18,8 s statt 23,7 s, `aiMarket.test.ts` 5 s statt 21 s; mit `CI=1` weiter 20 s), Web-Build grün. Playwright mobile „Admin“ 6/6 grün, Angriffs-Test zusätzlich mit `--repeat-each 4 --workers 4` neben dem Seasons-Test grün; `iphone` nur auf GitHub.

## Offene Punkte
- keine
