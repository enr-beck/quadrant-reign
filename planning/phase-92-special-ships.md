# Phase 92: Spezialschiffe, Teil 1 (Rahmen und einfache Fähigkeiten)

> Übersicht: [plan.md](plan.md) · Stand: 🚧 angelegt, Umsetzung noch nicht begonnen (Teil 2 von [concept-new-resource-special-ships.md](concept-new-resource-special-ships.md), Backlog A „Neuer Rohstoff und rassenspezifische Spezialschiffe“)

## Ausgangslage
- Seit Phase 89 (0.85.0) gibt es Nexium: Raffinerie, Forschung Nexium-Synthese, Markt und System-Händler. Verwendet wird es bisher nur für Ebene-3-Forschungen ab Stufe 6; in der Simulation erforscht die KI Nexium-Synthese deshalb erst im Spätspiel.
- Schiffe sind reine Wertepakete (`ShipDef`: `kind` combat/spy, Angriff, Verteidigung, Spionagewerte, Kosten in Credits und Titanium, Bauzeit). Es gibt keine Fähigkeiten einzelner Schiffstypen und keine Nexium-Kosten für Schiffe.
- Das Konzept sieht je Rasse ein Spezialschiff vor. Teil 2 (diese Phase) baut den Rahmen und die fünf einfachen Fähigkeiten, Teil 3 (spätere Phase) die fünf komplexen.

## Ziel & Scope
- Forschung **Sonderprojekte** (Ebene 3, braucht Nexium-Synthese 2) schaltet das Spezialschiff der eigenen Rasse frei; belegt einen der 4 Forschungsplätze der Ebene 3 (keine Sonderregel).
- Rahmen für Spezialschiffe:
  - Kosten in Credits, Titanium **und Nexium** (`ShipDef` bekommt Nexium-Kosten).
  - Fähigkeit als Feld an `ShipDef` (`ability: { kind: …, … }`), Werte in `constants.ts`.
  - Grenze 1 Spezialschiff je 50 Quadranten (mindestens 1), Schiffe im Bau zählen mit.
  - Kapazität 5 je Schiff.
  - Anzeige in Werft (Fähigkeit, Grenze) und Kampfbericht (eigene Zeile mit der Wirkung).
- Fünf Spezialschiffe mit einfachen Fähigkeiten:

  | Rasse | Schiff | Fähigkeit |
  |---|---|---|
  | Nyxari | Schattenkurier | Diebstahl mit ihm umgeht 50 % des Bunkers (alle drei Rohstoffe) |
  | Korund-Clans | Tiefenbohrschiff | fördert zu Hause 1 Nexium und 20 Titanium je Tick (ohne Quadrant) |
  | Lumen-Orden | Leitstern | Flottenkommandant: +2 % Angriff und Verteidigung der Flotte, in der er fliegt (höchstens 1 je 100 Schiffe zählt) |
  | Sylphen | Sprungkorvette | halbiert die Flugzeit einer Flotte mit mindestens 1 Korvette je 250 Schiffe |
  | Chitari | Nestschiff | alle 10 Ticks 1 Panzerling je Nestschiff (bis zur freien Kapazität) |

- KI: Sonderprojekte und Spezialschiffe in Forschungs- und Bauplanung, je Fähigkeit eine einfache Heuristik (wann bauen, wann mitschicken), Gewichtung in `AI_PROFILES`; Nexium-Synthese so früh, dass die KI Nexium für die Schiffe hat.
- **Nicht** im Scope: die Spezialschiffe von Terranern, Drakoniden, Tech-Kollektiv, Pyrarchen und Umbriten (Bergungsträger, Hortplünderer, Assimilator, Glutbomber, Abfangnetz → Teil 3), Nexium als Kampfbeute (kommt mit dem Hortplünderer), zweites Spezialschiff je Rasse, Unterhalt, Ausbaustufen von Einrichtungen.

## Entscheidungen
- **Konzept:** Rahmen und Schiffe wie in [concept-new-resource-special-ships.md](concept-new-resource-special-ships.md), Teil 2 und Teil 3 Punkt 2.
- **Rassen ohne Schiff in dieser Phase** (User, 2026-12-12): Terraner, Drakoniden, Tech-Kollektiv, Pyrarchen und Umbriten können Sonderprojekte noch **nicht** erforschen (eigener Validierungsgrund „kommt später“); ihr Spezialschiff erscheint als „geplant“. So bezahlt niemand eine Forschung ohne Schiff. Mit Teil 3 fällt die Sperre.
- **Kampfrolle** (User, 2026-12-12): Spezialschiffe kämpfen mit niedrigen eigenen Werten mit und können zerstört werden. Leitstern und Sprungkorvette fliegen in der Flotte, Tiefenbohrschiff und Nestschiff verteidigen zu Hause, der Schattenkurier ist ein Spionageschiff und trägt das Risiko der Spione.
- **Über der Grenze** (User, 2026-12-12): Verliert ein Imperium Quadranten und liegt über der Grenze, bleiben vorhandene Spezialschiffe erhalten; neue können erst gebaut werden, wenn die Grenze es wieder erlaubt. Kein Verfall.
- **Werte** (User, 2026-12-12): Startwerte aus dem Konzept (2.000 Cr + 500 Ti + 300 Nexium, 40 Ticks Bauzeit, 5 Kapazität), Feinschliff nur per `npm run simulate`, Ergebnis im Statuslog.
- **Version:** 0.86.0 (Minor, weil Spielstand, Protokoll und Server betroffen; 0.85.0 ist veröffentlicht). Protokollversion steigt (42); `STATE_VERSION` steigt nur, falls ein neues Pflichtfeld nötig ist (z. B. Zähler für das Nestschiff), sonst optionale Felder ohne Migration.

