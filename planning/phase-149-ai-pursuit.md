# Phase 149: KI reagiert auf enteilende Rivalen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-19 (Version 0.108.0), noch nicht veröffentlicht

## Ausgangslage
Die KI beachtete nicht, ob ihr jemand bei den Quadranten davonzieht. Der Expansionsschub (Phase 82) schaut nur auf Punkte je Quadrant, Angriffe gehen an das Ziel mit dem besten Kräfteverhältnis, Aufklärung an das am längsten nicht aufgeklärte Ziel.

## Ziel & Scope
- Die KI erkennt ein Imperium vor ihr, das stark wächst und bei den Quadranten deutlich weiter vorn liegt als bei den Punkten. Sie wächst dann schneller mit und versucht, es durch Angriffe und Spionage zu schwächen.
- Gilt für Menschen und KI als Rivalen gleich.
- **Nicht** im Scope: KI-Allianzen gegen den Spitzenreiter, Kampfregeln, Angriffe trotz zu schwacher Flotte.

## Entscheidungen
- **Erkennung** (`getRunawayRivals` in `aiRivals.ts`, Werte `AI_PURSUIT`): mehr Punkte als die KI, aber höchstens 2× so viele; mindestens 1,25× so viele Quadranten; Quadrantenverhältnis mindestens 1,1× das Punkteverhältnis; in 48 Ticks um mindestens 10 % und schneller als die KI gewachsen; nicht verbündet.
- **Faire Information:** Punkte und Quadranten stehen in der Rangliste, das Wachstum kann dort jeder verfolgen. Angriffe brauchen weiter einen eigenen Aufklärungsbericht.
- **Wachstum:** Annexion mit den vorhandenen Werten des Expansionsschubs (`AI_RUSH_*`).
- **Spionage:** Rivale zuerst bei Aufklärung, Raub und Sabotage; Sabotage auch, wenn er die KI nicht bedroht. Die Sperrfrist von 24 Ticks je Ziel bleibt, damit Spieler keine Berichtsflut bekommen.
- **Angriff:** Reihenfolge Racherecht → Rivale → bestes Kräfteverhältnis. `attackMargin` bleibt, die KI greift also nicht aussichtslos an.
- **Version:** nächste Minor-Version 0.108.0 (0.107.0 ist veröffentlicht, Server-KI betroffen). Spielstand und Protokoll unverändert.

## Arbeitspakete
- [x] game-core: `aiRivals.ts`, Einbau in `aiAnnex`, `chooseSpyTarget`, `aiPlannedReconTarget`, `aiAttack`; `AI_PURSUIT` in `constants/ai.ts`
- [x] Unit-Tests: `test/aiRivals.test.ts` (11 Fälle)
- [x] `simulate`: `--set`-Wurzel `aiPursuit`, `docs/cli.md`
- [x] Version 0.108.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-19: Umgesetzt. Typecheck grün, game-core 1163/1163, Server 297/297.
- 2026-12-20: Veröffentlicht als v0.108.0 (Tag auf 0146da8; E2E 50620631433 voll grün). Release, Pages, Deploy web und Deploy server grün. /health: version 0.108.0, protocol 55, Tick 764.
  - **Probe** (2 Seeds, 700 Ticks, 20 KI, an gegen aus, beide Seeds summiert): In etwa 27 % der KI-Züge gibt es einen enteilten Rivalen. Angriffe auf Rivalen 22 → 54 (gesamt 420 → 447), Spionage 477 → 816 (gesamt 8.022 → 8.017). In 20 % dieser Züge war der Expansionsschub nicht ohnehin schon an, nur dort wächst die KI zusätzlich schneller. Quadranten: größtes Imperium 2.834 → 2.593 bzw. 2.525 → 2.536, Summe 67.047 → 66.182.
  - **A/B** (6 Seeds, 1.200 Ticks, aus → an): Angriffe auf KI 1.863 → 1.969, auf aktive Spieler 82 → 94 (Siegquote 98 % → 88 %), Sabotage gegen KI 1.758 → 1.989.

## Offene Punkte
- Das Mitwachsen wirkt schwach, weil der Expansionsschub meist schon läuft. Soll die KI stärker aufholen, braucht es eigene, höhere Werte für Rivalen (mit Blick auf ihre Verteidigung messen).
- Gegen sehr starke Spitzenspieler greift sie oft nicht: Wer mehr als 2× so viele Punkte hat, zählt nicht als Rivale (`maxScoreRatio`), und ohne überlegene Flotte bleibt es bei Spionage. Live nach dem Deploy im Angriffsprotokoll (`hostility`) prüfen.
