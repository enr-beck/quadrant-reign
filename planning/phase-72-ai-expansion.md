# Phase 72: KI-Expansion bremsen

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-11, 0.79.0 (ursprünglich 0.72.0, nie veröffentlicht) (Backlog B „KI greift seit Phase 63 kaum noch an …“, Vorbereitung der neuen Season)

## Ausgangslage
Die KI wächst exponentiell. Messung `npm run simulate -- --ticks <N> --seeds 3` (20 KI, Stand 0.71.1), Quadranten je KI im Schnitt:

| Tick | 200 | 400 | 600 | 1.000 | 2.000 | 3.000 |
|---|---|---|---|---|---|---|
| KI | 117 | 442 | 1.278 | 3.750 | 11.595 | 20.829 |

Historie bei Tick 600: 399 (vor 0.50) → 694 (0.62) → 1.056 (0.63) → 1.278 (0.71.1).

Die Diagnose im Backlog („die KI greift kaum noch an“) ist überholt: KI→KI-Angriffe liegen bei 2.047 (vor 0.63: 2.556). Reglertests bei Tick 600:
- `annexBudgetShare` 0,8 → 0,4: −11 %; → 0,1: −32 %
- `attackChancePerTick` ×2: +13 % Angriffe, Quadranten unverändert
- `AI_ANNEX_FREE_SHARE` 0,2 → 0,1: −17 %; `AI_ANNEX_MAX_GROWTH_PER_TURN` 0,1 → 0,03: unverändert
- Gebäude ohne Titanium-Kosten (Idee des Users): −1 % (kein Hebel gegen die Expansion, gehört in die Balancing-Phase)

**Vergleich mit echten Spielern** (Live-Runde `038bfda7…`, älteste Sicherung Tick 3.221 mit Verlauf ab Tick 2.222; früherer Verlauf ist nicht mehr vorhanden). Kommandant ausgeklammert (hat aufgehört und alle Gebäude abgerissen, 2.948 Quadranten, 0 Gebäude).

| | Tick 2.222 | Tick 3.221 | Tick 5.281 | Wachstum 2.222→3.221 |
|---|---|---|---|---|
| pseudonormal (Mensch) | 26.443 | 45.377 | 72.808 | ×1,7 |
| Cap (Mensch) | 13.824 | 25.212 | 51.873 | ×1,8 |
| frühe KIs (empire-01…20), Median | ~5.500 | ~12.800 | ~23.000 | ×2,2 |
| beste KI (Draconis / Chitari) | 14.567 | 41.930 | 161.982 | ×2,9 / ×3,7 |

Einschränkung: Die Regeln haben sich während der Live-Runde mehrfach geändert, 30 KIs kamen später dazu. Trotzdem: Die heutige simulierte KI (11.595 bei Tick 2.000) liegt schon auf dem Niveau des schwächeren aktiven Menschen; bei gleichzeitigem Start würde die Mehrheit der KIs mit aktiven Menschen gleichziehen oder sie überholen.

## Ziel & Scope
- **Zielwert (aus den Live-Daten):** KI im Schnitt etwa auf dem Niveau der Live-KIs, die die aktiven Menschen klar hinter sich gelassen haben: ~5.500–7.000 Quadranten bei Tick 2.000 (heute 11.595), mittelfristiges Wachstum nicht über dem der Menschen (≤ ×1,8 von Tick 2.000 auf 3.000). Bei Tick 600 entspricht das etwa 600–700 (Stand 0.62).
- **Kopplung an die Flotte:** Die KI annektiert nur, wenn ihre Flotte das Profilziel (`fleetPowerPerQuadrant` × Quadranten) für Angriff und Verteidigung erreicht. Expansion und Rüstung passen zusammen, die KI ist nicht mehr „groß, aber leer“.
- **Feinabstimmung** mit Konstanten (`annexBudgetShare`, `AI_ANNEX_FREE_SHARE`, ggf. neuer Anteil des Flottenziels), bis die Simulation das Ziel trifft.
- Rassen-Spreizung beobachten (Chitari war live weit vorne).
- **Nicht** im Scope: Gebäude ohne Titanium-Kosten, Rassenboni, Kampfregeln (Balancing-Phase vor der Season), Spielregeln für Menschen.

