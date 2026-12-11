# Phase 76: Zufällige KI-Namen aus Präfix und Suffix

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-11 (Version 0.79.0 (ursprünglich 0.76.0, nie veröffentlicht)) (Wunsch des Users 2026-12-11, vor dem Start der neuen Runde)

## Ausgangslage
- `AI_EMPIRE_NAMES` (`constants.ts`) hat genau 5 feste Namen je Rasse. Live läuft der Server mit `AI_PER_RACE=5` (laut Notiz vom 2026-12-09, nicht live geprüft): Jede Runde hat dieselben 50 KI-Namen in derselben Zuordnung.
- Namen werden an vier Stellen vergeben: Server-Start (`aiPlayers` in `room.ts`, reihum), nachträglich ergänzte KI (`ensureAiPerRace` → `freeAiEmpireName`), Übernahme durch die KI bei Kontolöschung (`abandonEmpire` → `freeAiEmpireName`) und Einzelspieler (`buildPlayers` in `apps/web/src/game/setup.ts`, mit römischer Zählung).

## Ziel & Scope
- KI-Namen je Rasse aus zufälligen **Präfixen und Suffixen** zusammensetzen (ein Wort), gelegentlich mit einem **Zusatz** („Vyrnath Ignis“). Je Rasse 12 Präfixe × 12 Suffixe = 144 Grundnamen, der Klang bleibt rassentypisch.
- Zufall aus dem Seed der Partie bzw. dem PRNG-Zustand im `GameState` (kein `Math.random`), damit Tests reproduzierbar sind und jede Runde andere Namen hat.
- Eine gemeinsame Funktion in game-core für alle vier Stellen; doppelte Namen werden vermieden (auch gegenüber Spielernamen), erst wenn nach vielen Versuchen nichts frei ist, wird hochgezählt („Vyrnath 2“).
- **Nicht** im Scope: Umbenennen der KI in der laufenden Partie (behält ihre Namen), Namen der Simulation (`KI 1` …), Spielernamen.

## Entscheidungen
- **Präfix + Suffix je Rasse, gelegentlich Zusatz (User, 2026-12-11).** Bausteine in `constants.ts` (`AI_NAME_PARTS`), Anteil mit Zusatz `AI_NAME_EPITHET_CHANCE`, Versuche `AI_NAME_MAX_ATTEMPTS`. Namen sind sprachneutrale Eigennamen (Spieldaten wie bisher, keine Übersetzung).
- **Kein Verbrauch des Spiel-PRNG:** `freeAiEmpireName` leitet einen eigenen Generator aus `state.rng` und der Rasse ab und gibt nur den Namen zurück; der Spielablauf ändert sich dadurch nicht.
- **Startnamen** (`aiPlayers`, `buildPlayers`) aus dem Seed der Partie mit eigenem Salz, nacheinander gezogen.
- **Version:** Minor 0.76.0 (Server-Verhalten); Protokollversion und Spielstand bleiben (Namen sind schon heute freie Texte).

## Arbeitspakete
- [x] game-core: `AI_NAME_PARTS` statt `AI_EMPIRE_NAMES`, `aiNames.ts` (`randomAiEmpireName`, `pickAiEmpireName`, `aiEmpireNames`), `freeAiEmpireName` darauf umstellen
- [x] Unit-Tests: Länge ≤ `MAX_EMPIRE_NAME_LENGTH`, gültige Zeichen, eindeutig, reproduzierbar bei gleichem Seed, verschieden bei anderem Seed, Fallback mit Zählung, Bausteine je Rasse disjunkt genug (keine identischen Namen über Rassen hinweg nötig, aber geprüft wird Eindeutigkeit in der Partie)
- [x] Server: `aiPlayers(seed, count)`, Tests in `room.test.ts`
- [x] Web: `buildPlayers` nutzt dieselbe Funktion (römische Zählung entfällt), Tests (`setup.test.ts`, e2e mit festen Namen)
- [x] Version 0.76.0, CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-11: Phase angelegt.
- 2026-12-11: Umgesetzt (0.76.0). Typecheck ✅, Unit-Tests ✅ (game-core 709, server 205, web 302), Web-Build ✅, Playwright gezielt: chromium 4 Tests ✅ (Startbildschirm mit Gegnerrassen, Online auf Englisch, Spionage/Kampfbericht, Hangars), mobile + iphone 12 ✅ (alle Ansichten, Aufklärungsbericht, Kampfbericht).

## Implementierungsnotizen
- Beispiel (Seed 20261211, 5 je Rasse): Proxis Unio, Concordica, Rhazar Rex, Sylethra, Quantech Sigma, Ostheim, Clarys Sanctum, Halalia Caelum, Zzarax Chitin, Cindis Incendia, Vespis Obscura … längster Name 16 Zeichen (Grenze 40).
- E2E: Startbildschirm-Test prüft statt fester Namen drei Sylphen-Zeilen (zwei gewählt, eine reihum); Online-Test sucht eine Terraner-Zeile statt „Sol Concordia“.
- Hinweis: `tsx -e` mit Mehrzeilen-Code hing in Git Bash (Befehl lief bis zum Timeout); Probe stattdessen als temporärer Vitest mit Ausgabe in eine Datei (Vitest unterdrückt hier `console.log`).
- 2026-12-11: Unveröffentlichte Versionen 0.72.0–0.76.0 in 0.77.0 zusammengefasst (CHANGELOG, Neuigkeiten); diese Phase erscheint als Teil von 0.77.0.

## Offene Punkte
- keine
