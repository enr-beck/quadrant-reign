# Phase 162: Winter- und Weihnachtseffekte

> Übersicht: [plan.md](plan.md) · Stand: 🚧 umgesetzt, Pull Request offen (Version 0.112.2)

## Ziel & Scope
- Winterlicher und weihnachtlicher Schmuck für alle Spieler und in allen Ansichten, passend zu jedem Theme und zum Rassen-Stil.
- **Nicht** im Scope: Geschenke oder andere Spielregeln, dichter Schnee vor den Panels, Eisblumen (Paket C der Vorschau).

## Entscheidungen
- **Paket B „Weihnachtsflotte“ (User, 2026-12-23)** aus einer Vorschau mit drei Paketen: Schneefall, Schneekappen, Lichterkette, Mützen, Schlitten, Festgruß; dazu der Neujahrsgruß mit Feuerwerk (User, 2026-12-23).
- **Zeiträume** nach der Uhr des Geräts: Schnee Dezember bis Ende Februar, Weihnachtsschmuck 1.12.–6.1., Weihnachtsgruß 24.–26.12., Neujahrsgruß 31.12.–1.1. Kommt jedes Jahr wieder.
- **Einstellung `winterEffects`:** an, abschaltbar unter Einstellungen → Darstellung, je Browser.
- **Lesbarkeit:** Schnee fällt hinter den Panels, Schneekappen liegen im Innenabstand. Nur der Schlitten fliegt kurz über die Ansicht, höchstens alle zehn Minuten, und fängt keine Klicks ab.
- **Reduzierte Bewegung:** keine Flocken, kein Schlitten, kein Blinken.
- **Tests und Doku-Screenshots** starten mit `VITE_WINTER_EFFECTS=off` (nur der Standardwert), sonst hingen sie vom Datum ab.
- **Version:** 0.112.2 (reiner Client; 0.112.1 ist getaggt). Protokoll und Spielstand bleiben.

## Technik
- `game/winter.ts` Datum, Grüße, Abstand des Schlittens · `useWinter.ts` Attribut `data-winter` und Context · `WinterEffects.tsx`, `HolidayGreeting.tsx` · `winter.css` · Farben `--snow*`, `--hat*`, `--light-1…4` in `themes.ts`.

## Arbeitspakete
- [x] Datumslogik, Einstellung, Effekte, Grußkarten
- [x] Texte und Hilfe in allen acht Sprachen
- [x] Unit- und Browser-Tests, Desktop und Smartphone
- [x] Version 0.112.2, CHANGELOG, Neuigkeiten
- [ ] Voller E2E-Lauf auf GitHub, Tag durch den User

## Statuslog
- 2026-12-23: Vorschau, Entscheidung des Users für Paket B, Umsetzung.
- 2026-12-23: Typecheck, Build und 490 Unit-Tests in `apps/web` grün; Browser-Tests lokal grün (settings, game/start, mobile/start-nav: 78, Chromium). WebKit läuft auf GitHub.

## Offene Punkte
- PRs #40 und #41 zielen auf 0.113.0; nach dem Merge dort die Abschnitte in CHANGELOG und Neuigkeiten zusammenführen.
- Smartphone: Im Spielkopf steht kein Emblem, die Mütze ist dort nur auf dem Startbildschirm zu sehen.
