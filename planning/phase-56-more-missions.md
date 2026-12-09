# Phase 56: Weitere Aufträge, parallele Aufträge und Statistik

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-09 (Version 0.56.0) (Wunsch des Betreibers, 2026-12-09; Backlog S „Weitere Aufträge“ aus Phase 55)

## Ausgangslage
Phase 55 hat vier neue Aufträge und die Belohnungsregel eingeführt (mindestens 110 % der Kosten). Aus dem Vorschlag
blieben fünf Ideen übrig: Nanitenfabriken, Spionageabwehr, Angriff abwehren, Forschung auf Stufe 10, 500 Quadranten.
Die Aufträge waren eine feste Kette (`missionIndex`), immer nur einer aktiv. Angriffe und Spionage wurden nur gezählt,
nicht nach Ergebnis.

## Ziel & Scope
- Neue Aufträge (22 insgesamt, Tutorial unverändert 11): 3 Nanitenfabriken, Spionageabwehr 250, Angriff abwehren,
  eine Forschung auf Stufe 10, 500 Quadranten.
- **Voraussetzungen statt Kette** (Nachtrag des Betreibers): Jeder Auftrag erscheint erst, wenn seine Voraussetzungen
  erfüllt sind; mehrere können gleichzeitig aktiv sein.
- **Statistik** (Nachtrag des Betreibers): erfolgreiche/fehlgeschlagene Angriffe und Spionage, vom Spieler und gegen ihn,
  als Tabelle in den Berichten.
- Belohnungen nach `MISSION_REWARD_COST_FACTOR` aus dem Kostenmodell, aufgerundet wie in Phase 55.
- **Nicht** im Scope: Achievements (eigene Idee im Backlog).

## Entscheidungen
- **Voraussetzungen:** `requires: { missions?, conditions? }` – erledigte Aufträge und Bedingungen im Spiel, ausgedrückt
  mit den vorhandenen Zieltypen (z. B. Wirtschaftsentwicklung ≥ 2 für Siedlungslogistik, eine Forschung auf Stufe 5 für
  „Stufe 10“). Antwort des Betreibers: beides.
- **Tutorial bleibt linear:** jeder Tutorial-Auftrag setzt den vorigen voraus, alle späteren das Ende des Tutorials.
  Danach sind 5 Aufträge gleichzeitig offen (100 Quadranten, Nanitenfabriken, Ebene 2, Späher-Stationen, Angriff abwehren).
- **Einmal freigeschaltet, bleibt aktiv,** auch wenn eine Bedingung später wegfällt (gespeichert in `missionsActive`).
- **Reihenfolge in MISSIONS** ist eine mögliche Spielreihenfolge; Voraussetzungen stehen immer davor (Unit-Test). Das
  Kostenmodell spielt die Aufträge in dieser Reihenfolge durch.
- **Ablauf im Tick:** Freischalten und Gutschreiben wiederholt, bis sich nichts ändert; `MISSION_UNLOCKED` nur für Aufträge,
  die am Tickende noch offen sind (sofort Erfülltes meldet nur `MISSION_COMPLETED`).
- **Neue Zieltypen:** `spyDefensePower` (abgerundet), `researchMaxLevel`, `defensesWon`.
- **Spionageabwehr 250:** Grundwert 0,5 je Quadrant; erst nach 100 Quadranten.
- **Angriff abwehren:** kein Kauf nötig → feste Belohnung 50.000.
- **Statistik:** Zähler im Kampf (`countBattle`) und bei der Ankunft von Spionen. Spionage gegen ein Imperium zählt nur,
  wenn es sie bemerkt (alles außer unbemerkter erfolgreicher Aufklärung, oder bei Spurenanalyse).
- **Spielstände:** Migration 19 → 20: `missionIndex` → `missionsDone` (alles davor in der Kette von Phase 55) und
  `missionsActive` (was die neuen Voraussetzungen freischalten). Erfülltes schreibt der nächste Tick gut. Neue Zähler 0.
- **Version:** Minor 0.56.0, Spielstand-Format 20, Protokollversion 27.

## Arbeitspakete
- [x] game-core: Zieltypen, Voraussetzungen, `missionsDone`/`missionsActive`, `MISSION_UNLOCKED`, Zähler in Kampf und Spionage, Migration 19 → 20, Protokoll 27
- [x] Unit-Tests: Ziele, Voraussetzungen (Reihenfolge, Tutorial-Kette, Bedingungen), parallele Aufträge, bleibt aktiv, Zähler, Migration, Regeltest
- [x] Web: Auftragsliste in der Kommandozentrale, Statistik in den Berichten, Ereignis „Neuer Auftrag“, Admin-Ansicht, Hilfe, Texte de/en
- [x] Browser-Test Desktop und Smartphone (`mobile.spec.ts`), Screenshots geprüft
- [x] Version 0.56.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-09: Phase angelegt.
- 2026-12-09: Neue Aufträge und Statistik umgesetzt; danach auf Wunsch Umbau auf Voraussetzungen und parallele Aufträge.
- 2026-12-09: Typecheck grün, Unit-Tests 610 (game-core) + 173 (server) + 246 (web) grün, Web-Build ok. Playwright:
  Aufträge, Routen, Kampfbericht mit Statistik (chromium), „Mehrere Aufträge und Statistik“ (mobile, iphone) grün.

## Offene Punkte
- Keine.
