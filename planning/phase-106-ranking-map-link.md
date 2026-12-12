# Phase 106: Ranglisten-Karte anklickbar

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12 (Backlog C, offener Punkt aus Phase 13)

## Ausgangslage
Die Cushion-Treemap in der Rangliste (`EmpireTreemap.tsx`) zeigt Fläche = Punkte und Farbe = Rasse, ist aber nur zum Ansehen da. Wer ein Imperium angreifen oder ausspionieren will, muss es in der Galaxie erst suchen.

## Ziel & Scope
- Klick auf eine fremde Kachel öffnet die Galaxie mit dem Imperium hervorgehoben; Spionage und Angriff wie gewohnt über die Knöpfe der Zeile.
- Desktop, Smartphone und Tastatur.
- **Nicht** im Scope: direkter Sprung in das Spionage-/Angriffsformular (die Galaxie zeigt zuerst, ob das Ziel erreichbar ist und warum nicht).

## Entscheidungen
- **Ziel des Klicks:** neues Unterziel `#galaxy/empire-<id>` (`empireSub`/`parseEmpireSub` in `game/attackDraft.ts`, wie `spy-`/`attack-`). Die Galaxie hebt die Zeile hervor (`tr.highlight`), scrollt sie mittig ins Bild und fokussiert sie; das gilt auch für nicht erreichbare Ziele (Tabelle mit Grund).
- **Eigene Kachel** bleibt ohne Link (die Galaxie listet das eigene Imperium nicht).
- **Touch:** Erster Tipp zeigt wie bisher den Tooltip (mit Hinweis „Nochmals tippen …“), erst ein zweiter Tipp auf dieselbe Kachel öffnet die Galaxie. Sonst ginge auf dem Smartphone der Tooltip kleiner Kacheln verloren. Maus öffnet sofort (Tooltip-Hinweis „Klicken …“), Tastatur (Enter, `detail === 0`) ebenso.
- **Barrierefreiheit:** Kacheln sind SVG-Links mit `aria-label` („3. Platz: Name – in der Galaxie öffnen“); das SVG hat dafür `role="group"` statt `img` (Kinder eines `img` wären für Screenreader unsichtbar).
- **Tooltip:** feste Breite 220 px mit Umbruch und in der unteren Kartenhälfte nach oben wachsend, weil die dritte Zeile ihn sonst über den Rand bzw. unten abgeschnitten hätte.
- **Version:** in offene Version 0.89.0 eingearbeitet (ungetaggt), Protokoll bleibt 45; reiner Client.

## Arbeitspakete
- [x] Web: `EmpireTreemap.tsx` (Links, Touch-Logik, Hinweis im Tooltip), `Galaxy.tsx` (Hervorheben, Scrollen), Texte `ranking.treemap.open/clickHint/tapAgain` in `i18n/de|en/views.ts`, Styles
- [x] Browser-Test Desktop (`e2e/game/stats.spec.ts`: Klick, Tastatur) und Smartphone (`e2e/mobile/galaxy.spec.ts`: zweimal tippen, Layout, weiter zur Spionage), Screenshots geprüft
- [x] CHANGELOG und Neuigkeiten in 0.89.0

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt. Typecheck ok, Unit-Tests ok, Web-Build ok; Playwright `stats.spec.ts -g Rangliste` (chromium, 3/3) und `mobile/galaxy.spec.ts` + `start-nav.spec.ts` (mobile, alle grün). `iphone` (WebKit) läuft nur auf GitHub.

## Offene Punkte
- keine