## Entscheidungen
- **Variante:** Kopplung an die Flotte plus Feinabstimmung mit Konstanten (User, 2026-12-11).
- **Ziel:** an echten Spielern gemessen (User, 2026-12-11), siehe Zielwert oben.
- **Version:** Minor 0.72.0, weil sich das KI-Verhalten auf dem Server ändert; Spielregeln, Protokoll und Spielstand bleiben unverändert (Protokollversion bleibt).

- **Wert:** `AI_ANNEX_MIN_FLEET_SHARE = 0.5` nach der Messung unten. Die übrigen Konstanten (`annexBudgetShare`, `AI_ANNEX_FREE_SHARE`) bleiben, die Kopplung allein trifft das Ziel.

## Arbeitspakete
- [x] game-core: Annexion an das Flottenziel koppeln (`aiFleetReadyForAnnex` in `aiAnnex`), `AI_ANNEX_MIN_FLEET_SHARE` in `constants.ts`
- [x] Messung mit `npm run simulate` bei 600/2.000/3.000 Ticks, Konstanten einstellen, Ergebnis hier festhalten
- [x] Unit-Tests: keine Annexion unter dem Flottenziel, Schwelle bei Angriff und Abwehr, Schiffe im Bau zählen
- [x] Backlog-Eintrag nach `phases-done.md`
- [x] Hilfe/Doku geprüft: KI-Annexion nirgends beschrieben, keine Änderung
- [x] Version 0.72.0, CHANGELOG, Neuigkeiten

## Messung (2026-12-11)
`npm run simulate -- --ticks <N> --seeds 3` (20 KI), Quadranten je KI im Schnitt, in Klammern KI→KI-Angriffe:

| Flottenanteil | Tick 600 | Tick 2.000 | Tick 3.000 | Tick 4.000 | Tick 5.000 |
|---|---|---|---|---|---|
| ohne Kopplung (0.71.1) | 1.278 (2.047) | 11.595 | 20.829 | – | – |
| 1,0 | 363 (1.641) | 2.764 (6.278) | 6.965 (9.801) | – | – |
| 0,7 | 457 (1.835) | 4.156 (7.197) | 11.483 (11.112) | – | – |
| **0,5** | 569 (1.825) | 5.970 (7.421) | 14.697 (11.783) | 24.287 | 33.485 |

Bewertung (0,5):
- Bei Tick 2.000 im Zielbereich (5.500–7.000), etwa halb so groß wie Cap live bei Tick 2.222 (13.824). Der KI-Schnitt bleibt auch später unter Cap (Tick ~4.300: 41.312, Tick 5.281: 51.873).
- Wachstum 2.000→3.000 ×2,5 (über dem der Menschen, aber auf viel kleinerem Stand), 4.000→5.000 ×1,4 wie die Menschen.
- Die stärksten Rassen erreichen bei Tick 5.000 das Niveau von pseudonormal (Chitari 71.100, Korund 69.500); schwächste Nyxari 11.500. Das ähnelt der Live-Verteilung (Median ~23.000, beste 162.000). Rassen-Spreizung bleibt Thema der Rassen-Auswertung nach dem Reset (Backlog B).
- KI→KI-Angriffe bei Tick 600 leicht gesunken (2.047 → 1.825); Vergleichswerte ohne Kopplung bei 2.000+ Ticks wurden nicht erhoben.

## Statuslog
- 2026-12-11: Phase angelegt, Ausgangsmessung und Live-Vergleich (siehe oben).
- 2026-12-11: Kopplung umgesetzt (`aiFleetReadyForAnnex`, `AI_ANNEX_MIN_FLEET_SHARE = 0.5`). Typecheck grün; Unit-Tests game-core 690, Server 205, Web 302 grün.
- 2026-12-11: Version 0.72.0 (CHANGELOG, Neuigkeiten); news.test, Typecheck, Web-Build und Browser-Tests „Neuigkeiten“ (chromium) grün.
- 2026-12-11: Unveröffentlichte Versionen 0.72.0–0.76.0 in 0.77.0 zusammengefasst (CHANGELOG, Neuigkeiten); diese Phase erscheint als Teil von 0.77.0.

## Offene Punkte
- Nach dem Season-Start die Wachstumskurven von KI und Menschen aus `seasons.db` vergleichen (Messpunkte gibt es jetzt ab Tick 0).