## Arbeitspakete
- [ ] game-core Typen & Konstanten: `ShipDef` mit Nexium-Kosten und `ability`, `ShipKind`/Kennzeichen „Spezialschiff“, Forschung `specialProjects` (Ebene 3, braucht `nexiumSynthesis` 2), fünf Schiffe in `SHIPS`, `SPECIAL_SHIP_*` (Grenze je Quadranten, Kapazität), Fähigkeitswerte
- [ ] game-core Bau: `BUILD_SHIPS`/Warteschlange prüft Forschung, Rassen-Sperre, Grenze (inkl. Schiffe im Bau) und Nexium; Kosten-/Max-Berechnung (`maxCount`, `calculator.ts`) mit Nexium
- [ ] Fähigkeiten:
  - [ ] Schattenkurier: Diebstahl mit Kurier umgeht 50 % des Bunkers (`espionage.ts`)
  - [ ] Tiefenbohrschiff: Produktion zu Hause (`modifiers.ts`/`tick.ts`, Einnahmenübersicht `explain.ts`/`summary.ts`)
  - [ ] Leitstern: Kampfkraft-Bonus der Flotte mit Obergrenze je 100 Schiffe (`combat.ts`)
  - [ ] Sprungkorvette: halbe Flugzeit bei genug Korvetten (`getFleetTravelTicks`)
  - [ ] Nestschiff: alle 10 Ticks Panzerlinge bis zur freien Kapazität (`tick.ts`, Seeded-PRNG nicht nötig)
- [ ] Kampfbericht und Spielersicht: Wirkung der Fähigkeiten im Bericht (Leitstern-Bonus, Sprungkorvette in der Flottenansicht, Schattenkurier im Spionagebericht)
- [ ] game-core KI: Nexium-Synthese und Sonderprojekte in der Forschungsplanung, Spezialschiff-Anteil, Mitschicken von Leitstern/Korvette, Kurier bei Diebstahl; `AI_PROFILES`
- [ ] Unit-Tests: Freischaltung und Rassen-Sperre, Grenze (inkl. im Bau, über der Grenze nach Quadratverlust), Nexium-Kosten, jede Fähigkeit mit Grenzfällen, Kampf mit Verlust von Spezialschiffen, KI baut und nutzt sie, ggf. Migration
- [ ] Server/Protokoll: `PROTOCOL_VERSION` 42, Server-Tests anpassen
- [ ] Web: Werft mit Spezialschiff (Fähigkeit, Grenze, Nexium-Kosten, „geplant“ bei gesperrten Rassen), Forschung, Kampf- und Spionagebericht, Flottenansicht; Texte in `i18n/de/…`/`en/…`, Icons
- [ ] Hilfe und `docs/gameplay*.md` (`npm run docs`, Schiffe geändert)
- [ ] Balancing per `npm run simulate` (Kosten, Amortisation von Tiefenbohrschiff und Nestschiff, KI-Nutzung), Ergebnis im Statuslog
- [ ] Browser-Test Desktop und Smartphone (`mobile.spec.ts`: Werft mit Spezialschiff, Bericht), Screenshots prüfen
- [ ] Version 0.86.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-12: Phase angelegt. Entscheidungen zu Rassen ohne Schiff, Kampfrolle, Grenze und Werten mit dem User geklärt.

## Offene Punkte
- Sonderprojekte: nur eine Stufe (reine Freischaltung) oder mehrere Stufen mit Wirkung? Vorschlag: eine Stufe; bei der Umsetzung festlegen.
- Konkrete Kampf- und Spionagewerte der fünf Schiffe („niedrig“) und ihre Punkte in der Rangliste.
- Schattenkurier: Wie wird er mitgeschickt (eigenes Feld in der Diebstahl-Mission oder als Teil der Spionageflotte) und wie viele Kuriere braucht ein Diebstahl?
- Nestschiff: Zähler je Imperium oder fester Takt über die Tick-Nummer (alle 10 Ticks) – entscheidet, ob eine Migration nötig ist.
- KI: Heute erreicht sie Nexium erst im Spätspiel; für Spezialschiffe muss sie Nexium-Synthese früher erforschen (Wirkung auf das übrige Balancing per Simulation prüfen).
