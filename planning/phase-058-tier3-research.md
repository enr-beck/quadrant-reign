# Phase 58: Neue Ebene-3-Forschungen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.58.0) (Wunsch des Betreibers, 2026-12-09)

## Ausgangslage
Erweiterte Planetenkapazität, Dockerweiterung und Verstärkte Schilde führen zu keiner Ebene-3-Forschung. Der Kampf hat
gar keine Ebene 3: Waffentechnik führt nur zur Spionage (Tarnfelder), Verstärkte Schilde ist eine Sackgasse.

## Ziel & Scope
Vier neue Ebene-3-Forschungen (Höchststufe 10), die jede Ebene-2-Sackgasse fortsetzen und einen Kampf- und
Logistikzweig bilden:

| Forschung | Voraussetzungen | Wirkung je Stufe |
|---|---|---|
| Planetare Bollwerke (`planetaryBulwarks`) | Verstärkte Schilde 3, Erw. Planetenkapazität 2 | +0,5 Grundverteidigung je Quadrant |
| Bergungsteams (`salvageTeams`) | Verstärkte Schilde 3, Waffentechnik 3 | +5 % des Titaniums eigener zerstörter Kampfschiffe zurück |
| Orbitale Trägerdocks (`carrierDocks`) | Dockerweiterung 3, Erw. Planetenkapazität 3 | +3 % gesamte Schiffskapazität |
| Invasionsdoktrin (`invasionDoctrine`) | Waffentechnik 3, Verstärkte Schilde 2 | +0,5 Prozentpunkte Eroberungsrate |

- **Nicht** im Scope: neue Voraussetzungen für bestehende Ebene-3-Forschungen (Variante A wurde verworfen).

## Entscheidungen
- **Bollwerke:** Grundverteidigung je Quadrant = `QUADRANT_BASE_DEFENSE` + 0,5 × Stufe (Stufe 10: 6 statt 1). Wirkt vor den
  Verteidigungs-Multiplikatoren, wie die Grundverteidigung selbst. Ein voll mit Fregatten belegter Quadrant hat etwa 30
  Verteidigung, Stufe 10 bringt also rund ein Fünftel dazu.
- **Bergung:** Titanium statt Credits, damit es sich vom Recycling der Rassen (Credits aus allen Trümmern) unterscheidet.
  Abgerundet, wirkt für Angreifer und Verteidiger, im Kampfbericht und im Kampfrechner sichtbar. Von Untergrundhangars
  gerettete Schiffe zählen nicht als zerstört.
- **Trägerdocks:** Multiplikator auf die gesamte Kapazität, nach dem Rassenbonus (abgerundet). Wächst mit dem Imperium,
  anders als die flachen Ebene-2-Boni.
- **Invasionsdoktrin:** Rate = `CONQUEST_RATE` + 0,005 × Stufe (Stufe 10: 15 % statt 10 %), danach Rasse, Angriffs-Status und
  Größenschutz wie bisher; die Obergrenze (eigene Quadranten) gilt weiter.
- **KI:** Die neuen Forschungen kommen über `researchPlan` automatisch ans Ende aller Pläne.
- **Version:** Minor 0.58.0. Spielstand-Format 21 (Migration 20 → 21, neue Forschungen mit Stufe 0), Protokollversion 28
  (neue Felder im Kampfbericht).

## Arbeitspakete
- [x] game-core: Forschungen in `types.ts`/`constants.ts`, Wirkung in `combat.ts`/`modifiers.ts`, Migration 20 → 21
- [x] Unit-Tests: je Forschung Wirkung und Voraussetzungen, Bergung im Kampfbericht, Migration
- [x] Web: Texte de/en (Namen, Effekte, Kampfbericht, Kampfrechner, Hilfe/Formeln)
- [x] Browser-Test (Forschungsbaum zeigt die neuen Linien)
- [x] Simulation, Werte prüfen
- [x] Version 0.58.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-09: Phase angelegt.
- 2026-12-09: Umgesetzt. `getQuadrantBaseDefense`, `getSalvagedTitanium`/`getSalvageRate`, `getCarrierDocksBonus`, `getConquestRate`;
  Bergung in `settleBattle` (Kampfrechner) und im Kampfbericht (`attackerSalvaged`/`defenderSalvaged`). Migration 20 → 21,
  Protokoll 28. Web: Namen/Effekte de/en, Bergung in Bericht und Rechner, Hilfe (Kampf, Einrichtungen, Formeln).
  Typecheck grün, Unit-Tests 627 + 173 + 260 grün (neu `tier3Research.test.ts` mit 12 Tests, Render-Test Bergung).
  Browser-Test „Forschung als Baum“ (22 Linien, neue Knoten gesperrt) auf chromium, „Forschungsbaum passt“ auf mobile/iphone grün;
  Screenshot 61 und Anleitungs-Screenshots geprüft. Simulation (20 KI, 1500 Ticks, 3 Seeds) unverändert (KI-Schnitt 3241
  Quadranten): Die KI erreicht die neuen Forschungen am Planende in dieser Zeit nicht. Version 0.58.0.

## Offene Punkte
- **KI:** nutzt die neuen Forschungen erst nach allen anderen. Drakoniden/Pyrarchen (Angriff, Schilde 10) könnten
  Invasionsdoktrin bzw. Bergungsteams früher bekommen – erst mit Simulation entscheiden.
- **Begrenzung der Ebene-2/3-Forschungen** (Prüfauftrag des Betreibers, 2026-12-09): Auswertung siehe unten; entschieden für Variante 1 nur auf Ebene 3 → [Phase 59](phase-059-research-slots.md).

## Prüfung: Begrenzung der Ebene-2/3-Forschungen
- Heute begrenzt nur die Zeit: eine Forschung gleichzeitig, alle 210 Stufen dauern ohne Rassenbonus
  40 × 16 + 70 × 24 + 100 × 36 = 5.920 Ticks (bei 30 s je Tick gut 49 Stunden). Kosten bremsen spät kaum (KI nach 1500
  Ticks mehrere 100.000 Cr/Tick, eine Ebene-3-Forschung bis Stufe 10 kostet 6,4 Mio.). Lange Runden enden also mit
  allen Forschungen bei allen – keine Spezialisierung.
- Varianten:
  1. Feste Plätze je Ebene (z. B. 5 von 7 auf Ebene 2, 4 von 10 auf Ebene 3; Stufe ≥ 1 belegt einen Platz).
  2. Stufenbudget je Ebene (z. B. 40 Stufen auf Ebene 3), flexibler als ganze Plätze.
  3. Weiche Grenze: jede weitere begonnene Forschung derselben Ebene verteuert alle anderen (z. B. +25 %).
  4. Gegensatzpaare: z. B. Bollwerke oder Invasionsdoktrin, Pionierprogramm oder Kolonialverwaltung.
- Folgen einer harten Grenze: Ablehnungsgrund in `validateAction`, Anzeige freier Plätze, Migration für Spieler über
  der Grenze (behalten, aber nichts Neues beginnen), KI-Pläne je Rasse auf die Plätze zuschneiden, Möglichkeit eine
  Forschung aufzugeben (sonst sind Fehlgriffe endgültig), Auftrag „researchTier3“ bleibt erfüllbar.
