# Phase 139: Flotten-Rücklage der KI

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (Backlog B „KI hält zu wenig Flotte zur Verteidigung zurück“, Live-Auswertung 2026-12-15)

## Ausgangslage
`chooseAttackFleet` (`ai.ts`) schickt bei jedem Angriff fest `AI_ATTACK_FLEET_SHARE` = 80 % jeder Angriffsschiffsart los, gleich für alle Rassen und Strategien. Daheim bleiben nur reine Verteidiger (Angriff 0); Spezialschiffe mit Flottenwirkung fliegen alle mit. `aiAttack` prüft nicht, ob schon eine eigene Angriffsflotte unterwegs ist: Ein zweiter Angriff im Anflug- oder Rückflugfenster nimmt wieder 80 % vom Rest, daheim bleiben dann 20 %, 4 %, … Auch gemeldete feindliche Flotten im Anflug (`threatSpotted`, Phase 128) spielen keine Rolle.

Live-Beleg (Season 2, Tick 1941, 0.100.0, Angriffsprotokoll `hostility`, siehe Backlog B „Zwischenstand 2026-12-15“):
- KIs haben 85 % der Zeit eine Angriffsflotte unterwegs; 87 % ihrer Angriffe starten, während schon eine andere eigene Flotte unterwegs ist.
- Angriffe auf KIs gewinnen bei Flotte unterwegs 79 % (3.221 von 4.080), bei Flotte daheim 56 % (248 von 444).
- Die Spieler griffen 107 von 111 Mal an, während die Ziel-KI eine Flotte unterwegs hatte; seit Tick 1798 13 Angriffe, alle gewonnen (Ø 447 Quadranten).
- Momentaufnahme: Bei 4 von 5 Kollektiv-KIs sind 85–98 % der Angriffskraft unterwegs (bis 7 Flotten); daheim 18–123 Verteidigung je Quadrant, bei der einen KI mit Flotte daheim 311.

## Ziel & Scope
- **Höchstzahl gleichzeitiger Angriffsflotten:** neuer Profilwert (Arbeitsname `maxAttackFleets`); `aiAttack` startet keinen neuen Angriff, solange so viele eigene Angriffsflotten (Hin- oder Rückflug, ohne Spione) unterwegs sind. Strategiefaktoren in `AI_STRATEGIES` (z. B. `attack`/`rush` mehr, `defense` weniger).
- **Flottenanteil ins Profil:** `AI_ATTACK_FLEET_SHARE` wird zum Profilwert (Arbeitsname `attackFleetShare`) mit Strategiefaktoren; gedeckelt wie die übrigen Anteile (`AI_STRATEGY_CAPPED_KEYS`). Damit per `simulate --set … --ab 1` messbar.
- **Kein Angriff bei bemerkter Bedrohung:** Hat die KI eine feindliche Flotte im Anflug auf sich bemerkt (`threatSpotted`-Ereignis, Ankunft noch nicht erreicht), startet sie keinen neuen Angriff. Nur was die KI selbst sehen würde, kein Blick in fremde Flotten.
- Startwerte per `npm run simulate` / `simulate:compare` festlegen (Skill `balance-change`).
- **Nicht** im Scope: Mindestverteidigung daheim als Untergrenze (bewusst verworfen zugunsten der Höchstzahl, ggf. später); Rückruf laufender Flotten bei Bedrohung; Änderungen an Kollektiv-Balancing oder den schwachen KI-Rassen (eigene Backlog-Einträge, erst nach dieser Phase messen).

## Entscheidungen
- **Sperre über Höchstzahl je Profil** (User, 2026-12-16), nicht über eine Mindestverteidigung: eine Stellschraube, einfach zu messen und zu erklären.
- **Flottenanteil als Profilwert** (User, 2026-12-16): je Rasse/Strategie einstellbar, per `--set` messbar.
- **Bedrohung bremst Angriffe** (User, 2026-12-16): nutzt die vorhandenen `threatSpotted`-Ereignisse der KI.
- **Version:** nächste Minor-Version 0.101.0 (0.100.0 ist getaggt), weil sich das KI-Verhalten auf dem Server ändert; Spielstand und Protokoll bleiben unverändert (nur Profilwerte und KI-Logik), Protokollversion bleibt.

## Arbeitspakete
- [ ] Messen vorher: Referenzlauf `npm run simulate -- --ticks 1940 --seeds 6 --diagnose 100` sichern (Siege gegen KI, Verteidigung je Quadrant je KI-Rasse, Rassen-Ranking)
- [ ] game-core: `attackFleetShare` und `maxAttackFleets` in `AiProfile` (`types.ts`) und `constants/ai-profiles.ts` (Basis, Rassen falls nötig, Strategiefaktoren); `AI_ATTACK_FLEET_SHARE` entfällt
- [ ] game-core: `chooseAttackFleet(empire, profile)` mit Profilanteil; `aiAttack` zählt eigene Angriffsflotten und prüft bemerkte Bedrohungen vor dem Würfeln bzw. vor der Zielwahl (Determinismus: PRNG-Verbrauch beachten)
- [ ] Unit-Tests: Anteil je Strategie; kein Angriff bei Höchstzahl erreicht; Angriff wieder möglich nach Rückkehr; kein Angriff bei bemerkter Bedrohung, wieder möglich nach Ankunft; Spione zählen nicht als Angriffsflotte
- [ ] Simulation: Startwerte per `--set … --ab 1` bzw. `simulate:compare` festlegen; Ziel: weniger Niederlagen der KI ohne Einbruch ihres Wachstums, Kollektiv nicht weiter verstärkt; Ergebnis im Statuslog
- [ ] Hilfe/Spielanleitung prüfen, ob das KI-Verhalten dort beschrieben ist (`docs/gameplay*.md`, `npm run docs` falls Tabellen betroffen)
- [ ] Version 0.101.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-16: Phase angelegt (Backlog B, Live-Auswertung 2026-12-15; Entscheidungen des Users zu Sperre, Anteil und Bedrohung).

## Offene Punkte
- Zählt eine zurückkehrende Flotte voll gegen die Höchstzahl, oder nur Flotten auf dem Hinflug? (Vorschlag: beide, die Schiffe fehlen daheim in beiden Fällen.)
- Nach dem Deployment live prüfen: Anteil der Siege gegen KIs mit bzw. ohne Flotte unterwegs (gleiche Auswertung wie am 2026-12-15).
