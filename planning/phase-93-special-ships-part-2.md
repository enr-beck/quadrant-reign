# Phase 93: Spezialschiffe, Teil 2 (komplexe Fähigkeiten der übrigen fünf Rassen)

> Übersicht: [plan.md](plan.md) · Stand: 🚧 angelegt, Umsetzung noch nicht begonnen (Teil 3 Punkt 3 von [concept-new-resource-special-ships.md](concept-new-resource-special-ships.md), Fortsetzung von [Phase 92](phase-92-special-ships.md))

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
- **Werte:** Kosten, Bauzeit, Kapazität und Grenze wie in Phase 92; Kampfwerte „niedrig“ wie dort (Vorschlag: Bergungsträger 0/30, Hortplünderer 20/20, Assimilator 20/20, Glutbomber 30/10, Abfangnetz Spionage 0/20). Feinschliff per `npm run simulate`.
- **Version:** 0.87.0 (Minor, weil Spielstand, Protokoll und Server betroffen; 0.86.0 ist veröffentlicht). Protokollversion steigt (43); `STATE_VERSION` steigt nur, falls ein neues Pflichtfeld nötig ist.

## Arbeitspakete
- [ ] game-core Typen & Konstanten: fünf Schiffe in `SHIPS`, neue `ShipAbility`-Arten (`salvage`, `plunder`, `assimilate`, `scorch`, `interceptSpy`), Werte in `constants.ts`
- [ ] Bergungsträger: nach gewonnenem Kampf Rückholung in `resolveBattle`/Rückflug (`combat.ts`, `tick.ts`)
- [ ] Hortplünderer: Beute nach gewonnenem Angriff, Bunker beachtet, Laderaum für Cr/Ti, Nexium ohne Grenze (`combat.ts`, Ressourcen beim Verteidiger abziehen)
- [ ] Assimilator: Sprengdrohnen aus zerstörten Gegnerschiffen, bis zur freien Kapazität
- [ ] Glutbomber: Einrichtungen auf nicht eroberten Quadranten zerstören, Obergrenze je Kampf, Punkte-Schutzregel; Verteidiger-Bericht
- [ ] Abfangnetz: Abfangchance in `resolveSpyMission` vor der Ausführung (Seeded-PRNG), Berichte für beide Seiten
- [ ] Rassen-Sperre von Sonderprojekte aufheben; KI-Profile und Heuristiken (`withSpecialProjects`, `chooseAttackFleet`, `aiBuildSpecialShips`)
- [ ] Unit-Tests: jede Fähigkeit mit Grenzfällen (Niederlage ohne Wirkung, Obergrenzen, Bunker, Kapazität, Punkte-Schutz, PRNG-Determinismus), KI, ggf. Migration
- [ ] Server/Protokoll: `PROTOCOL_VERSION` 43, Server-Tests anpassen
- [ ] Web: Berichte (Kampf, Spionage, Verteidiger), Werft (geplant → Schiff), `raceGuide.plannedSpecial` entfernen; Texte in `i18n/de/…`/`en/…`
- [ ] Hilfe und `docs/gameplay*.md` (`npm run docs`, Schiffe geändert)
- [ ] Balancing per `npm run simulate`, Ergebnis im Statuslog
- [ ] Browser-Test Desktop und Smartphone (`mobile.spec.ts`: Werft für eine der neuen Rassen, Bericht mit Fähigkeitszeile), Screenshots prüfen
- [ ] Version 0.87.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-12: Phase angelegt. Varianten der fünf Schiffe und Umfang (eine Phase) mit dem User geklärt.

## Offene Punkte
- In 0.87.0 mit aufnehmen (CHANGELOG „Fixed“): Season-Ende wartet, bis der angekündigte Zeitpunkt wirklich erreicht ist (`setTimeout` feuerte ~1 ms zu früh, `endedAt` lag vor `endsAt`; ließ den Server-Test beim Deploy von v0.86.0 scheitern).
- Bergungsträger: Rückholung sofort in den Heimatsektor oder mit der Rückflotte? (Vorschlag: mit der Rückflotte.)
- Hortplünderer: Laderaum je Schiff für Credits/Titanium in Cr-Wert (Titanium umgerechnet zum Marktpreis oder fester Faktor?).
- Glutbomber: Welche Einrichtungen zuerst (zufällig per PRNG oder nach Wert)? Zählt die Punkte-Schutzregel nach Rangliste oder Kampfkraft?
- Abfangnetz: Verliert der Angreifer bei einer abgefangenen Mission Spione wie bei einer gescheiterten (inkl. Umbriten-Bonus +50 %)?
