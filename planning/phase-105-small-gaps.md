# Phase 105: Kleine Lücken in Kampfrechner, Racherecht und Season-Auswertung

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12, Version 0.89.0 (Backlog: offene Punkte aus Phase 63, 15 und 85; Wunsch von Enrico)

## Ausgangslage
- Ein eingefügter Basisbericht enthält bei Schiffen bzw. Forschung „nicht aufgeklärt“. `parseReportText` erkannte das nicht, der Kampfrechner rechnete still mit 0 Schiffen.
- Das Racherecht verfällt still; Spieler merken nicht, dass es gleich abläuft.
- Die Rassen-Auswertung einer Season (`season races`, Admin „Seasons“) zeigt Ø Punkte für Quadranten, Gebäude und Schiffe, aber keine Forschungspunkte.

## Ziel & Scope
- Kampfrechner: „nicht aufgeklärt“ im eingefügten Text erkennen; Schiffe bzw. Forschung als **unbekannt** markieren (Hinweis an der Eingabe und bei der Verteidigung „mindestens“), auch beim Laden eines Basisberichts aus der Liste. Eigene Eingabe hebt die Markierung auf.
- Racherecht: Hinweis über dem offenen Reiter, sobald ein Racherecht in höchstens `REVENGE_WARNING_TICKS` Ticks abläuft, mit Knopf zum Angriff; ausblendbar je Racherecht.
- Season-Auswertung: Spalte „Ø Forschung“ (`avgResearchPoints`) in CLI und Admin-Ansicht.
- **Nicht** im Scope: Racherecht für Allianzmitglieder, Ereignis im Spielstand beim Ablauf (würde Spielstand/Protokoll ändern).

## Entscheidungen
- **Racherecht-Hinweis nur im Client** aus der Spielersicht (`getExpiringRevenge` in `protection.ts`), kein neues Ereignis im Spielstand. Schwelle `REVENGE_WARNING_TICKS` in `constants/rules.ts`.
- **Unbekannte Werte** bleiben rechnerisch 0 (der Rechner braucht Zahlen), werden aber sichtbar als unbekannt markiert; die Verteidigungskraft gilt dann als Untergrenze.
- **Version:** in die offene Version 0.89.0 eingearbeitet (v0.89.0 noch nicht getaggt). Protokoll bleibt 45 (neues Feld `avgResearchPoints` in `SeasonRaceSummary`, erscheint mit derselben Version).

## Arbeitspakete
- [x] game-core: `REVENGE_WARNING_TICKS`, `getExpiringRevenge` + Unit-Tests
- [x] Web: `parseReportText` erkennt „nicht aufgeklärt“ (`unrevealed`), `CalcState.unknown`, Hinweise in `EnemyFields`/`DefenseSummary`
- [x] Web: `RevengeNotice` + `useRevengeNotice`, Texte in `i18n/de|en`
- [x] Server: `summarizeRaces` mit `avgResearchPoints`, CLI-Spalte, Admin-Tabelle
- [x] Unit-Tests (reportText, revenge, seasons), Browser-Tests Desktop und Smartphone
- [x] CHANGELOG und Neuigkeiten in 0.89.0

## Statuslog
- 2026-12-12: Phase angelegt.
- 2026-12-12: Umgesetzt. Typecheck grün; Unit-Tests 114 Dateien / 1458 Tests grün (u. a. `revenge.test.ts`, `reportText.test.ts`, `revengeNotice.test.ts`, `seasons.test.ts`, `render.test.tsx`); Web-Build grün; Playwright chromium (`game/combat.spec.ts` „Phase 105“ 2/2) und mobile (`mobile/galaxy.spec.ts` Racherecht-Hinweis, `mobile/reports.spec.ts` Basisbericht + Kampfrechner, je 412/360 px) grün. Screenshots `105-*.png` geprüft. `iphone` läuft nur auf GitHub.

## Implementierungsnotizen
- `parseReportText` erkennt „nicht aufgeklärt“ am Text vor dem Gedankenstrich (`reports.notRevealed`) nur in Zeilen, die mit „Schiffe“/„Forschung“ bzw. der Galaxie-Beschriftung beginnen; die Zeile „Verteidigungskraft (geschätzt) mindestens … (… nicht aufgeklärt)“ zählt nicht.
- `CalcState.unknown` wird bei Bericht aus der Liste, eingefügtem Code und Text gesetzt; `setEnemy` mit Schiffen bzw. Forschung hebt die jeweilige Markierung auf, „Gegner leeren“ alle.
- Racherecht-Hinweis: `useRevengeNotice` (Ausblenden je `<Ziel>@<Ablauf-Tick>` im localStorage `quadrant-reign.revenge-dismissed`, je Partie), erscheint nicht zusammen mit der Rückkehr-Zusammenfassung (die nennt Racherechte schon).

## Offene Punkte
- keine
