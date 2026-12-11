# Phase 77: Verfall von Schiffen über der Kapazität

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-11 (Version 0.77.0; Backlog A „Schiffe über der Kapazität“, User 2026-12-11; Regeländerung vor dem Season-Start, Checkliste in `plan.md` Punkt 7)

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
- **Version:** Minor 0.77.0 (Spielregel, neues Ereignis im Spielstand/Protokoll); Protokollversion **34 → 35**, weil alte Clients den Ereignistyp `SHIPS_DECAYED` in der PlayerView nicht kennen. Keine Spielstand-Migration nötig, die Änderung kommt vor dem Reset.

## Arbeitspakete
- [x] game-core: Konstante `SHIP_OVERCAPACITY_DECAY_RATE` in `constants.ts`; Funktion für Überschuss und Verfall (reine Funktion, z. B. in `ships.ts`/`modifiers.ts`), Aufruf in `advanceTick`; neues Ereignis (z. B. `SHIPS_DECAYED` mit Schiffsliste)
- [x] KI: geprüft – die KI reißt nie etwas ab (kein `DEMOLISH` in `ai.ts`); kein Umbau nötig
- [x] Unit-Tests: kein Verfall bei voller/unterschrittener Kapazität; 10 % aufgerundet und mindestens 1; anteilig je Typ inkl. Spionageschiffe; Flotten unterwegs und Bauschleife zählen zum Überschuss, verfallen aber nicht; keine Heimatschiffe → kein Verlust; nach Abriss von Docks; nach Quadrantenverlust; Determinismus (gleicher Seed → gleiches Ergebnis); State wird nicht mutiert
- [x] Simulation (`npm run simulate`): KI-Wachstum unverändert bzw. Verfall bei der KI selten
- [x] Web: Ereignis in Meldungen/Protokoll, Warnung in Werft und Statusleiste bei Überschuss (mit Anzahl überzähliger Schiffe), Texte in `de.ts`/`en.ts`; Farben über Theme-Variablen
- [x] Hilfe und `docs/gameplay*.md` (Fließtext zur Kapazität)
- [x] Browser-Test Desktop und Smartphone (`mobile.spec.ts`), Screenshots prüfen
- [x] Version 0.77.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-11: Phase angelegt; Entscheidungen mit dem User geklärt (Verfall je Tick, gilt auch nach Eroberung, 10 %, anteilig je Typ, nur Heimatschiffe).
- 2026-12-11: Umgesetzt. Typecheck grün; Unit-Tests game-core 729, server 205, web 302 grün (neu: `overcapacity.test.ts`, 14 Tests). Simulation 5 Seeds × 600 Ticks: KI 7 Ticks/25 Schiffe Verfall, Spieler keiner; übrige Kennzahlen unverändert. Playwright: game.spec „Über der Kapazität“ (chromium) und mobile.spec „Warnung über der Kapazität“ (mobile 412/360, iphone 390/375) grün; Screenshots Desktop und 360 px geprüft. Version 0.77.0.

## Implementierungsnotizen
- `overcapacity.ts`: `getDecayCount` (10 % aufgerundet mit `ceilSafe`, damit 30 × 0,1 nicht 4 ergibt), `distributeLosses` (abgerundete Anteile, Rest per PRNG gewichtet nach Bruchteil, je Typ höchstens +1; Summe immer exakt), `decayOverCapacity`. `getShipExcess` in `modifiers.ts`.
- `advanceTick`: Verfall nach `completeMissions`, vor den Warteschlangen; der PRNG wird nur gezogen, wenn verteilt werden muss (sonst bleiben alle Simulationen ohne Überschuss identisch).
- Web: Warnung `.notice.wide` über den Panels der Werft, „n zu viel“ in der Statusleiste (`.stat .delta.bad`), Kapazitätsbalken über 100 % in `--bad` (`.meter-fill.over`, gilt für alle Meter). Hilfe (Werft) und `docs/gameplay*.md` ergänzt.
- `npm run simulate` zeigt jetzt „Verfall über der Kapazität“ je Gruppe.

## Offene Punkte
- Sabotage zerstört nur Schiffe, keine Gebäude: kein weiterer Weg in den Überschuss.
- Nach dem Season-Start beobachten, ob Spieler nach Eroberungen über den Verfall klagen (dann ggf. Satz senken oder Schonfrist).
