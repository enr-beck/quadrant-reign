# Phase 133: Mehrere KI-Strategien je Rasse, per `simulate` vergleichbar

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14 (Version 0.98.0) (Erweiterung 5 von 5 für `npm run simulate`; Backlog B „Mehrere Strategien je Rasse, per `simulate` vergleichbar“)

## Ausgangslage
- Jede Rasse hat genau ein KI-Profil (`AI_PROFILES`); die KI wählt es an einer Stelle (`runAiTurn`: `AI_PROFILES[race]`), die aktiven Spieler in `simulate` übernehmen es ohne Angriffe.
- Ob eine andere Spielweise je Rasse stärker wäre (dominante Strategien), lässt sich nicht messen.

## Ziel & Scope
- game-core: sechs Strategien `standard`, `economy`, `defense`, `attack`, `espionage`, `rush` als Abweichung vom Rassenprofil (`AI_STRATEGIES` in `constants/ai-profiles.ts`); optionales Feld `Empire.aiStrategy`; `getAiProfile(empire)` liefert das Profil mit Strategie (Zwischenspeicher je Profilobjekt, damit `--set` greift). Ohne Feld wie bisher; live ändert sich nichts.
- simulate:
  - `--strategies 1`: Die KI-Imperien jeder Rasse bekommen die Strategien reihum (Standard eingeschlossen), alle im selben Lauf.
  - `--strategy collective:attack,nyxari:espionage`: Strategie einer Rasse festlegen (Vorrang vor `--strategies`).
  - `--active-strategy economy`: Strategie der aktiven Spieler (und Späteinsteiger „spät-aktiv“); ohne Angabe das Rassenprofil. Angriff und Spionage wirken bei ihnen nicht (sie greifen nie an).
  - Auswertung je Rasse × Strategie: Imperien, Ø Ranglistenplatz, Quadranten, Punkte, Kampfbilanz, Spionagebilanz (Missionen, Erfolg, Beute in Credits-Wert, verlorene Sonden), Punkte-Anteile und Vorräte am Ende, Verlauf Quadranten/Punkte je Abschnitt (Text mit `--detail 1`).
- **Nicht** im Scope: zufällige Strategie für die Live-KI (später: Zuweisung beim Anlegen per Seeded-PRNG); Strategien je Rasse von Hand.

## Entscheidungen (mit dem User, 2026-12-14)
- **Strategien:** fünf allgemeine als Abweichung (Faktoren auf Zahlenwerte, Faktoren auf den Einrichtungsmix mit Normierung auf die alte Summe, Rush: Sonderprojekte früh), Anteile und Chancen auf höchstens 1 begrenzt. Startwerte:
  - economy: annexBudgetShare ×1,25, shipBudgetShare ×0,6, fleetPowerPerQuadrant ×0,6, researchPaybackTicks ×1,5, attack-/spyChancePerTick ×0,5; Mix Raumhafen, Titanmine ×1,3, Späherstation, Hangar ×0,5
  - defense: Mix Späherstation, Bunker, Hangar ×2; attackChancePerTick ×0,5, attackMargin ×1,3, allianceWillingness ×2
  - attack: attackChancePerTick ×2, attackMargin ×0,85, fleetPowerPerQuadrant ×1,5, shipBudgetShare ×1,3, annexBudgetShare ×0,8; Mix Dock, Bauhalle ×1,5
  - espionage: spiesPerQuadrant ×2,5, spyChancePerTick ×2,5, attackChancePerTick ×0,7; Mix Geheimdienstzentrale ×3
  - rush: Nexium-Synthese 2 und Sonderprojekte nach den ersten 4 Planschritten (mit Voraussetzungen); Mix Raffinerie ×2, shipBudgetShare ×1,2
