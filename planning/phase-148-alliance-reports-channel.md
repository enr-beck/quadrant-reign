# Phase 148: Berichte-Kanal der Allianz

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-19 (Version 0.107.0) (User, 2026-12-19)

## Ausgangslage
Teilt ein Mitglied eine Aufklärung, erfährt die Allianz davon nur, wenn jemand den Filter „Allianz“ in den Berichten öffnet. Systemnachrichten zu Angriffen auf Mitglieder (Phase 124) und entdeckten Flotten (Phase 128) standen zwischen den Gesprächen im Allianz-Chat.

## Ziel & Scope
- Eigener Kanal je Allianz, in den nur das System schreibt: neu geteilte Aufklärung, Angriffe auf Mitglieder, entdeckte Flotten.
- Link von der Meldung zum Bericht.
- **Nicht** im Scope: Berichte in anderen Kanälen teilen (Backlog „Spionagebericht im Chat teilen“), eigene Hinweise (Ton/Text) für den Kanal.

## Entscheidungen
- **Kanal `alliance-reports:<id>`**, sichtbar wie der Allianz-Kanal (Mitglieder laut Spielstand), Senden lehnt der Server mit `NOT_IN_CHANNEL` ab; der Client zeigt kein Eingabefeld.
- **Angriffe ziehen um** statt doppelt zu erscheinen; ältere Nachrichten bleiben im Allianz-Chat.
- **Erkennung über `allianceIntel`:** `GameRoom.postAllyNotices` vergleicht den Speicher mit dem Stand des letzten Aufrufs. So zählen Häkchen beim Start und nachträgliches Teilen gleich, und nur wirklich übernommene Berichte werden gemeldet. Nach einem Neustart keine Wiederholung.
- **Selbst geteilte Berichte** zählen beim Teilenden nicht als ungelesen.
- **Link nur, solange der Bericht noch da ist** (je Ziel bleibt nur der neueste).
- **Version:** in die offene Version 0.107.0 eingearbeitet; Protokollversion 54 → 55, weil ältere Clients den Kanal nicht kennen und Ungelesenes nicht abbauen könnten.

## Arbeitspakete
- [x] game-core: Kanal und Hinweis `allyReport` in `chat.ts`, Protokollversion
- [x] Server: Melden, Sichtbarkeit, Verlauf beim Beitritt, Schreibschutz
- [x] Web: Reiter, Infozeile, Link, Texte in acht Sprachen, Hilfe
- [x] Unit-Tests, Browser-Tests Desktop und Smartphone
- [x] CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-19: Phase angelegt und umgesetzt. Typecheck, Build und 1907 Unit-Tests grün; Browser-Tests online/trade-alliance und online/chat (chromium) sowie mobile/online (mobile, iphone) grün. Dabei Zeitüberschreitungen beim ersten Öffnen eines Reiters geklärt: Vite übersetzt die Ansichten jetzt vorab (`server.warmup`), siehe learnings.md.
- 2026-12-19: Veröffentlicht mit Tag `v0.107.0` auf `0417761` (CI und voller E2E-Lauf grün). Release, Pages, Deploy web und Deploy server erfolgreich; `/health` meldet 0.107.0, Protokoll 55.

## Offene Punkte
- Keine.
