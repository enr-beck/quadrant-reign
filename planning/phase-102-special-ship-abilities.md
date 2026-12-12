# Phase 102: Fähigkeiten der Spezialschiffe im Spiel anzeigen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12, Version 0.88.1 (Wunsch von Enrico im Projekt-Chat)

## Ausgangslage
Die Fähigkeit des Spezialschiffs stand nur in der Werft, und nur für die eigene Rasse. Die Spielanleitung zeigte bei den Rassen nur „Spezialschiff“, obwohl der Hilfetext verspricht, dass die Fähigkeit „in der Werft und bei den Rassen“ steht. Die Spezialschiffe anderer Rassen waren nirgends zu sehen, auch nicht bei der Rassenwahl; die Forschung Sonderprojekte nannte die Fähigkeit nicht.

## Ziel & Scope
- Spielanleitung (Rassen & ihre Schiffe): je Rasse eine Zeile „Spezialschiff <Name>: <Fähigkeit>“, durchsuchbar.
- Rassenwahl (lokal und online, `RacePicker` in `NewGame.tsx`): dieselbe Zeile in der Liste der Boni.
- Forschung: Wirkung von Sonderprojekte nennt das Spezialschiff der eigenen Rasse mit Fähigkeit.
- **Nicht** im Scope: Kampfrechner (zeigt nur die Bergung, nicht Plünderung, Assimilation, Glutbomber), bleibt im Backlog.

## Entscheidungen
- **Texte:** vorhandene Fähigkeitstexte `raceGuide.abilities` über `abilityText`; neu nur `raceGuide.specialShipLine` und `raceGuide.unlocksSpecialShip` (DE/EN). Gemeinsamer Helfer `raceSpecialShip(i18n, race)` in `game/text.ts`.
- **Version:** Patch 0.88.1 (reiner Client, v0.88.0 getaggt); Protokoll und Spielstand unverändert.

## Arbeitspakete
- [x] Web: `raceSpecialShip` in `game/text.ts`, Help.tsx (`.race-special`), NewGame.tsx (`li.special-ship`), Research.tsx (`effectText` mit Rasse)
- [x] Texte in `i18n/de/game.ts`/`en/game.ts`
- [x] Unit-Test `apps/web/test/specialShipText.test.ts` (jede Rasse, beide Sprachen)
- [x] Browser-Tests: `game/start.spec.ts` (Rassenwahl), `game/app.spec.ts` (Hilfe-Suche), `game/research.spec.ts` (Sonderprojekte), `mobile/start-nav.spec.ts` (Startbildschirm); Screenshots 38-rassenwahl und 17-hilfe-rassen geprüft
- [x] Version 0.88.1, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Typecheck grün; Unit-Tests web grün; Build grün; Playwright chromium (start, app, research, shipyard: 27/27) und mobile (start-nav: 25/25) grün. `iphone` (WebKit) läuft nur auf GitHub (Cloud-Sitzung ohne WebKit).
- 2026-12-12: CI und E2E auf `master` für e38280b grün (chromium, mobile, iphone); Tag v0.88.1 gesetzt, Pages und Release erfolgreich (Patch, kein Server-Deployment). Keine nach dem Deployment fälligen Punkte.

## Offene Punkte
- Kampfrechner: übrige Fähigkeiten (Plünderung, Assimilation, Glutbomber) – Backlog.