- **Vergleich:** beides, gemischt im Lauf (`--strategies 1`) und festgelegt je Rasse (`--strategy`).
- **Ablage:** Feld am Imperium (`aiStrategy`, optional); `PublicEmpire` zählt seine Felder einzeln auf, andere sehen die Strategie also nicht.
- **Aktive Spieler:** beide Varianten – standardmäßig Rassenprofil, optional `--active-strategy`.
- **Version:** in die offene Version 0.98.0 eingearbeitet (mit Phase 129–132); Spielstand nur um ein optionales Feld erweitert, Protokollversion bleibt.

## Arbeitspakete
- [x] game-core: `AiStrategyId`, `AiStrategyDef`, `Empire.aiStrategy?`, `AI_STRATEGIES`/`AI_STRATEGY_IDS` und Grenzen in `constants/ai-profiles.ts` (`withPrerequisites` dort exportiert), `applyAiStrategy`/`getAiProfile` (`aiStrategy.ts`), `runAiTurn` nutzt `getAiProfile`
- [x] Unit-Tests game-core (`test/aiStrategy.test.ts`): Faktoren, Grenzen, Mix-Normierung, Rush-Plan mit Voraussetzungen, Standard = Rassenprofil, Zwischenspeicher folgt ersetzten Profil-/Strategie-Objekten, Strategie nicht in der Sicht anderer
- [x] simulate: Optionen `--strategies`, `--strategy`, `--active-strategy`, Zuweisung (standard ohne Feld), `RunResult.strategyOf`, `summary.strategies`, Textabschnitt (Verlauf mit `--detail 1`), Archivname (`strat`, `st-…`, `as-…`); `--set`-Wurzel `strategies` (z. B. `strategies.attack.factors.attackChancePerTick=1.5`)
- [x] Tests in `simulate.test.ts`/`simulateArchive.test.ts`
- [x] Erster Lauf `--ticks 1500 --seeds 3 --ai 60 --strategies 1`, Befund (Statuslog, Backlog)
- [x] CHANGELOG-Eintrag in 0.98.0

## Statuslog
- 2026-12-14: Phase angelegt; Fragen zu Erweiterung 5 mit dem User geklärt.
- 2026-12-14: Umgesetzt. Typecheck grün, Unit-Tests 1683/1683 (129 Dateien). Lauf mit Referenzparametern gegen Phase 130: alle Werte identisch (ohne Strategie liefert `getAiProfile` das Rassenprofil selbst).
- 2026-12-14: Erster Vergleich `--ticks 1500 --seeds 3 --ai 60 --strategies 1` (je Rasse jede Strategie einmal je Seed, 1:40 min), Ø Rang unter 64 Imperien:
  - **defense verliert bei jeder Rasse** (Rang 23–59): halbe Angriffslust plus Bunker/Hangar zahlen sich nicht aus.
  - **economy** ist bei Terranern (9,7, gleichauf mit standard/rush), Nyxari (33), Korund (20), Lumen (12), Sylphen (25) am besten oder fast; **rush** bei Drakoniden (25) und Pyrarchen (21).
  - **Kollektiv dominiert mit jeder Strategie** (Rang 1–6; standard 1, rush 2,3); passt zum Live-Befund „Kollektiv ist der Ausreißer“.
  - **espionage**: sehr viel Beute (Nyxari 133 Mio. Credits-Wert je Imperium), aber nur bei Terranern (8) und Chitari (18,7) ein guter Rang; verliert viele Sonden.
  - attack: viele Eroberungen, aber ebenso viele Verluste; nur Chitari (19,3) vorn.
- 2026-12-14: Release vorbereitet: Version 0.98.0 (Phasen 129–133), CHANGELOG und Neuigkeiten, Screenshots unverändert; news.test.ts grün.

## Offene Punkte
- Live-KI: zufällige Strategie je Imperium (eigener Schritt, nach den ersten Messungen).
- Balancing-Folgen (eigene Schritte, Skill `balance-change`): defense-Strategie überarbeiten (oder Bunker/Hangar zu schwach?), Rassenprofile Richtung economy/rush verschieben, wo diese klar vorn liegen; Kollektiv abschwächen.
