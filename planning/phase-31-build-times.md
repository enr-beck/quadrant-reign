# Phase 31: Einheitliche Bauzeiten und Quadrantenkauf mit Dauer

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-06 (Version 0.31.0)

## Ziel & Scope
Wunsch des Users vom 2026-12-06: „die standard zeit für den bau von gebäuden/schiffe und den kauf von raumquadranten soll 20 ticks sein“. Bisher dauerten Einrichtungen 4–8 Ticks, Schiffe 4–16 Ticks, und neue Quadranten waren sofort da.

**In dieser Phase:**
- Alle Einrichtungen und Schiffe dauern 20 Ticks (eine zentrale Konstante).
- Quadrantenkauf (Annexion) dauert 20 Ticks: bezahlt wird beim Auftrag, die Quadranten kommen danach dazu.
- Anzeige laufender Quadrantenkäufe, Texte, Hilfe, Spielanleitung.

**Nicht in dieser Phase:** Überarbeitung der Rassen, ihrer Schiffe und Boni. Sie folgt in einer eigenen Phase, sobald der User den Inhalt einer alten Spieldokumentation als Vorlage liefert; die Archivseite war für Claude nicht abrufbar. Forschungsdauern bleiben unverändert.

## Entscheidungen (mit dem User abgestimmt am 2026-12-06)
- **Einheitlich 20 Ticks** (`STANDARD_BUILD_TICKS` in `constants.ts`) für jede Einrichtung, jedes Schiff und jeden Quadrantenkauf. Modulare Werften verkürzen Schiffe weiter um 1 Tick je Stufe (Stufe 5: 15 Ticks).
- **Quadrantenkauf:** Bezahlt wird beim Auftrag, nach `ANNEX_TICKS` kommen die Quadranten dazu. Laufende Käufe zählen beim Preis mit (sonst ließen sich viele Quadranten zum alten Preis bestellen). Laufende Käufe sind noch kein Besitz: Sie zählen nicht für freie Quadranten, Kapazität, Rangliste oder Aufträge und können nicht erobert werden. Eroberte Quadranten kommen weiter sofort.
- **Phasennummer:** als Phase 31 eingeschoben; „Große Zahlen abkürzen“ wird Phase 32, Premium Phase 33 (mit Phase 32 Rassen nochmals verschoben: 33 und 34).

## Arbeitspakete
- [x] AP1 – game-core: Konstanten, `Empire.annexQueue`, Preis mit laufenden Käufen, Fertigstellung im Tick (Ereignis `QUADRANTS_ARRIVED`), KI rechnet laufende Käufe ein, Migration 9 → 10, Protokoll 11; Tests
- [x] AP2 – Web: laufende Käufe in Quadranten und Übersicht, Ereignistexte, Hilfe, Spielanleitung (`npm run docs`)
- [x] AP3 – Browser-Tests (Desktop + Smartphone), Screenshots
- [x] AP4 – Version 0.31.0, CHANGELOG, Neuigkeiten, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-06 | AP1 game-core: Bauzeiten, Quadrantenkauf mit Dauer, KI, Migration, Protokoll 11 | ✅ | ✅ game-core 378 |
| 2026-12-06 | AP2/AP3 Web: Anzeige, Texte, Hilfe, Spielanleitung; Browser-Tests | ✅ | ✅ Server 119, Web 183; e2e 109 (Desktop, Pixel 7, iPhone 13); Build ✅ |
| 2026-12-06 | AP4 Version 0.31.0, Changelog, Neuigkeiten | ✅ | ✅ alle |

## Implementierungsnotizen
- **Konstanten:** `STANDARD_BUILD_TICKS = 20`, `ANNEX_TICKS = STANDARD_BUILD_TICKS`. Schiffe bekommen die Standard-Bauzeit über `combat()`/`spy()`, eine eigene Bauzeit je Schiff bleibt möglich (`buildTicks` optional), z. B. für die Rassen-Überarbeitung.
- **Datenmodell:** `Empire.annexQueue: AnnexOrder[]` (`count`, `ticksLeft`), Käufe im selben Tick werden zusammengefasst (`enqueue`). `getPendingQuadrants()` in `modifiers.ts`; `getAnnexCost` rechnet mit Besitz + laufenden Käufen.
- **Tick:** Ankunft als Schritt 2 in `advanceEmpire`, vor Gebäuden und vor den Warteschlangen – angekommene Quadranten sind im selben Tick für die Bau-Warteschlange frei. Ereignis `QUADRANTS_ARRIVED`; `QUADRANTS_ANNEXED` meldet jetzt den Start des Kaufs.
- **Eroberung:** `removeQuadrants` fasst laufende Käufe nicht an.
- **KI:** `aiAnnex` zählt laufende Käufe als frei. Mit dem alten `AI_ANNEX_FREE_SHARE = 0.05` wuchsen die KI-Imperien in 300 Ticks nur noch auf ~2,6× (Test verlangt 4×); mit 0.15 kauft sie früh genug nach.
- **Rückkehr-Zusammenfassung:** `completed.quadrants` zählt angekommene Quadranten und gilt als Neuigkeit.
- **Web:** Panel „Laufende Quadrantenkäufe“ (`InProgress`) unter „Quadranten“, Einträge in „In Arbeit“ der Kommandozentrale, Hinweis zur Dauer am Kaufformular, Hilfe (Quadranten, Einrichtungen) und Spielanleitung.

## Offene Punkte
- Anfängerschutz (48 Ticks) reicht jetzt nur für gut zwei Bauzyklen; ggf. verlängern.
- Rassen-Überarbeitung als eigene Phase, sobald die Vorlage da ist.
- Nach dem Update: Server neu starten (Protokoll 11, Spielstand wird beim Laden auf Version 10 angehoben) und Web neu veröffentlichen.
