# Phase 83: Fehlende Rassenboni

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-12, Version 0.78.0 (User, 2026-12-11: „implementiere die verbleibenden fehlenden Rassenboni“; Rest aus [Phase 32](phase-032-races.md))

## Ausgangslage
Seit Phase 32 standen Boni der Vorlage ohne passende Mechanik als „geplant“ in Rassenwahl, Hilfe und Spielanleitung (`raceGuide.plannedBonuses`): Kollektiv (Schiffsbrut), Lumen (Ausbaustufen, Flottenkommandant), Umbriten (Spionageaktionen vernichten, getarnte Angriffe). Alle übrigen Rassenmodifikatoren wirken bereits.

## Ziel & Scope
- Kollektiv und Umbriten bekommen ihre Boni als echte Regeln in `game-core` (Rassenmodifikatoren in `RACES`, Werte in `constants.ts`).
- **Nicht** im Scope: Lumen (Ausbaustufen von Einrichtungen und Flottenkommandant gibt es als Mechanik nicht; bleiben „geplant“).

## Entscheidungen (User, 2026-12-11)
- Umfang: Umbriten + Kollektiv mit den Vorschlagswerten, Lumen bleibt geplant.
- **Schiffsbrut (Kollektiv, `shipBrood` 0,03):** alle `SHIP_BROOD_INTERVAL_TICKS` = 120 Ticks (1 Std.) kostenlos Sprengdrohnen (`SHIP_BROOD_SHIP`), Anzahl = Quadranten × 3 % abgerundet, höchstens bis zur freien Schiffskapazität. Ereignis `SHIPS_COMPLETED` mit `brood: true`.
- **Spionageaktionen vernichten (Umbriten, `enemySpyActionsDestroyed` 0,5):** Ein gewonnener Angriff vernichtet 50 % der angesparten ganzen Spionageaktionen des Ziels (kaufmännisch gerundet, Bruchteile bleiben); im Kampfbericht `defenderSpyActionsDestroyed`.
- **Getarnte Angriffe (Umbriten, `cloakedAttacks` 0,8):** Verteidiger sehen anfliegende Flotten ohnehin nicht, daher heißt „getarnt“: 80 % Chance je Angriff, dass das Ziel den Angreifer nicht erfährt (`attackerId: null` im Bericht des Verteidigers, Bericht `cloaked`) und kein Racherecht bekommt; bei einem Sieg verliert der Angreifer keine Schiffe. Gewürfelt wird nur bei Rassen mit Bonus, der Zufall der übrigen bleibt unverändert.
- **Protokollversion 36 → 37:** `CombatReport.attackerId` kann im Bericht des Verteidigers `null` sein (alte Clients würden daran scheitern; 36 war mit 0.76.0 schon veröffentlicht).
- **Version:** 0.78.0 (Minor, Server und Protokoll betroffen). Zunächst in die offene Version 0.77.0 eingearbeitet; da 0.77.0 (Phase 82) vorher veröffentlicht wurde, am 2026-12-12 auf 0.78.0 umgestellt.

## Arbeitspakete
- [x] Umbriten: Spionageaktionen vernichten (`spyActions.ts`, `combat.ts`), Tests `umbriteSpyActions.test.ts`
- [x] Kollektiv: Schiffsbrut (`tick.ts` `getShipBrood`), Tests `shipBrood.test.ts`
- [x] Umbriten: getarnte Angriffe (`combat.ts` `settleBattle`/`resolveBattle`, `tick.ts`, `hostility.ts`), Tests `cloakedAttacks.test.ts`
- [x] Web: Bonustexte (Rassenwahl, Hilfe, Spielanleitung), Kampfbericht (vernichtete Spionageaktionen, Tarnung, unbekannter Angreifer), Ereignistexte; geplante Boni nur noch Lumen
- [x] `npm run docs`, Unit- und Browser-Tests (Rassenwahl, Startbildschirm mobil, neuer Test „Getarnter Angriff“ mobil)
- [x] Version 0.78.0, CHANGELOG, Neuigkeiten
- [ ] Optional: Auswirkung per `npm run simulate` messen (v. a. Tarnung ohne Verluste)

## Statuslog
- 2026-12-11: alle drei Boni umgesetzt. Typecheck ok, Unit-Tests 97 Dateien / 1.300+ Tests grün, Web-Build ok, Playwright (chromium + mobile 360/412) für Rassenwahl, Kampfberichte, Racherecht, getarnten Angriff grün; `iphone` nur auf GitHub.
- 2026-12-12: master gemergt (Phase 81 Größenkorridor, Phase 82 KI-Expansionsschub), daher Phase 83; in 0.77.0 eingearbeitet, Protokollversion 37.
- 2026-12-12: 0.77.0 (Phase 82) wurde vor dem Merge veröffentlicht; Phase 83 auf Version 0.78.0 umgestellt (eigener CHANGELOG- und Neuigkeiten-Eintrag), 0.77.0 wieder wie veröffentlicht.

## Offene Punkte
- Kampfrechner rechnet weiter ohne Tarnung (erwarteter Wert ohne Glück).
- Bei einem getarnten, verlorenen Angriff verraten die Verluste im Bericht des Verteidigers die Schiffstypen (und damit die Rasse) des Angreifers.
