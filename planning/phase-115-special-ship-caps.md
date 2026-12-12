# Phase 115: Grenzen der schwachen Spezialschiffe anheben

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-13 (Version 0.89.0) (Messung 2026-12-13 nach Phase 114, Backlog „Beobachten: Nexium und Spezialschiffe“)

## Ausgangslage
Messung nach der KI-Korrektur aus [Phase 114](phase-114-nexium-ai-collapse.md) (1.500 Ticks, 12 Seeds, Sonderprojekte erzwungen, echte Fähigkeit gegen wirkungslose bei gleichen Kosten): Sprungkorvette, Leitstern und Tiefenbohrschiff wirken (+9 bis +12 % Quadranten), die übrigen liegen im Rauschen. Vier Schiffe hängen an festen Obergrenzen, die schon mit wenigen Schiffen erreicht sind:

| Schiff | Grenze heute | gemessen |
|---|---|---|
| Bergungsträger | höchstens 15 % der eigenen Verluste, nur nach Sieg | 9 Schiffe je Angriff = 5 % der Verluste |
| Assimilator | höchstens 5 % der zerstörten Gegnerschiffe (ab 2 Schiffen) | 4 Drohnen je Angriff bei Flotten von 5.500 |
| Glutbomber | höchstens 6 Einrichtungen je Kampf (ab 3 Bombern) | 2,4 je Angriff |
| Abfangnetz | höchstens 20 % (ab 7 Netzen) | 10,5 % der feindlichen Spionage abgefangen |

## Ziel & Scope
- Grenzen anheben (Werte unten), Nachweis per Simulation.
- Prüfen, ob beim Assimilator die freie Schiffskapazität statt der Grenze bremst, und warum beim Abfangnetz nur 10,5 % statt bis zu 20 % ankommen; Ergebnis im Statuslog, Korrektur nur nach Rücksprache.
- **Nicht** im Scope: Hortplünderer, Schattenkurier, Nestschiff (Wirkung erst mit mehr Seeds klären), Sprungkorvette/Leitstern (im Live-Betrieb beobachten), Kosten und Obergrenze je 50 Quadranten.

## Entscheidungen
- **Werte** (User, 2026-12-13): Bergungsträger `SALVAGE_CARRIER_MAX_SHARE` 0,15 → 0,3 (weiter nur nach Sieg); Assimilator `ASSIMILATOR_MAX_SHARE` 0,05 → 0,2 (je Schiff weiter 2,5 %); Glutbomber `EMBER_BOMBER_MAX_PER_BATTLE` 6 → 20 (2 je Bomber, Punkte-Schutz bleibt); Abfangnetz `INTERCEPTOR_NET_MAX_CHANCE` 0,2 → 0,3.
- **Zeitpunkt:** Spielregel-Änderung; passt am besten zum Start einer Season (siehe `plan.md`, „Spielregeln, die am besten zum Start einer Season kommen“).
- **Version:** in die offene Version 0.89.0 eingearbeitet (noch nicht veröffentlicht); Protokollversion bleibt.

## Arbeitspakete
- [x] Werte in `packages/game-core/src/constants/ships.ts`, `npm run docs`
- [x] Unit-Tests der Grenzen anpassen bzw. ergänzen
- [x] Assimilator-Kapazität und Abfangquote prüfen
- [x] Nachweis per Simulation (Vergleich mit/ohne Fähigkeit), Ergebnis im Statuslog
- [x] Texte prüfen, die Grenzen nennen (Hilfe, Fähigkeitstexte, Kampfrechner), `docs/gameplay*.md`
- [x] CHANGELOG und Neuigkeiten in 0.89.0 ergänzen (`/release`)

## Statuslog
- 2026-12-13: Phase angelegt, Werte entschieden.
- 2026-12-13: Werte in `constants/ships.ts`; Texte und Kampfrechner lesen die Konstanten, nur `specialShipsPhase93.test.ts` und `e2e/game/shipyard.spec.ts` hatten feste Zahlen. `npm run docs` war seit Phase 99 kaputt (Texte werden erst bei Bedarf geladen): `build/updateDocs.ts` hinterlegt jetzt beide Sprachen vorab, Anleitung neu erzeugt.
- 2026-12-13: Neue Option `npm run simulate -- --special 1` (`apps/server/src/simulateSpecial.ts`): jeder Seed wirksam und neutral (wirkungslose Fähigkeiten bei gleichen Kosten), Sonderprojekte erzwungen; Ausgabe Quadranten je Rasse, Spezialschiffe je Angriff, Wirkung je Fähigkeit. Stellt `AI_PROFILES`/`SHIPS` danach wieder her (Test in `simulate.test.ts`).
- 2026-12-13: **Prüfungen:** Abfangnetz: Die 10,5 % der ersten Messung zählten alle Spionagen der Partie, auch vor dem ersten Netz und gegen Ziele ohne Netze zu Hause; gezählt nur gegen Ziele mit Netzen im Heimatsektor (aus dem Bericht des Spions, der auch unbemerkte Missionen erfasst) kommen 28,7 % an – die Grenze greift. Assimilator: nicht die Kapazität bremst, sondern die geringen Verluste der Verteidiger (Ø etwa 21 Schiffe je Sieg); er erreicht 16,5 % der zerstörten Gegner (Grenze 20 %), aber nur 3,5 Drohnen je Sieg.
- 2026-12-13: **Nachweis** (`npm run simulate -- --ticks 1500 --seeds 12 --special 1`, Quadranten neutral → wirksam): Lumen 7.233 → 8.183 (+13,1 %), Sylphen 4.926 → 5.383 (+9,3 %), Nyxari +3,2 %, Umbriten +2,3 %, Korund +1,2 %, Kollektiv +0,6 %, Pyrarchen −0,9 %, Drakoniden −2,2 %, Chitari −2,4 %, Terraner −4,2 % (Streuung etwa ±10 %). Wirkung: Bergungsträger 18,7 Schiffe je Sieg = 22,3 % der Verluste (vorher ≈ 5 %), Glutbomber 8,0 Einrichtungen je Sieg (vorher 2,4 je Angriff), Abfangnetz 28,7 %, Assimilator 3,5 Drohnen je Sieg, Hortplünderer Ø 415.540 Cr-Wert in 37 % der Angriffe, Leitstern Ø +30,4 % in 72 % der Angriffe, Sprungkorvette 15,0 → 10,4 Ticks und 92 statt 84 Angriffe je KI, Tiefenbohrschiff 8,4 Mio. Cr-Wert je KI, Nestschiff 3.503 Schiffe je KI.
- 2026-12-13: Typecheck ✅, Unit-Tests 1.479/1.479 ✅, Web-Build ✅, E2E gezielt (chromium): `game/app.spec` „Neuigkeiten“, `game/shipyard.spec` „Spezialschiff“ ✅.

## Offene Punkte
- Assimilator bleibt schwach, weil Verteidiger wenige Schiffe verlieren; eine andere Bezugsgröße (z. B. Anteil der eigenen Verluste oder der gegnerischen Flotte) wäre eine eigene Entscheidung.
- Glutbomber und Hortplünderer schaden dem Gegner deutlich, machen den eigenen Sieger aber nicht messbar größer – gewollt (Schaden statt Wachstum), im Live-Betrieb beobachten.
