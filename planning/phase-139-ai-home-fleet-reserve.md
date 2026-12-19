# Phase 139: Flotten-Rücklage der KI

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-16 (Version 0.101.0; Backlog B „KI hält zu wenig Flotte zur Verteidigung zurück“, Live-Auswertung 2026-12-15)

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
- [x] Messen vorher: Referenzlauf `npm run simulate -- --ticks 1940 --seeds 6 --diagnose 100` sichern (Siege gegen KI, Verteidigung je Quadrant je KI-Rasse, Rassen-Ranking)
- [x] game-core: `attackFleetShare`, `maxAttackFleets` und `holdAttackOnThreat` in `AiProfile` (`types.ts`) und `constants/ai-profiles.ts` (Basis, Rassen falls nötig, Strategiefaktoren); `AI_ATTACK_FLEET_SHARE` entfällt
- [x] game-core: `chooseAttackFleet(empire, share)` mit Profilanteil; `aiAttack` zählt eigene Angriffsflotten und prüft bemerkte Bedrohungen vor dem Würfeln bzw. vor der Zielwahl (Determinismus: PRNG-Verbrauch beachten)
- [x] Unit-Tests (`test/aiFleetReserve.test.ts`): Anteil je Strategie; kein Angriff bei Höchstzahl erreicht; Angriff wieder möglich nach Rückkehr; kein Angriff bei bemerkter Bedrohung, wieder möglich nach Ankunft; Spione zählen nicht als Angriffsflotte
- [x] Simulation: Startwerte per `--set … --ab 1` bzw. `simulate:compare` festlegen; Ziel: weniger Niederlagen der KI ohne Einbruch ihres Wachstums, Kollektiv nicht weiter verstärkt; Ergebnis im Statuslog
- [x] Hilfe/Spielanleitung prüfen, ob das KI-Verhalten dort beschrieben ist (`docs/gameplay*.md`, `npm run docs` falls Tabellen betroffen)
- [x] Version 0.101.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-16: Phase angelegt (Backlog B, Live-Auswertung 2026-12-15; Entscheidungen des Users zu Sperre, Anteil und Bedrohung).
- 2026-12-16: Referenzlauf vorher (Stand 7f8089a, `--ticks 1940 --seeds 6 --diagnose 100 --save`). Er liegt in `simulations/wip/2026-12-15_7f8089a_t1940-s6-ai20-p2-diag100.*`, weil beim Speichern schon Änderungen im Arbeitsverzeichnis lagen; gerechnet wurde der saubere Stand.
- 2026-12-16: Umsetzung: Profilwerte `attackFleetShare` (0,8, Strategie `defense` × 0,75, gedeckelt über `AI_STRATEGY_CAPPED_KEYS`), `maxAttackFleets` (1, Strategie `attack` × 2) und `holdAttackOnThreat` (1). `AI_ATTACK_FLEET_SHARE` entfällt. `aiAttack` prüft nach dem Würfeln die eigenen Angriffsflotten unterwegs (Hin- und Rückflug, ohne Spione) und bemerkte Bedrohungen (`THREAT_SPOTTED` an sich selbst, ohne Spione, Ankunft offen). Typecheck sauber, game-core 70 Dateien / 1.076 Tests grün (7 neue).
- 2026-12-16: **Messung vorher/nachher** (1.940 Ticks, 6 Seeds, `simulate:compare` gegen den Referenzlauf):
  - KI-Angriffe −62 % (15.167 → 5.696), Siegquote der KI-Angriffe 76 % → 94 %; erlittene Angriffe je KI-Rasse −46 bis −82 %.
  - Verteidigung je Quadrant (Diagnose) je KI-Rasse +20 % (Lumen) bis +148 % (Sylphen).
  - Punkte je KI-Rasse: Kollektiv −25 % (923k → 689k, der Ausreißer schrumpft), Terraner −10 %; Sylphen +67 %, Drakoniden +35 %, Pyrarchen und Umbriten +32 %, Lumen +29 %, Nyxari +23 %, Korund +11 %. Alle KIs zusammen +3 % Punkte, +5 % Quadranten.
  - Aktive Spieler −3 % Punkte; KI-Angriffe auf sie −25 % (63 → 47). Die Simulationsspieler greifen selten an und bilden die Live-Raubzüge nicht ab, die Wirkung gegen menschliche Angreifer zeigt erst die Live-Auswertung.
  - **Variante 2 Flotten für alle** (`--set ai.<rasse>.maxAttackFleets=2 --ab 1`, gegen die neue Einstellung): KI-Angriffe +75 %, Verteidigung je Quadrant −15 bis −51 %, Kollektiv wieder +28 %, schwache Rassen −10 bis −30 %. Fast das alte Bild, also bleibt es bei **1 Flotte** (Strategie `attack` 2).

- 2026-12-16: Hilfe-Prüfung (fällig mit 0.101.0) abgearbeitet, siehe `planning/docs-review.md`; Flotten-Rücklage selbst braucht keinen Hilfetext. Version 0.101.0 mit CHANGELOG und Neuigkeiten vorbereitet, noch nicht getaggt.
- 2026-12-16: Veröffentlicht als v0.101.0 (Commit d070f4e; E2E 49675208547 voll mit chromium/mobile/iphone grün). Deploy server, Deploy web, Pages und Release grün; `/health` meldet 0.101.0, Tick 1955, Spielstand ohne Fehler geladen.

## Offene Punkte
- Entschieden: Auch zurückkehrende Flotten zählen gegen die Höchstzahl, weil ihre Schiffe daheim genauso fehlen.
- Nach dem Deployment live prüfen (fällig ab 2026-12-17, nach etwa 100–200 Ticks): Anteil der Siege gegen KIs mit bzw. ohne Flotte unterwegs (gleiche Auswertung wie am 2026-12-15).
- **Live-Prüfung 2026-12-19** (Season ab 2026-12-16, Tick 500, 0.107.0, 50 KI + 2 Spieler): Angriffe auf KIs gewinnen bei Flotte unterwegs 83 % (224 von 270), bei Flotte daheim 51 % (86 von 170). Nur noch 61 % der Angriffe treffen eine KI mit Flotte unterwegs (vorher 90 %); „unterwegs“ ist aus Angriffsprotokoll und heutiger Reisezeit genähert. KI gegen KI 439 Angriffe (≈ 1,1 je Tick ab Schutzende, 70 % gewonnen), nie mehr als eine Angriffsflotte je KI in der Momentaufnahme. Ø Punkte je Rasse: Kollektiv 29k, Sylphen 26k, Lumen 21k, Korund 20k, Terraner 18k, Nyxari 17k, Umbriten und Pyrarchen 14k, Chitari und Drakoniden 13k. Wirkung gegen Raubzüge von Spielern weiter offen: bisher nur ein Spielerangriff.
