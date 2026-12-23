# Phase 162: Winter- und Weihnachtseffekte

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen, veröffentlicht als v0.112.2 (2026-12-23)

## Ziel & Scope
- Winterlicher und weihnachtlicher Schmuck für alle Spieler und in allen Ansichten, passend zu jedem Theme und zum Rassen-Stil.
- **Nicht** im Scope: Geschenke oder andere Spielregeln, dichter Schnee vor den Panels, Eisblumen (Paket C der Vorschau).

## Entscheidungen
- **Paket B „Weihnachtsflotte“ (User, 2026-12-23)** aus einer Vorschau mit drei Paketen: Schneefall, Schneekappen, Lichterkette, Mützen, Schlitten, Festgruß; dazu der Neujahrsgruß mit Feuerwerk (User, 2026-12-23).
- **Zeiträume** nach der Uhr des Geräts: Schnee Dezember bis Ende Februar, Weihnachtsschmuck 1.12.–6.1., Weihnachtsgruß 24.–26.12., Neujahrsgruß 31.12.–1.1. Kommt jedes Jahr wieder.
- **Einstellung `winterEffects`:** an, abschaltbar unter Einstellungen → Darstellung, je Browser.
- **Lesbarkeit:** Schnee fällt hinter den Panels, Schneekappen liegen im Innenabstand. Nur der Schlitten fliegt kurz über die Ansicht, höchstens alle fünf Minuten; Klicks nimmt er nur auf Weihnachtsmann und Sack an.
- **Pakete (User, 2026-12-23, 0.112.5):** Klick auf Weihnachtsmann oder Sack lässt sechs Pakete fallen (`dropGifts` in `game/winter.ts`, höchstens 18 gleichzeitig). Sie bleiben 25 s unten liegen; beim Auspacken erscheint einer von acht Sprüchen (Variante „Auspacken“ aus einer Vorschau mit drei Varianten). Reiner Schmuck ohne Belohnung, die wäre eine Spielregel mit Serveränderung.
- **Schlitten alle fünf Minuten (User, 2026-12-23, 0.112.5)** statt alle zehn.
- **Reduzierte Bewegung:** keine Flocken, kein Schlitten, kein Blinken.
- **Tests und Doku-Screenshots** starten mit `VITE_SEASONAL_EFFECTS=off` (bis 0.112.3 `VITE_WINTER_EFFECTS`; nur der Standardwert), sonst hingen sie vom Datum ab.
- **Schalter heißt „Saisonale Effekte“ (User, 2026-12-23, 0.112.4):** damit später weitere Jahreszeiten dazukommen können. Umbenannt ist nur der Schalter (Einstellung `seasonalEffects`, alter Wert `winterEffects` wird noch gelesen; Build-Variable, Test-ID, Texte); der Winterschmuck selbst behält seine Namen (`game/winter.ts`, `winter.css`, `data-winter`). Eine neue Jahreszeit bekommt eigene Dateien daneben und hängt am selben Schalter.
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
- 2026-12-23: PR #45 gemergt (2b0259d), E2E darauf voll grün (alle drei Projekte). Screenshots neu (2c7cf44, nur Versionsnummer). Getaggt als `v0.112.2`: Release, Deploy web und Pages grün, `version.json` 0.112.2. Vega und Altair vom User freigegeben und auf 0.112.2 (Lauf 51369171627, Status `ok`); Prisma bleibt auf 0.112.0.
- 2026-12-23: Schalter in „Saisonale Effekte“ umbenannt (9655bf5, 0.112.4); Typecheck, 492 Unit-Tests, Build und die betroffenen Browser-Tests grün, E2E auf GitHub voll grün. Getaggt als `v0.112.4`: Release, Deploy web und Pages grün, `version.json` 0.112.4. Vega und Altair bleiben vorerst auf 0.112.2 (User: später per `/promote`; nur Client geändert).
- 2026-12-23: Pakete vom Schlitten (0.112.5) umgesetzt, Pull Request offen.
- 2026-12-23: Schlitten-Geschenke veröffentlicht mit v0.112.5 (Tag auf 30aadbb nach vollem grünen E2E-Lauf; Neuigkeiten-Titel auf „Geschenke und mehr Komfort“ erweitert, Screenshots nur Versionsnummer in der Fußzeile). Release, Deploy web und Pages grün, version.json 0.112.5. Vega/Altair bleiben auf 0.112.2 (User: später per /promote).

## Offene Punkte
- PRs #40 und #41 zielen auf 0.113.0; nach dem Merge dort die Abschnitte in CHANGELOG und Neuigkeiten zusammenführen.
- ~~Smartphone: Mütze im Spiel~~ → [Phase 164](phase-164-chat-keys-contrast.md)
