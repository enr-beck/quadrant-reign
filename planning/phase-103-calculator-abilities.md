# Phase 103: Kampfrechner mit Fähigkeiten der Spezialschiffe

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12, Version 0.89.0 (Backlog, offener Punkt aus Phase 93; Wunsch von Enrico)

## Ausgangslage
Der Kampfrechner zeigte nach dem erwarteten Kampf nur Verluste, Eroberung und die Bergung der Forschung (Titanium). Die Fähigkeiten der Spezialschiffe nach dem Kampf (Phase 93) fehlten: Bergungsträger, Assimilator, Hortplünderer, Glutbomber. Der Bergungsträger (Angriff 0) war in der eigenen Flotte gar nicht wählbar.

## Ziel & Scope
- Ergebnis „Bei mittlerem Zufall“ um zurückgeholte Schiffe, Assimilation, Beute und niedergebrannte Einrichtungen ergänzen, jeweils für die Siegerseite.
- Gleiche Formeln wie der echte Kampf: gemeinsame Funktion `getBattleAftermath` in `combat.ts`, die `resolveBattle` und `simulateCombat` nutzen.
- Bergungsträger in der eigenen Flotte des Rechners.
- **Nicht** im Scope: Eingabefelder für die Vorräte des Gegners (kommen nur aus Bericht/Code/Text), „nicht aufgeklärt“ im eingefügten Basisbericht (eigener Backlog-Punkt).

## Entscheidungen
- **Vorräte:** Aufklärungsberichte enthalten bereits die ungeschützten Vorräte (ohne Bunker), daher werden sie direkt als Beutegrundlage genommen. Ohne Bericht „unbekannt“; Nexium aus Basisberichten zählt als 0.
- **Kapazität für Assimilation:** Angreifer genau aus dem eigenen Imperium (`getShipCapacity − getUsedCapacity`), Verteidiger aus dem Profil geschätzt (Flotten und Bauschleife unbekannt).
- **Glutbomber:** Liste der Einrichtungen aus den Angaben zum Gegner (größter Bestand zuerst); ohne bekannte Einrichtungen nur die Zahl. Ist das Ziel unter `EMBER_BOMBER_MIN_SCORE_RATIO` der eigenen Punkte, steht „keine“ mit Grund da.
- **Flottenauswahl:** `getCalculatorShipTypes` = Kampfschiffe mit Angriff plus Spezialschiffe mit Wirkung nach dem Kampf; Mindestflotte und „+n für sicheren Sieg“ bleiben bei Schiffen mit Angriff.
- **Version:** zunächst Patch 0.88.2 (reiner Client, v0.88.1 getaggt); da 0.88.2 beim Mergen von Phase 104 noch ungetaggt war, in 0.89.0 aufgegangen. Protokoll und Spielstand durch diese Phase unverändert. `resolveBattle` rechnet unverändert (nur ausgelagert).

## Arbeitspakete
- [x] game-core: `getBattleAftermath`, `CombatSimulation.aftermath` (`CombatAftermath` mit `buildingsBurned`, `scorchBlocked`, `plunderUnknown`), `getCalculatorShipTypes`, Optionen `attackerFreeCapacity`/`defenderResources`; `getShipCapacity` nimmt ein Profil
- [x] Unit-Tests in `calculator.test.ts` (Flottenauswahl, Bergung als Angreifer und Verteidiger, Beute mit/ohne Vorräte und Laderaum, Assimilation mit/ohne Kapazität, Glutbomber inkl. zu kleines Ziel, Niederlage)
- [x] Web: `ResultPanel.tsx` (Zeilen `calc-recovered`, `calc-assimilated`, `calc-plundered`, `calc-scorched`), `CalcState.enemyResources`, Texte in `i18n/de|en/reports.ts`
- [x] Browser-Test `game/combat.spec.ts` („Kampfrechner zeigt die Beute des Hortplünderers …“), Screenshot `103-kampfrechner-beute.png` geprüft; mobil `mobile/reports.spec.ts` (Kampfrechner) grün
- [x] Version 0.88.2, CHANGELOG, Neuigkeiten (später in 0.89.0 zusammengelegt)

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Typecheck grün; Unit-Tests game-core 879/879, web 319/319; Build grün; Playwright chromium (combat.spec „Kampfrechner“ 2/2) und mobile (reports.spec „Kampfrechner“ 2/2) grün. `iphone` läuft nur auf GitHub.

## Offene Punkte
- keine
