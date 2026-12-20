# Phase 150: Spionageverluste nach Kräfteverhältnis

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-19 (Version 0.108.0), noch nicht veröffentlicht

## Ausgangslage
Eine Spionagemission kostete fest 5 % der Spione bei Erfolg und 30 % bei Misserfolg, unabhängig von der Abwehr des Ziels. Mit Tausenden Spionen gegen ein Ziel mit wenigen oder keinen Spionageschiffen gingen so mehr Schiffe verloren, als das Ziel besitzt.

## Ziel & Scope
- Verluste sinken, je überlegener der Spionageangriff ist; ab Gleichstand bleibt alles wie bisher.
- **Nicht** im Scope: Erfolgschance (weiter höchstens 95 %), Beute, Kampfverluste (Backlog „Kampfverluste abhängig von der gegnerischen Flotte?“).

## Entscheidungen
- **Faktor** auf beide Verlustraten: Spionageabwehr ÷ Spionageangriff (mit Missionsfaktor, wie bei der Erfolgschance), höchstens 1 (`getSpyLossFactor`). Rassenboni und Einsatzreserve wirken weiter.
- **Sockel je Mission** (`SPY_LOSS_MIN_FACTOR`): Aufklärung 0, Raub und Sabotage 0,1 (also 0,5 % / 3 %). Aufklärung richtet keinen Schaden an; Raub und Sabotage sollen immer etwas kosten (User, 2026-12-19).
- **Misserfolg kostet mindestens einen Spion**, auch ohne Abwehr des Ziels.
- **Abgefangene Missionen** (Abfangnetz, Phase 93) zählen weiter als Misserfolg und folgen demselben Faktor.
- **Version:** nächste Minor-Version 0.108.0 zusammen mit Phase 149 (0.107.0 ist veröffentlicht, Spielregel auf dem Server). Spielstand und Protokoll unverändert.

## Arbeitspakete
- [x] game-core: Konstante, `getSpyLossFactor`, `getMinSpyLossRate`, Einbau in `resolveSpyMission` und Spionagerechner
- [x] Unit-Tests: `espionage.test.ts`, `spyCalculator.test.ts`, `shadowCourier.test.ts` (Ziel mit mehr Abwehr)
- [x] Web: Hinweis im Spionageformular und Formel in der Hilfe in acht Sprachen, Browser-Test ergänzt
- [x] Spielanleitung (de, en), `simulate`: `--set`-Wurzel `spyLossMin`, `docs/cli.md`
- [x] Version 0.108.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-19: Umgesetzt. Typecheck und Build grün, Unit-Tests game-core 1166, Server 297, Web 458; Browser-Tests espionage (chromium) und Spionageformular (mobile, iphone) grün.
- 2026-12-20: Veröffentlicht als v0.108.0 (Tag auf 0146da8; E2E 50620631433 voll grün). Release, Pages, Deploy web und Deploy server grün. /health: version 0.108.0, protocol 55, Tick 764.
  - **A/B** (4 Seeds, 900 Ticks, 20 KI; alte Regel per `--set spyLossMin.recon=1,spyLossMin.theft=1,spyLossMin.sabotage=1`): Zahl und Erfolgsquote der Raubzüge auf KI und die Beute je Raub (Median KI 0,50 Ticks Einkommen) ändern sich um weniger als 5 %. Werte je Rasse schwanken stark, bei 4 Seeds nicht belastbar.

## Offene Punkte
- Die KI berücksichtigt erwartete Verluste bei der Zielwahl nicht. Die Simulation zeigt deshalb nicht, ob Menschen mit großen Spionageflotten häufiger schwache Ziele berauben. Live nach dem Deploy im Angriffsprotokoll (`hostility`) prüfen; Stellschraube ist der Sockel.
