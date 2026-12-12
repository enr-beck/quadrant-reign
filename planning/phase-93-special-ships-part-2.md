# Phase 93: Spezialschiffe, Teil 2 (komplexe Fähigkeiten der übrigen fünf Rassen)

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (Version 0.87.0) (Teil 3 Punkt 3 von [concept-new-resource-special-ships.md](concept-new-resource-special-ships.md), Fortsetzung von [Phase 92](phase-92-special-ships.md))

## Ausgangslage
- Seit Phase 92 (0.86.0) gibt es den Rahmen für Spezialschiffe: Forschung Sonderprojekte (Ebene 3, eine Stufe, braucht Nexium-Synthese 2), `ShipDef.ability`, Grenze 1 je volle 50 Quadranten (mindestens 1), Kapazität 5, Kosten 2.000 Cr + 500 Ti + 300 Nexium, 40 Ticks, Werft-Panel, KI-Bau (`aiBuildSpecialShips`). Umgesetzt sind Schattenkurier, Tiefenbohrschiff, Leitstern, Sprungkorvette und Nestschiff.
- Terraner, Drakoniden, Tech-Kollektiv, Pyrarchen und Umbriten können Sonderprojekte noch nicht erforschen (`RESEARCH_NOT_FOR_RACE`); Werft und Rassenführer zeigen ihr Schiff als „geplant“ (`raceGuide.plannedSpecial`).

## Ziel & Scope
- Fünf Spezialschiffe mit den vom User gewählten Varianten (2026-12-12):

  | Rasse | Schiff | Fähigkeit (entschieden) |
  |---|---|---|
  | Terraner | Bergungsträger | Nur nach **gewonnenen** Kämpfen: bringt je Träger bis zu 5 zerstörte eigene Kampfschiffe zurück, höchstens **15 %** der eigenen Verluste |
  | Drakoniden | Hortplünderer | Ein gewonnener Angriff raubt **15 %** der ungeschützten Vorräte (Bunker schützt); Credits und Titanium mit Laderaum 10.000 Cr-Wert je Schiff, **Nexium ohne Laderaum-Grenze** |
  | Tech-Kollektiv | Assimilator | Nach gewonnenem Kampf werden je Assimilator 2,5 % der zerstörten Gegnerschiffe zu eigenen Sprengdrohnen, **höchstens 5 %**, nur bis zur freien Kapazität |
  | Pyrarchen | Glutbomber | Ein gewonnener Angriff zerstört zusätzlich 2 Einrichtungen je Bomber auf nicht eroberten Quadranten, **höchstens 6 je Kampf**; **keine Wirkung gegen Ziele unter der Hälfte der eigenen Punkte**; eigene Zeile im Bericht des Verteidigers |
  | Umbriten | Abfangnetz | Je Netz +3 % Chance, dass eine feindliche Spionagemission vor der Ausführung abgefangen wird, **höchstens 20 %** (Seeded-PRNG); zählt als gescheiterte Mission, beide Seiten bekommen einen Bericht |

- Mit allen fünf Schiffen fällt die Rassen-Sperre von Sonderprojekte (`isResearchForRace` bzw. `RESEARCH_NOT_FOR_RACE` entfallen oder bleiben nur als Absicherung).
- KI: Sonderprojekte in allen Rassenprofilen, je Schiff eine einfache Heuristik (Bergungsträger, Hortplünderer, Assimilator und Glutbomber fliegen mit Angriffsflotten; Abfangnetz bleibt zu Hause).
- Kampf- und Spionageberichte nennen die Wirkung (zurückgeholte Schiffe, Plünderbeute, assimilierte Drohnen, zerstörte Einrichtungen, abgefangene Mission).
- **Nicht** im Scope: zweites Spezialschiff je Rasse, Unterhalt, Ausbaustufen von Einrichtungen, die offenen Kleinigkeiten aus Phase 92 (Nexium in Entlassen-Rückfrage und Kosten-Tooltip, Tiefenbohrschiff in der Einnahmenübersicht), sofern sie nicht nebenbei anfallen.

## Entscheidungen
- **Varianten** (User, 2026-12-12): alle fünf Schiffe aus dem Konzept, jeweils in der entschärften bzw. gestärkten Fassung (siehe Tabelle).
- **Umfang** (User, 2026-12-12): eine Phase für alle fünf, damit die Rassen-Sperre in einem Schritt fällt.
- **Werte:** Kosten, Bauzeit, Kapazität und Grenze wie in Phase 92; Kampfwerte Bergungsträger 0/30, Hortplünderer 20/20, Assimilator 20/20, Glutbomber 30/10, Abfangnetz Spionage 0/20 (Art „spy“, bleibt daheim).
- **Bergungsträger** (User, 2026-12-12): wirkt für die Siegerseite im Angriff (zurückgeholte Schiffe fliegen mit der Rückflotte) und in der Verteidigung (sofort daheim); nur überlebende Träger zählen, Spezialschiffe werden nicht zurückgeholt, anteilig auf die Schiffstypen verteilt.
- **Hortplünderer** (User, 2026-12-12): Laderaum in Credit-Wert, Titanium zum festen `MARKET_BASE_PRICE`; Beute aus den ungeschützten Vorräten vor dem Kampf, sofort gutgeschrieben (wie Recycling).
- **Assimilator** (Umsetzung): wirkt für die Siegerseite (Angriff und Verteidigung); freie Kapazität = Kapazität − belegt + eigene Verluste − zurückgeholte Schiffe.
- **Glutbomber** (User, 2026-12-12): größter Bestand zuerst (wie beim Quadrantverlust, ohne Zufall), Schutz nach Rangpunkten (`getEmpireScore`) vor dem Kampf; wirkt nach dem Quadrantverlust.
- **Abfangnetz** (User, 2026-12-12): abgefangene Mission zählt wie eine gescheiterte (Verluste inkl. Umbriten-Bonus, Statistik, Berichte); gewürfelt nur, wenn das Ziel Netze hat. `STATE_VERSION` bleibt 25 (keine neuen Pflichtfelder).
- **Version:** 0.87.0 (Minor, weil Spielstand, Protokoll und Server betroffen; 0.86.0 ist veröffentlicht). Protokollversion steigt (43); `STATE_VERSION` steigt nur, falls ein neues Pflichtfeld nötig ist.

