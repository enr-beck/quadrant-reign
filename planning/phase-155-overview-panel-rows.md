# Phase 155: Kommandozentrale – Panels über mehrere Zeilen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-20 (Version 0.110.0), veröffentlicht (Wunsch des Users vom 2026-12-20)

## Ausgangslage
Panels der Kommandozentrale haben eine Breite (1–3 Spalten), aber keine Höhe. Eine Anordnung wie `ABB / ACD` (gleicher Buchstabe = gleiches Panel) ist nicht möglich. Außerdem verschwindet „Leerlauf“ mit „Ohne Warnung ausblenden“ samt Zahnrad und lässt sich auch unter „Anordnen“ nicht zurückholen; „Schutz & Bedrohung“ mit „Nur bei Gefahr zeigen“ hat denselben Fehler.

## Ziel & Scope
- Höhe von 1 bis 3 Zeilen je Panel, einstellbar unter „Anordnen“.
- Per Einstellung ausgeblendete Panels bleiben erreichbar.
- **Nicht** im Scope: feste Zeilenhöhen mit Scrollen im Panel, Ziehen mit der Maus, eigenes Layout fürs Smartphone, Vorlagen (Backlog).

## Entscheidungen
- **Höhe folgt dem Inhalt**, kein Scrollen im Panel.
- **Nur im dreispaltigen Raster** (ab 1100 px); darunter ohne Wirkung und ohne Auswahl.
- **Eingeklappte und ausgeblendete Panels** belegen eine Zeile; die gespeicherte Höhe bleibt.
- **Reihenfolge bleibt:** Lücken werden nicht mit späteren Panels aufgefüllt (kein `grid-auto-flow: dense`).
- **Format:** optionales Feld `rows` (2 oder 3) in `OverviewLayoutEntry`; `OVERVIEW_LAYOUT_VERSION` bleibt 3, damit noch offene ältere Clients die Anordnung weiter lesen (sie ignorieren das Feld, mit Version 4 fielen sie auf den Standard zurück).
- **Ausblenden per Einstellung:** Panel bleibt unter „Anordnen“ (mit Hinweis) und bei offenen Einstellungen sichtbar; es verschwindet erst beim Schließen.
- **Version:** 0.110.0, weil der Server `SET_OVERVIEW_LAYOUT` streng prüft und das neue Feld kennen muss; Protokoll- und Spielstandversion bleiben.

## Arbeitspakete
- [x] game-core: `rows`, `OVERVIEW_ROWS`, `setOverviewRows`, lesen und prüfen
- [x] Unit-Tests: setzen/zurücksetzen, nachsichtig lesen, streng prüfen, Höchstlänge
- [x] Web: Auswahl „Zeilen“, Raster, Hinweis für ausgeblendete Panels, Texte in 8 Sprachen
- [x] Hilfe und Anleitung, fällige Prüfung ([docs-review.md](docs-review.md))
- [x] Browser-Tests
- [x] Version, CHANGELOG, Neuigkeiten, Screenshots

## Statuslog
- 2026-12-20: Phase angelegt und umgesetzt. Typecheck, 1931 Unit-Tests und Build grün; 26 Browser-Tests zur Kommandozentrale grün (chromium, mobile, iphone). Screenshots ABB/ACD geprüft.
- 2026-12-20: Veröffentlicht als v0.110.0 (4e541bc): E2E, Release, Deploy web, Deploy server und Pages grün, `/health` meldet 0.110.0 (Protokoll 56).

## Offene Punkte
- Keine.
