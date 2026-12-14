# Phase 131: simulate – Zusammensetzung festlegen und Späteinsteiger

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14 (Version 0.98.0) (Erweiterung 3 von 5 für `npm run simulate`; Backlog C „Einstiegshilfe für Späteinsteiger“)

## Ausgangslage
- Die KI-Rassen werden reihum verteilt (`--ai N`), die Rassen der Spieler je Seed reihum. Einen Lauf nur mit bestimmten Rassen (z. B. Kollektiv gegen Nyxari) gibt es nicht.
- Späteinsteiger lassen sich nicht simulieren. Live trat ein Späteinsteiger bei Tick 1457 bei und wurde danach von KIs abgegrast. Ob die längere Schutzzeit reicht, ist offen.
- Den Beitritt in eine laufende Partie regelt `addEmpire` in game-core (Bonus-Quadranten nach `LATE_JOIN_QUADRANT_SHARE`, Startkapital, längerer Anfängerschutz); der Live-Server nutzt dieselbe Funktion.

## Ziel & Scope
- `--ai-races collective:5,nyxari,lumen`: mit Anzahl genau so viele, die übrigen von `--ai` reihum auf die Rassen ohne Anzahl. Ohne `--ai` und nur mit Anzahlen gilt deren Summe.
- `--passive-races …` und `--active-races …`: Rassen der passiven bzw. aktiven Spieler reihum (ohne Angabe wie bisher je Seed reihum).
- `--late <Tick> --late-players N`: Bei Tick T treten je N Späteinsteiger beider Verhalten per `addEmpire` wie live bei. Sie bilden die neuen Gruppen `spät-passiv` und `spät-aktiv` mit den Rassen aus `--passive-races` bzw. `--active-races`.
- Kennzahlen ab dem Beitritt je Späteinsteiger-Gruppe (`summary.late`): Schutz in Ticks, Anteil angegriffen, Ticks bis zum ersten Angriff bzw. zur ersten Spionage (Median der Getroffenen), Quadranten und Punkte beim Beitritt und am Ende, verlorene Verteidigungen.
- **Nicht** im Scope: Was-wäre-wenn mit `--set` (Erweiterung 4), Strategien je Rasse (Erweiterung 5), Späteinsteiger-KI.

## Entscheidungen (mit dem User, 2026-12-14)
- **KI-Rassen:** `Rasse:Anzahl` und reine Rassen mischbar; ist die Summe der Anzahlen größer als `--ai`, oder fehlen ohne Rassen ohne Anzahl KI-Imperien, bricht der Aufruf mit Fehlertext ab. Unbekannte Rassen bringen die Liste der gültigen IDs.
- **Spieler:** je Verhalten eine eigene Liste (`--passive-races`, `--active-races`), ohne Anzahlen.
- **Späteinsteiger:** eigene Gruppen `spät-passiv` und `spät-aktiv`; alle Auswertungen je Gruppe zählen sie getrennt. Gruppen erscheinen nur in Läufen mit `--late` (Summary und Text unverändert ohne die Option). „Je Ziel und 100 Ticks“ rechnet für sie ab dem Beitritt.
- **Beitrittsreihenfolge:** abwechselnd passiv/aktiv, weil jeder Beitritt den Durchschnitt und damit den Quadranten-Bonus der folgenden senkt (live genauso).
- **Archiv:** lesbar im Dateinamen, nur wenn gesetzt (`air-collective5-nyxari5`, `pas-terran`, `act-korund-lumen`, `late400x2`); in `meta.options` in einheitlicher Schreibweise. `compare` liest fehlende Optionen alter Läufe als Standardwert, damit keine falsche Parameter-Warnung entsteht.
- **Version:** in die offene Version 0.98.0 eingearbeitet (mit Phase 129 und 130).

## Arbeitspakete
- [x] `simulateCli.ts`: Optionen mit Text (`parseSimulationArgsDetailed`, `parseRaceList`, `aiRaceList`, `playerRace`), Gruppen `BASE_GROUPS`/`LATE_GROUPS`/`simulationGroups`, Beitritt per `addEmpire`, `RunResult.late`
- [x] `simulateReport.ts`: Gruppen je Lauf (`GroupRecord`), `summarizeLate`, Textabschnitt „Späteinsteiger ab dem Beitritt“
- [x] `simulateArchive.ts`: Dateiname, `compare` mit Standardwerten für fehlende Optionen
- [x] Tests in `simulate.test.ts` und `simulateArchive.test.ts`
- [x] Gegenprobe: Lauf mit Referenzparametern unverändert; erster Späteinsteiger-Lauf, Befund im Backlog
- [x] CHANGELOG-Eintrag in 0.98.0 (mit Phase 129 und 130)

## Statuslog
- 2026-12-14: Phase angelegt; Fragen zu Erweiterung 3 mit dem User geklärt.
- 2026-12-14: Umgesetzt. Typecheck grün, Unit-Tests 1673/1673 (128 Dateien). Lauf mit Referenzparametern gegen den Lauf aus Phase 130 (`84d8459` gegen `3e4fb40`): alle 4629 Werte identisch (Δ 0). Späteinsteiger-Lauf `--ticks 1500 --seeds 3 --late 1000 --late-players 2`: Schutz +192 Ticks, erster Angriff im Median 223 (passiv) bzw. 242 (aktiv) Ticks nach dem Beitritt; spät-passiv alle angegriffen, 4,5 verlorene Verteidigungen, Quadranten 1161 → 1090, Credits ungenutzt (≈ 1900 Ticks Einkommen); spät-aktiv 1139 → 3216 Quadranten (aktive Spieler von Beginn an: 6575).
- 2026-12-14: Release vorbereitet: Version 0.98.0 (Phasen 129–133), CHANGELOG und Neuigkeiten, Screenshots unverändert; news.test.ts grün.

## Offene Punkte
- Erweiterung 4 (`--set`) klären; 5 (Strategien je Rasse) wird eine eigene Phase.
