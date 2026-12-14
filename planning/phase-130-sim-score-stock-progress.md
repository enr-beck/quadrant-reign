# Phase 130: simulate – Punkte aufgeschlüsselt und Vorräte im Zeitverlauf

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-14 (Version 0.98.0) (Erweiterungen 1+2 von 5 für `npm run simulate`; Backlog B „Schiffspunkte dominieren die Rangliste“ und „Credits spät in der Season ohne Verwendung“)

## Ausgangslage
- `simulate` zeigt Punkte nur als Summe (je Gruppe und je KI-Rasse am Ende). Ob Schiffe die Rangliste dominieren und ab wann, lässt sich nicht messen.
- Vorräte (Credits, Titanium, Nexium) erscheinen nur in der Raub-Auswertung (`--theft`) als ungeschützter Vorrat, nicht als Verlauf. Damit lässt sich nicht prüfen, wann Credits spät in der Season ungenutzt anwachsen.
- `RunResult` enthält nur den Endstand (`final: GameState`), keine Zwischenstände.
- game-core hat die Aufschlüsselung schon: `getEmpireScoreParts` (Quadranten, Einrichtungen, Schiffe inkl. Flotten, Forschung). `getResourceDeltaPerTick` liefert die Änderung des Vorrats je Tick (Produktion, Bohrschiffe, Raffinerien).

## Ziel & Scope
- Je Lauf eine Momentaufnahme je Zeitabschnitt (`--bucket`, Stand am Ende des Abschnitts) für jedes Imperium: Punkte-Teile, Vorrat und Einkommen je Rohstoff.
- Neuer Abschnitt `progress` in `SimulationSummary`: je Abschnitt und je Gruppe (KI/passiv/aktiv), je KI-Rasse und für die Top 10 der Rangliste (je Seed, über die Seeds gepoolt):
  - Punkte je Teil als Durchschnitt je Imperium (absolut, plus Summe)
  - Vorrat je Rohstoff absolut und in Ticks Einkommen, jeweils Median und 90. Perzentil
- Text: eigener Abschnitt „Verlauf Punkte & Vorräte“ je Abschnitt und Gruppe, Anteile in %. KI-Rassen und Top 10 nur am Ende; mit `--detail 1` auch je Abschnitt.
- `compare`: Werte, die nur in einem der beiden Läufe vorkommen (alte Archivläufe ohne `progress`), werden ohne `--all` je Abschnitt zu einer Zeile zusammengefasst statt einige tausend „–“-Zeilen.
- **Nicht** im Scope: Erweiterungen 3–5 (Zusammensetzung/Späteinsteiger, `--set`, Strategien je Rasse); Änderungen an der Punktegewichtung selbst.

## Entscheidungen (mit dem User, 2026-12-14)
- **Zeitpunkt:** Ende und je Bucket (dieselben Momentaufnahmen dienen beiden Erweiterungen).
- **Gliederung:** je Gruppe, je KI-Rasse und Top 10 der Rangliste – für Punkte und Vorräte.
- **Punkte:** JSON absolut (Durchschnitt je Imperium), Text in % mit Summe.
- **Vorräte:** JSON absolut und in Ticks Einkommen; Text in Ticks Einkommen. Einkommen = Änderung des Vorrats je Tick durch Produktion und Raffinerien (`getResourceDeltaPerTick`); Imperien ohne positives Einkommen eines Rohstoffs fließen dort nicht ein (sonst „–“).
- **Statistik Vorräte:** Median + 90. Perzentil (wie die Raub-Auswertung).
- **Ausgabe:** kompakt und immer an; `--detail 1` zeigt Rassen und Top 10 je Abschnitt. `detail` ändert nur den Text: nicht im Dateinamen, nicht in `meta.options` (wie `jobs`), damit `compare` keine Parameter-Warnung gegen alte Läufe gibt.
- **Archiv:** Nur neue Schlüssel; alte Läufe bleiben lesbar. Die Einträge in `progress` tragen `from` wie `timeline`, die Pfade lauten also z. B. `progress.1400.groups.KI.score.ships`.
- **Version:** in die offene Version 0.98.0 eingearbeitet (Phase 129, Tag v0.98.0 fehlt noch).

## Arbeitspakete
- [x] `simulateCli.ts`: Momentaufnahmen je Abschnitt (`RunResult.samples`, `sampleEmpires`), Option `--detail`
- [x] `simulateReport.ts`: `progress` in `SimulationSummary` (`summarizeProgress`, `progressStats`), Textabschnitt `formatProgress`
- [x] `simulateArchive.ts`: `detail` nicht in `meta.options`/Dateiname; `compare` fasst einseitige Werte je Abschnitt zusammen
- [x] Tests in `simulate.test.ts` und `simulateArchive.test.ts`
- [x] Lauf mit Referenzparametern und erste Auswertung für die beiden Backlog-Punkte (in `backlog.md` nachgetragen); Skill `balance-change` ergänzt
- [x] CHANGELOG-Eintrag in 0.98.0 (mit Phase 129)

## Statuslog
- 2026-12-14: Phase angelegt; Fragen zu Erweiterung 1 und 2 mit dem User geklärt.
- 2026-12-14: Umgesetzt. Typecheck grün, Unit-Tests 1671/1671 (128 Dateien). Lauf mit Referenzparametern (`--ticks 1500 --seeds 3 --special 1 --save`, 31 s, `simulations/wip/`) gegen v0.97.1 verglichen: außer „progress (nur in b): 3572 Werte“ keine Abweichung ab 5 %, die bisherigen Zahlen sind also unverändert. Befunde: Schiffsanteil der KI 20 % → 40 % ab Tick ≈ 900 (Top 10 48 %, Kollektiv 64 %); Credits werden nicht gehortet (Median 11–30 Ticks Einkommen), Nexium bei aktiven Spielern schon (Median 849 Ticks am Ende).
- Implementierungsnotiz: Momentaufnahme nach `advanceTick` am Ende jedes Abschnitts und am Laufende; `from` wie bei `timeline`, damit `compare` die Einträge nach Starttick benennt. Einkommen = `getResourceDeltaPerTick` (netto nach Raffinerie; Titanium kann dadurch ≤ 0 sein und fließt dann nicht in „Ticks Einkommen“ ein).
- 2026-12-14: Release vorbereitet: Version 0.98.0 (Phasen 129–133), CHANGELOG und Neuigkeiten, Screenshots unverändert; news.test.ts grün.

## Offene Punkte
- Erweiterungen 3 (Zusammensetzung/Späteinsteiger) und 4 (`--set`) noch klären; 5 (Strategien je Rasse) wird eine eigene Phase.