## Arbeitspakete
- [x] game-core Typen & Konstanten: fünf Schiffe in `SHIPS`, neue `ShipAbility`-Arten (`salvage`, `plunder`, `assimilate`, `scorch`, `interceptSpy`), Werte in `constants.ts`
- [x] Bergungsträger: nach gewonnenem Kampf Rückholung in `resolveBattle`/Rückflug (`combat.ts`, `tick.ts`)
- [x] Hortplünderer: Beute nach gewonnenem Angriff, Bunker beachtet, Laderaum für Cr/Ti, Nexium ohne Grenze (`combat.ts`, Ressourcen beim Verteidiger abziehen)
- [x] Assimilator: Sprengdrohnen aus zerstörten Gegnerschiffen, bis zur freien Kapazität
- [x] Glutbomber: Einrichtungen auf nicht eroberten Quadranten zerstören, Obergrenze je Kampf, Punkte-Schutzregel; Verteidiger-Bericht
- [x] Abfangnetz: Abfangchance in `resolveSpyMission` vor der Ausführung (Seeded-PRNG), Berichte für beide Seiten
- [x] Rassen-Sperre von Sonderprojekte aufheben; KI-Profile und Heuristiken (`withSpecialProjects`, `chooseAttackFleet`, `aiBuildSpecialShips`)
- [x] Unit-Tests: jede Fähigkeit mit Grenzfällen (Niederlage ohne Wirkung, Obergrenzen, Bunker, Kapazität, Punkte-Schutz, PRNG-Determinismus), KI, ggf. Migration
- [x] Server/Protokoll: `PROTOCOL_VERSION` 43, Server-Tests anpassen
- [x] Web: Berichte (Kampf, Spionage, Verteidiger), Werft (geplant → Schiff), `raceGuide.plannedSpecial` entfernen; Texte in `i18n/de/…`/`en/…`
- [x] Hilfe und `docs/gameplay*.md` (`npm run docs`, Schiffe geändert)
- [x] Balancing per `npm run simulate`, Ergebnis im Statuslog
- [x] Browser-Test Desktop und Smartphone (`mobile.spec.ts`: Werft für eine der neuen Rassen, Bericht mit Fähigkeitszeile), Screenshots prüfen
- [x] Version 0.87.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-12: Phase angelegt. Varianten der fünf Schiffe und Umfang (eine Phase) mit dem User geklärt.
- 2026-12-12: Umsetzung. game-core: fünf Schiffe, `ShipAbility` `salvage`/`plunder`/`assimilate`/`scorch`/`interceptSpy`, Helfer in `specialShips.ts`, Wirkung in `resolveBattle` und `resolveSpyMission`, KI schickt Schiffe mit Flottenwirkung mit (`FLEET_ABILITIES`), Rassen-Sperre fällt von selbst (alle Rassen haben ein Schiff), `PROTOCOL_VERSION` 43. Web: Namen, Fähigkeitstexte, Berichtszeilen (zurückgeholt, assimiliert, geplündert, niedergebrannt, abgefangen), „geplant“ entfernt, Hilfe/Anleitung, `npm run docs`, Screenshots. Zusätzlich die Korrektur am Season-Ende (Server).
- 2026-12-12: E2E-Fixtures `hangarSession`/`lostAttackSession` nahmen „das letzte Kampfschiff der Rasse“ – das war jetzt das Spezialschiff; schließen Spezialschiffe aus.
- 2026-12-12: Checks: `npm run typecheck` grün; Vitest 1413/1413 (game-core 871, davon 16 in `specialShipsPhase93.test.ts`); Web-Build ok; Playwright chromium (game, gameplay, revenge, return-feedback: 74/74, neu: Terraner-Werft, Kampfbericht mit Plünderung) und mobile/iphone (Spezialschiff, Berichte: 40/40) grün.
- 2026-12-12: `npm run simulate`: Sonderprojekte erforschen jetzt Terraner (0,9), Lumen (1) und selten Nyxari (0,1); Terraner enden mit weniger Quadranten (849 statt 974), weil Forschung in Nexium/Sonderprojekte geht. Übrige Rassen im Rahmen der Streuung. Werte bleiben.

- 2026-12-12: CI und E2E auf GitHub für 5a11066 grün (chromium, mobile, iphone); Tag v0.87.0 gesetzt, Server, Pages und Release erfolgreich (/health: 0.87.0, Protokoll 43, Tick 1199).

## Offene Punkte
- Live-Feedback abwarten: Stärke von Assimilator (Kollektiv bleibt stärkste KI-Rasse) und Glutbomber.
- Kampfrechner berücksichtigt die Fähigkeiten nach dem Kampf (Bergung, Plünderung, Assimilation, Glutbomber) nicht.
- Aus Phase 92 weiter offen: Nexium in Entlassen-Rückfrage und Kosten-Tooltip, Tiefenbohrschiff in der Einnahmenübersicht.
