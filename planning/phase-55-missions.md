# Phase 55: Aufträge – neue Ziele und kostendeckende Belohnungen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.55.0) (Wunsch des Betreibers, 2026-12-09; Backlog N „Tutorial-Auftrag Verteidigung“ (lokal #7), „Verständlichkeit für neue Spieler“)

## Ausgangslage
Die Auftragskette (13 Aufträge, die ersten 8 = Tutorial) gibt bei 7 von 11 Aufträgen mit Kosten weniger zurück, als
sie kosten (gerechnet mit den Kostenfunktionen aus game-core, je Rasse, Titanium zu `MARKET_BASE_PRICE`). Am
schlimmsten bei Forschung und großen Quadrantenzielen: Erste Forschung 20.000 für bis zu 60.000, Ebene 3 140.000 für bis
zu 487.500. Außerdem fehlen Aufträge für Verteidigung, Warteschlangen, Markt und den neuen Expansionszweig.

## Ziel & Scope
- **Regel:** Ein Auftrag, für den man etwas bauen, kaufen oder erforschen muss, gibt mindestens 110 % der Kosten der
  teuersten Rasse zurück (Weg A). Die Credits werden aufgerundet: unter 20.000 auf volle 5.000, unter 100.000 auf volle
  10.000, sonst auf volle 50.000.
- Ein Unit-Test prüft die Regel. Er spielt die Kette mit einem Kostenmodell (billigster Weg je Ziel, je Rasse) durch.
- **Neue Aufträge** (mit neuer Reihenfolge):
  1. Weltraumhäfen · 2. Minen · **3. In eine Warteschlange einreihen** · 4. 10 Quadranten · **5. Erster Handel am Markt**
     (Angebot oder System-Händler) · 6. Kampfschiffe · 7. Erste Forschung · 8. Spionageschiffe · 9. Spionagemission ·
     **10. Verteidigungskraft 500** · 11. Erster Angriff – Tutorial = 11 Aufträge
  2. 12. 100 Quadranten · 13. Ebene 2 · 14. Späher-Stationen · **15. Siedlungslogistik erforschen** · 16. 200 Quadranten · 17. Ebene 3
- **Nicht** im Scope: die übrigen Ideen (Nanitenfabriken, Spionageabwehr, Angriff abwehren, Stufe 10, 500 Quadranten) –
  unnummeriert im Backlog.

## Entscheidungen
- **Neue Zieltypen:** `queued` (Zähler `stats.queued`, je `QUEUE_ADD`), `trades` (Zähler `stats.trades`, je
  `PLACE_ORDER` und `SYSTEM_TRADE`), `defensePower` (`getDefensePower`, abgerundet), `research` (Forschung auf Stufe).
- **Verteidigungskraft 500:** Start ≈ 50–70; 500 entspricht etwa der Angriffskraft einer KI gleicher Größe
  (`fleetPowerPerQuadrant` 10 × 50 Quadranten). Steht vor dem ersten Angriff und damit vor dem Ende des Anfängerschutzes.
- **Kostenmodell (nur Test):** Spielt die Kette in Reihenfolge durch und nimmt je Ziel den billigsten Weg: Einrichtungen
  zum Stückpreis, Quadranten per Annexion, billigster Schiffstyp der Rasse, Forschung inkl. fehlender Voraussetzungen.
  Für „Ebene 2“ wählt es nicht die Forschung, die ein späterer Auftrag ausdrücklich verlangt (sonst wäre
  Siedlungslogistik schon erledigt und ihr Auftrag scheinbar kostenlos). Warteschlange, Markt, Spionage und Angriff kosten nichts.
- **Bestehende Spielstände:** Migration rechnet `missionIndex` über die Auftrags-IDs um – jeder bleibt beim selben
  Auftrag. Eingeschobene Aufträge davor gelten als übersprungen (keine nachträgliche Belohnung). Neue Zähler starten bei 0.
- **Version:** Minor 0.55.0. Spielstand-Format 19, Protokollversion 26 (neue `MissionId`, neue Zähler in der Spielersicht).

## Arbeitspakete
- [x] game-core: Zieltypen, Zähler, Aufträge und Belohnungen, `TUTORIAL_MISSION_COUNT` 11, Migration 18 → 19, Protokoll 26
- [x] Unit-Tests: neue Ziele, Zähler, Migration (Index-Umrechnung), Regeltest Belohnung ≥ 110 % der Kosten
- [x] Web: Titel und Tipps der neuen Aufträge (de/en), „Hingehen“-Ziele, Fortschritt
- [x] Browser-Tests: neue Tutorial-Aufträge
- [x] Simulation vorher/nachher (aktive Spieler)
- [x] Version 0.55.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-09: Phase angelegt.
- 2026-12-09: Umgesetzt. Zieltypen `queued`, `trades`, `defensePower`, `research`; Zähler in `EmpireStats`; 17 Aufträge,
  Tutorial 11; `MISSION_REWARD_COST_FACTOR` 1,1; Migration 18 → 19 (Index über Auftrags-IDs), Protokoll 26. Kostenmodell
  `test/missionCosts.ts`, Regeltest `missionRewards.test.ts` (alle 10 Rassen) und Tests für Ziele, Zähler, Migration.
  Belohnungen aus dem Modell (teuerste Rasse × 1,1, aufgerundet): Häfen 15.000, 10 Quadranten 30.000, erste Forschung
  70.000, Verteidigung 150.000 (Kosten bis 123.300), 100 Quadranten 100.000 + 4.000 Ti, Ebene 2 300.000 + 5.000 Ti
  (Kosten bis 285.000 inkl. Vorstufen), Späher 40.000 + 5.000 Ti, Siedlungslogistik 250.000 (bis 225.000), 200 Quadranten
  450.000 + 8.000 Ti, Ebene 3 500.000 + 10.000 Ti. Typecheck grün, Unit-Tests 597 + 173 + 246 grün; Browser: Auftrags-Tests
  (Desktop) und „alle Ansichten“ (mobile, iphone) grün. Simulation (20 KI, 1500 Ticks, 3 Seeds) gegenüber 0.54.0: aktive
  Spieler 4932 statt 5114 Quadranten, KI 3241 statt 3426, Angriffe auf Spieler 7 wie vorher – kein messbarer Vorsprung,
  die Unterschiede liegen in der Streuung (der Spielverlauf verschiebt sich insgesamt).

## Offene Punkte
- Keine.
