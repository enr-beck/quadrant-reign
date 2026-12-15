# Phase 135: Spionagerechner und heimkehrende Flotten im Kampfrechner

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-15 (Version 0.98.0) (Backlog A „Spionage-Rechner“, offener Punkt aus Phase 42; Backlog „Kampfrechner: Flotten des Ziels aus dem Bericht“, User 2026-12-15)

## Ausgangslage
- Der Kampfrechner (Phase 42) übernimmt aus einem Aufklärungsbericht nur die Schiffe, die beim Bericht daheim waren. Seit Phase 128 enthält ein vollständiger Bericht auch die Flotten des Ziels mit Ankunfts-Tick. Eine Flotte, die beim Bericht unterwegs war und vor dem eigenen Angriff heimkehrt, verteidigt mit; der Rechner zeigt dann zu wenig Abwehr (typische Falle).
- Für Spionage gibt es keine Vorhersage: Erfolgschance, Stufe des Berichts, Verluste und Beute muss man aus der Hilfe zusammenrechnen.

## Ziel & Scope
- **Heimkehrende Flotten:** Ankunft des eigenen Angriffs (jetzt + Flugzeit der gewählten Flotte). Flotten des Ziels aus dem Bericht, die bis dahin daheim sind, zählen zur Verteidigung: Heimweg mit Ankunft ≤ eigener Ankunft; Hinflug mit Ankunft beim Ziel + Rückflug ≤ eigener Ankunft (höchstens, Verluste unterwegs unbekannt). Schalter „Heimkehrende Flotten einrechnen“ (an), eigene Zeile in der Abwehr-Aufschlüsselung. Ohne vollständigen Bericht: Hinweis „Flotten unbekannt“.
- **Spionagerechner:** im Reiter Kampfrechner als zweiter Modus „Spionage“. Gegner aus demselben Bericht bzw. von Hand (Rasse, Quadranten, Spionageschiffe, Abwehrnetz, Einsatzreserve, Geheimdienstzentralen, Abfangnetze), eigene Spione je Typ (Vorgabe: alle daheim) und Mission. Ergebnis: Spionageangriff/-abwehr, Erfolgschance (inkl. Abfangnetz), Stufe des Berichts bei Erfolg, Verluste bei Erfolg/Misserfolg und erwartet, Beute beim Diebstahl (aus den Vorräten im Bericht), Zerstörung bei Sabotage, und je eigenem Spionagetyp die nötige Zahl für erweiterte/vollständige Aufklärung und für die höchste Erfolgschance.
- **Nicht** im Scope: Spurenanalyse des Ziels (nur Hinweis, keine Zahl nötig), Flotten, die nach dem Bericht gestartet sind (unbekannt), Übernahme des Spionageergebnisses in das Spionageformular (später).

## Entscheidungen
- **Formeln nur in game-core:** neue Datei `spyCalculator.ts` (`simulateSpyMission`, `getSpiesNeeded`), `calculator.ts` bekommt `getReturningShips` und `getAttackArrivalTick`. Bestehende Formeln aus `espionage.ts`/`modifiers.ts` werden auf `Pick<…>`-Typen verallgemeinert statt dupliziert.
- **Gleichstand am Ankunfts-Tick:** Kommt eine Flotte des Ziels im selben Tick heim, in dem der Angriff ankommt, hängt es von der Reihenfolge der Imperien ab; der Rechner zählt sie vorsichtig mit.
- **Rückflug eines Hinflugs:** Flugzeit des Ziels mit seiner Forschung aus dem Bericht (`getFleetTravelTicks`), Spione `SPY_TRAVEL_TICKS`.
- **Version:** in die offene Version 0.98.0 eingearbeitet (noch nicht getaggt); nur Formeln und Client, Protokoll bleibt.

## Arbeitspakete
- [x] game-core: `getReturningShips`, `getAttackArrivalTick`, `spyCalculator.ts`; Typen der Spionageformeln verallgemeinern
- [x] Unit-Tests: heimkehrende Flotten (Heimweg, Hinflug mit Rückflug, Spione, Gleichstand, ohne Flotten), Spionagerechner gegen `resolveSpyMission` (Chance, Stufe, Verluste, Beute, Sabotage, nötige Spione)
- [x] Web: Kampfrechner mit Schalter und Zeile; Modus „Spionage“ mit Gegner-, Spione- und Ergebnisbereich; Texte in `i18n/de|en`
- [x] Browser-Test Desktop und Smartphone, Screenshots prüfen
- [x] Offene Version 0.98.0: CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-15: Phase angelegt.
- 2026-12-15: Umgesetzt. game-core: `spyCalculator.ts` (`simulateSpyMission`, `getSpiesNeeded`; ohne Abwehr reicht 1 Spion, 0 nur für Schiffe ohne Spionageangriff), in `calculator.ts` `getAttackArrivalTick`, `getIntelFleetHomeTick`, `getReturningShips`, `withExtraShips`; Spionageformeln auf `Pick<…>` verallgemeinert, `getTheftFromExposed`. Web: Umschalter Kampf/Spionage, `EnemyFields` mit Variante `spy`, `SpyPanels.tsx`, Heimkehr-Block in `DefenseSummary`. Unit-Tests 7 neu (`spyCalculator.test.ts`); E2E `game/combat.spec.ts` (2 neu + bestehende Kampfrechner-Tests) chromium grün, `mobile/reports.spec.ts` „Kampfrechner passen“ mit Spionagemodus mobile + iphone grün; Screenshots 60b/60c und mobile 42b geprüft.
- 2026-12-15: Nachtrag (Wunsch des Users): „Ins Spionageformular übernehmen“ im Spionagerechner (`setSpyDraft`/`peekSpyDraft` in `attackDraft.ts`, Spionageformular übernimmt Spione und Mission einmal; höchstens die Spione daheim). E2E „Spionagerechner“ um die Übergabe erweitert.

## Offene Punkte
- Zurückgerufene Flotten des Ziels kehren früher heim, als der Bericht zeigt; nicht vorhersehbar.
