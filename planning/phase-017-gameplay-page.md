# Phase 17: Spielanleitung im Spiel

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen (0.17.0)

## Ziel & Scope
Eine Seite „Spielanleitung“ zeigt den Inhalt von `docs/gameplay.md` im Spiel. Sie ist vom Startbildschirm und aus dem laufenden Spiel erreichbar.

## Entscheidungen
- **Zweisprachig** (Wunsch des Users):
  - `docs/gameplay.md` (EN) und `docs/gameplay.de.md` (DE) mit gleichem Aufbau.
  - Screenshots je Sprache in `docs/screenshots/en/` und `docs/screenshots/de/`; `npm run screenshots` erzeugt beide Sätze.
  - Die Seite zeigt die Fassung zur eingestellten Sprache und wechselt mit ihr.
- **Umwandlung beim Build:**
  - Ein Vite-Plugin wandelt die Markdown-Dateien mit `marked` (Entwicklungsabhängigkeit) in HTML um und stellt sie als virtuelles Modul bereit. Zur Laufzeit gibt es keinen Markdown-Parser.
  - Bilder kommen als Dateien unter `gameplay/screenshots/` in den Build (im Dev-Server aus `docs/` ausgeliefert) und laden erst beim Scrollen (`loading="lazy"`).
  - Abschnitte zwischen `<!-- app:skip -->` und `<!-- /app:skip -->` erscheinen nur auf GitHub, nicht im Spiel (Sprachumschalter, Hinweise zum Erzeugen der Screenshots).
  - Die Umwandlung ist eine reine Funktion mit Unit-Tests.
  - Ausnahme von „Texte nur über die Sprachdateien“: Die Anleitung ist ein Dokument, keine Oberfläche. Sie wird wie README und Changelog als Markdown gepflegt. Titel, Links und Knöpfe der Seite stehen in den Sprachdateien.
- **Aufruf:**
  - Über die Adresse `#gameplay`. Damit funktionieren der Zurück-Knopf des Browsers und das Öffnen in einem neuen Tab.
  - Die Seite ersetzt nur die Ansicht. Spielstand, Auto-Tick und eine Online-Verbindung laufen weiter, weil die Spielkomponente eingebunden bleibt.
  - Links: Startbildschirm (unter dem Untertitel) und der Reiter „Hilfe“ (oben).
  - „Zurück“ führt zum Start bzw. ins Spiel.
- **Version:** 0.17.0. Die geplanten Phasen „Benutzerkonten“ und „Premium“ rücken auf 18 und 19.

## Arbeitspakete
- [x] AP1 – Deutsche Anleitung, Screenshots in beiden Sprachen, README-Links
- [x] AP2 – Build: Plugin mit Umwandlung, Bilder, Dev-Server; Unit-Tests (Umwandlung, beide Fassungen gleich aufgebaut, alle Bilder vorhanden)
- [x] AP3 – Web: Seite, Routing über `#gameplay`, Links (DE/EN), Styles
- [x] AP4 – Tests: Render, Browser (Start → Anleitung → zurück; Spiel → Hilfe → Anleitung → zurück, Stand erhalten), Smartphone
- [x] AP5 – Version 0.17.0, Changelog, Neuigkeiten, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1 – `gameplay.de.md`, Screenshots `en/` + `de/` (`npm run screenshots`: 6 bestanden) | ✅ | – |
| 2026-12-05 | AP2 – `build/gameplayDocs.ts` (Plugin, Umwandlung), `test/gameplayDocs.test.ts` | ✅ | web 4 neu bestanden |
| 2026-12-05 | AP3/AP4 – Seite, `#gameplay`, Links, Styles; Render-, Browser- und Smartphone-Tests | ✅ | core 281, server 47, web 121; E2E 52 bestanden, 20 übersprungen (andere Engine) |
| 2026-12-05 | AP5 – Version 0.17.0, Changelog, Neuigkeiten, Build | ✅ | alle grün |

## Implementierungsnotizen
- `apps/web/build/gameplayDocs.ts` (nur Node: Vite und Vitest):
  - `stripAppSkip`, `renderGameplayDoc` (marked, GFM; `src="screenshots/…"` → `./gameplay/screenshots/…` mit `loading="lazy"`), `screenshotRefs`.
  - `gameplayDocsPlugin()`: virtuelles Modul `virtual:gameplay-docs` (`{ de, en }` als HTML, Markdown-Dateien beobachtet), Dev-Middleware `/gameplay/screenshots/` (nur `*.png` innerhalb von `docs/screenshots`), `generateBundle` kopiert alle PNGs.
  - In `vite.config.ts` und `vitest.config.ts` eingebunden. Import mit `.ts`-Endung, sonst warnt Vite (`configLoader: 'native'`); dafür `allowImportingTsExtensions` in `apps/web/tsconfig.json`.
- `src/route.ts`: `useGameplayRoute()` hört auf `hashchange` und scrollt beim Wechsel nach oben. Die Hilfe-Anker `#help-…` bleiben unberührt, weil nur genau `#gameplay` zählt.
- `src/views/Gameplay.tsx` wird per `React.lazy` geladen (eigener Chunk, ca. 15 kB). `Game` gibt bei `#gameplay` die Seite statt der Ansicht zurück; seine Hooks bleiben eingebunden, Reiter und Spielstand bleiben erhalten.
- Rückweg: Link `href="#"` (oben und unten). Die Zurück-Taste des Browsers funktioniert ebenso.
- Styles `.gameplay-doc` u. a.: Bilder `max-width: 100%`, Tabelle `width: auto`.

## Nachtrag: Rassen und Schiffe (nach 0.17.0)
- Hilfe-Thema „Rassen & ihre Schiffe“ und Abschnitt „Rassen und ihre Schiffe“ in beiden Anleitungen: Boni und Schiffstabellen mit Werten inkl. Rassenbonus (Grundwert in Klammern).
- game-core `races.ts`: `getRaceShipTypes`, `getRaceShipStats` (Tests gegen Kampf-, Spionage- und Werftformeln).
- Tabellen in den Markdown-Dateien erzeugt `npm run docs` (`apps/web/build/raceDocs.ts`, `updateDocs.ts`); `gameplayDocs.test.ts` prüft, dass sie aktuell sind. HTML-Tabellen mit `class="data race-ships"` und `data-label` → im Spiel auf dem Smartphone Karten.
- Smartphone-Screenshot der Anleitung nur als Ausschnitt: die ganze Seite ist für WebKit zu hoch (> 32.767 px).
- Veröffentlicht mit 0.18.0 (siehe [phase-018-news-labels.md](phase-018-news-labels.md)).

## Offene Punkte
