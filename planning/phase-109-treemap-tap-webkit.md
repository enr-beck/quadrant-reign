# Phase 109: Ranglisten-Karte auf dem iPhone (WebKit) antippbar

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12, offene Version 0.89.0 (Wartung, rote E2E-Läufe auf master)

## Ausgangslage
Seit dem Merge von Phase 106 (PR #28) waren die E2E-Läufe auf master rot (Läufe 49019706219, 49020541297, 49022297818). Es scheiterte in jedem Lauf nur ein Test, nur im Projekt `iphone` (WebKit), bei 390 und 375 px und auch in der Wiederholung: `e2e/mobile/galaxy.spec.ts` „Ranglisten-Karte: zweimal tippen öffnet das Imperium in der Galaxie“. Nach dem ersten Tipp war kein Tooltip da. Kein Wackel-Test und nicht die CSP aus Phase 107; die PRs der Phase 106 liefen ohne `iphone`, deshalb fiel es erst auf master auf.

## Ursache
`EmpireTreemap.tsx` erkannte Touch nur über `pointerdown` mit `pointerType` und blendete den Tooltip bei jedem `pointerleave` des SVG aus. WebKit feuert nach einem Tipp `pointerleave` (der „Zeiger“ verschwindet) bzw. liefert die Pointer-Events anders als Chromium, sodass der Tooltip sofort wieder verschwand bzw. gar nicht erschien.

## Entscheidungen
- `pointerleave` blendet nur noch bei der Maus aus; `pointerenter` wählt nur bei der Maus aus (sonst wäre die Kachel beim ersten Tipp schon „ausgewählt“).
- Ein Antippen wird als Geste von `pointerdown`/`touchstart` bis `click` geführt (`gesture`-Ref, merkt sich, ob die Kachel vorher schon ausgewählt war). Kommt ein `click` ohne vorherige Geste, gilt er als Antippen. Die Auswahl steht zusätzlich in einem Ref, damit sie nicht vom React-Renderzeitpunkt abhängt.
- Kein Changelog-/Neuigkeiten-Eintrag: Phase 106 ist noch nicht veröffentlicht (0.89.0 ungetaggt).

## Arbeitspakete
- [x] `EmpireTreemap.tsx`: Tipp-Erkennung robust für WebKit
- [x] Browser-Tests: vorhandene Tests decken es ab (`mobile/galaxy.spec.ts`, `game/stats.spec.ts`)

## Statuslog
- 2026-12-12: Ursache aus den Actions-Logs ermittelt, Fix umgesetzt. Typecheck ok, Web-Build ok; Playwright lokal `mobile/galaxy.spec.ts` + `start-nav.spec.ts` (mobile, 43/43) und `stats.spec.ts -g Rangliste` (chromium, 3/3). `iphone` auf GitHub per `gh workflow run e2e.yml --ref feature/claude-phase-109-treemap-tap-webkit -f projects=iphone -f grep="Ranglisten-Karte"` (Lauf 49023749255): 2/2 grün (390 und 375 px). Web-Unit-Tests ok.

## Offene Punkte
- keine
