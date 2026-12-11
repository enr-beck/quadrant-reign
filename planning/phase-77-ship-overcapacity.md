# Phase 77: Verfall von Schiffen über der Kapazität

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Arbeit (Backlog A „Schiffe über der Kapazität“, User 2026-12-11; Regeländerung vor dem Season-Start, Checkliste in `plan.md` Punkt 7)

## Ausgangslage
Die Schiffskapazität (`getShipCapacity` in `modifiers.ts`: Grundkapazität je Quadrant + Docks, Forschung „Erweiterte Kapazität“/„Dockerweiterung“/„Trägerdocks“, Rassenbonus) wird nur beim Bauauftrag geprüft (`INSUFFICIENT_CAPACITY` in `actions.ts`). Danach kann die belegte Kapazität (`getUsedCapacity`: Heimatschiffe + Bauschleife + Flotten unterwegs) über der Kapazität liegen, ohne dass etwas passiert:
- **Trick:** Docks bauen, Schiffe bauen, Docks abreißen (`DEMOLISH`): Die Schiffe bleiben, der Bauplatz ist wieder frei.
- **Eroberung:** Wer Quadranten verliert, verliert Grundkapazität, behält aber alle Schiffe.

Die Regel sollte zum Start einer Season kommen, weil der Trick sonst von Anfang an genutzt wird und eine spätere Einführung mitten in der Runde unfair wäre.

## Ziel & Scope
- Liegt die belegte Kapazität über der Kapazität, verfällt jeden Tick ein Teil der überzähligen Schiffe.
- Ereignis für das betroffene Imperium und Warnung in der Oberfläche (Werft und Statusleiste), solange die Flotte über der Kapazität liegt.
- KI berücksichtigt die Regel (keine Docks abreißen, die sie über die Kapazität bringen).
- **Nicht** im Scope: Abriss sperren (bewusst nicht gewählt, der Verfall deckt Abriss und Eroberung gemeinsam ab); Kapazität nach Schiffsgröße (Backlog B, eigene Entscheidung).

## Entscheidungen
- **Mechanik: Verfall je Tick** statt Sperre des Abrisses (User, 2026-12-11).
- **Gilt immer**, auch nach Quadrantenverlust durch Eroberung, nicht nur nach dem Abriss von Docks (User, 2026-12-11).
- **Satz:** 10 % des Überschusses je Tick, aufgerundet, mindestens 1 Schiff (`SHIP_OVERCAPACITY_DECAY_RATE = 0.1` in `constants.ts`). Überschuss = `getUsedCapacity − getShipCapacity`.
- **Auswahl:** anteilig zur Anzahl je Typ über Kampf- und Spionageschiffe (beide belegen Kapazität), Zufallsrundung mit dem Seeded-PRNG wie in Phase 74. Die Gesamtzahl der Verluste je Tick steht fest; die Verteilung auf die Typen erfolgt anteilig (Rest per PRNG), damit „mindestens 1“ immer gilt.
- **Betroffen sind nur Heimatschiffe:** Flotten unterwegs und Aufträge in der Bauschleife zählen zum Überschuss, verfallen aber nicht. Sind keine Heimatschiffe da, verfällt in diesem Tick nichts. Der Verlust ist höchstens die Zahl der Heimatschiffe.
- **Untergrund-Hangar** ist kein Lager (senkt nur Verteidigungsverluste) und spielt hier keine Rolle.
- **Reihenfolge im Tick:** Der Verfall kommt nach Bau-, Abriss- und Kampfauflösung des Ticks, damit eine im selben Tick fertige Dock-Erweiterung den Verfall verhindert. Genaue Stelle in `advanceTick` bei der Umsetzung festlegen und im Statuslog notieren.
- **Version:** Minor 0.77.0 (Spielregel, neues Ereignis im Spielstand/Protokoll); Protokollversion steigt, falls der neue Ereignistyp das erfordert. Keine Spielstand-Migration nötig, die Änderung kommt vor dem Reset.

## Arbeitspakete
- [ ] game-core: Konstante `SHIP_OVERCAPACITY_DECAY_RATE` in `constants.ts`; Funktion für Überschuss und Verfall (reine Funktion, z. B. in `ships.ts`/`modifiers.ts`), Aufruf in `advanceTick`; neues Ereignis (z. B. `SHIPS_DECAYED` mit Schiffsliste)
- [ ] KI: Docks nur abreißen, wenn die Flotte danach in die Kapazität passt (bzw. prüfen, ob die KI überhaupt Docks abreißt); bei Überschuss nach Eroberung nichts Besonderes
- [ ] Unit-Tests: kein Verfall bei voller/unterschrittener Kapazität; 10 % aufgerundet und mindestens 1; anteilig je Typ inkl. Spionageschiffe; Flotten unterwegs und Bauschleife zählen zum Überschuss, verfallen aber nicht; keine Heimatschiffe → kein Verlust; nach Abriss von Docks; nach Quadrantenverlust; Determinismus (gleicher Seed → gleiches Ergebnis); State wird nicht mutiert
- [ ] Simulation (`npm run simulate`): KI-Wachstum unverändert bzw. Verfall bei der KI selten
- [ ] Web: Ereignis in Meldungen/Protokoll, Warnung in Werft und Statusleiste bei Überschuss (mit Anzahl überzähliger Schiffe), Texte in `de.ts`/`en.ts`; Farben über Theme-Variablen
- [ ] Hilfe und `docs/gameplay*.md` (Fließtext zur Kapazität)
- [ ] Browser-Test Desktop und Smartphone (`mobile.spec.ts`), Screenshots prüfen
- [ ] Version 0.77.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-11: Phase angelegt; Entscheidungen mit dem User geklärt (Verfall je Tick, gilt auch nach Eroberung, 10 %, anteilig je Typ, nur Heimatschiffe).

## Offene Punkte
- Prüfen, ob Sabotage oder andere Effekte Docks zerstören können (weiterer Weg in den Überschuss, wird vom Verfall automatisch mit abgedeckt).
- Wortlaut der Warnung: „über der Kapazität“ plus Hinweis auf Abhilfe (Docks bauen, Schiffe entlassen, Forschung).
