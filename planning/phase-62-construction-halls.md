# Phase 62: Konstruktionshallen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.62.0; Backlog M „Konstruktionshallen nach Schiffsausgaben bewerten“)

## Ausgangslage
Konstruktionshallen senken die Schiffskosten um 2,5 % je Prozent Hallen-Anteil an den Quadranten, höchstens −50 % (bei 20 %). Eine Halle belegt einen Quadranten, auf dem sonst ein Raumhafen 200 Credits je Tick bringen würde. Rechnung: Eine Halle spart 2,5 % × 100 / Q der Schiffsausgaben S. Sie zieht erst bei S ≥ 80 Credits je Tick und Quadrant mit einem Raumhafen gleich, ein Reich mit ≈ 25 % Raumhäfen nimmt aber nur ≈ 50 Credits je Quadrant ein. Dazu kommt der Zinseszins der Raumhäfen (Credits → Quadranten → Raumhäfen), den gesparte Schiffskosten nicht haben.

Simulation (20 KI, 5 Seeds, 600 Ticks) gegenüber einer KI ohne Hallen: heute −28 % Punkte und −22 % Angriffskraft. Mehr Hallen machen es schlimmer (doppelter Anteil: −42 % Punkte). Die KI bremst sich mit ihrem festen Hallen-Anteil (5–15 % im `buildingMix`) selbst aus, und für Spieler sind Hallen eine Falle.

## Ziel & Scope
- **Bonus anheben**, damit Hallen für Schiffsbauer lohnen: −5 % je Prozent, höchstens −75 %, erreicht bei 15 % Anteil.
- **KI rechnet**, ob sich Hallen lohnen, statt einen festen Anteil zu bauen: Wert einer Halle (gesparte Schiffskosten je Tick) gegen den Ertrag eines Raumhafens. Lohnt es sich, baut sie bis zur Wirkungsgrenze; sonst keine weiteren.
- **Nicht** im Scope: Abriss bestehender Hallen durch die KI; andere Prozent-Einrichtungen (Späher-Station, Nanitenfabrik) – ggf. später nach demselben Muster; KI-Forschung nach Lage (Backlog M, eigener Punkt).

## Entscheidungen
- **Maximum bei einem Vielfachen von 5–10 % der Fläche** (Wunsch des Users; bisher 20 %/40 %). Getestete Varianten (Punkte/Angriff T600 gegenüber „ohne Hallen“): 2,5 %/50 %/20 % −28 %/−22 % · 4 %/80 %/20 % −11 %/−7 % · 4,5 %/90 %/20 % ±0 %/+13 % · 4 %/60 %/15 % −10 %/−11 % · **5 %/75 %/15 % +7 %/+19 %** · 5 %/50 %/10 % −10 %/±0 % · 6 %/60 %/10 % +4 %/+40 % · 7 %/70 %/10 % +24 %/+75 % · 8 %/80 %/10 % +50 %/+76 %. Gewählt: **5 %/75 %/15 %** – spürbarer Nutzen, aber kein Pflichtbau; 4,5 %/90 % bei 20 % wäre für Spieler, die bis zur Grenze bauen, zu extrem (Schiffe zu 10 % des Preises).
- **Folge:** Die KI wird insgesamt stärker als heute (sie bremst sich nicht mehr selbst), Spieler profitieren gleich. Bestehende Imperien mit 15–20 % Hallen haben einige Hallen über der Grenze (abreißen möglich).
- **Version:** Minor 0.62.0, weil der Server das Balancing mitrechnen muss (Patch-Tags deployen nur den Client); Protokollversion und Spielstand-Format bleiben.

## Arbeitspakete
- [x] game-core: `CONSTRUCTION_HALL_DISCOUNT_PER_PERCENT` 0,05, `CONSTRUCTION_HALL_DISCOUNT_MAX` 0,75 (Hilfe, Tooltips und Kosten lesen die Konstanten)
- [x] Unit-Tests: Rabatt je Anteil, Maximum, Wirkungsgrenze (8 Hallen bei 50 Quadranten), Rabatt × Rassenrabatt
- [x] game-core KI: `aiHallsWorthIt()` und Hallen-Ziel in `aiBuildingTargets` (bis zur Wirkungsgrenze oder keine weiteren, vorhandene bleiben), `AI_HALL_WORTH_FACTOR` in `constants.ts`; `buildingMix.constructionHall` wird nicht mehr verwendet
- [x] Unit-Tests KI: ohne Schiffsausgaben keine weiteren Hallen, hohe Ausgaben bis zur Grenze, Rechnung je Titaniumkurs, kein Abriss über der Grenze; Deckelungstest auf Späher-Stationen umgestellt
- [x] Simulation: rechnende KI vs. fester Anteil (Punkte, Angriff, Angriffshäufigkeit)
- [x] `npm run docs` (unverändert, Tabellen enthalten keine Hallen-Werte)
- [x] Version 0.62.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-09: Phase angelegt. Bonus auf 5 %/75 % geändert, Tests angepasst; Typecheck fehlerfrei, Unit-Tests 639 + 175 + 281 grün, `npm run docs` unverändert.
- 2026-12-09: KI rechnet (`aiHallsWorthIt`). Simulation 20 KI/5 Seeds/600 Ticks (Punkte, Angriff T600): ohne Hallen 15.994/2.900, fester Anteil 17.101/3.452, **rechnend 17.783/3.623** (+11 %/+25 % gegenüber ohne). Alle Rassen bauen bis zur Grenze (Anteil 12,5–14,9 %), weil ihr Schiffsbudget (40–60 %) über der Schwelle liegt. `npm run simulate` vorher → nachher: Angriffe KI→KI je Ziel und 100 Ticks 5,41 → 7,05 (Erfolg 68 % → 59 %), Angriffe auf passive Spieler 13 → 7, erster Angriff Tick 108 → 107; Punkte KI 11.522 → 17.586, aktive Spieler 15.941 → 22.862. Typecheck fehlerfrei, Unit-Tests 640 + 175 + 281 grün.

## Offene Punkte
- Späher-Stationen und Nanitenfabriken könnte die KI nach demselben Muster bewerten (Backlog M).
- Mit 0.62.0 übernimmt der Live-Server die neuen Werte; Imperien mit mehr als 15 % Hallen haben dann Hallen über der Wirkungsgrenze.
