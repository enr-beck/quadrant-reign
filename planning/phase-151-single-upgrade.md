# Phase 151: Nur ein Ausbau gleichzeitig

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-20 (Version 0.108.0, Spieler-Feedback #37)

## Ausgangslage
Seit [Phase 146](phase-146-building-upgrades.md) läuft je Einrichtungstyp höchstens ein Ausbau, verschiedene Typen laufen aber parallel. Wer genug Nexium hat, baut alle fünf ausbaubaren Typen zugleich aus und ist nach 48 Ticks überall auf Stufe 3. Ein Spieler wünscht sich, dass immer nur ein Ausbau möglich ist.

## Ziel & Scope
- Je Imperium läuft höchstens ein Ausbau, egal welcher Typ. Alle fünf Typen auf Stufe 3 dauern damit mindestens 240 statt 48 Ticks; die Reihenfolge wird zur Entscheidung.
- Gilt für Spieler und KI.
- **Nicht** im Scope: Kosten, Dauer und Wirkung der Stufen; Neubau, Schiffe und Annexionen laufen weiter parallel.

## Entscheidungen
- **Prüfung:** `checkCanUpgrade` lehnt mit dem vorhandenen Grund `UPGRADE_IN_PROGRESS` ab, sobald irgendein Ausbau läuft.
- **Laufende Season:** Schon parallel laufende Ausbauten werden normal fertig (keine Migration, `upgradeQueue` bleibt eine Liste); neue erst, wenn keiner mehr läuft.
- **Warteschlange:** Ausbauten laufen nacheinander wie Forschung. Ein Ausbau, der auf einen laufenden wartet, hält in strenger Reihenfolge nur spätere Ausbauten auf, keine anderen Arten. `getQueueTimes` rechnet das früheste Ende deshalb fortlaufend.
- **KI:** Während ein Ausbau läuft, startet sie keinen weiteren, spart aber schon auf den nächsten (`aiNexiumTarget` unverändert).
- **Version:** in die offene Version 0.108.0 eingearbeitet, weil noch nicht veröffentlicht; Protokollversion bleibt (keine neuen Felder oder Gründe).

## Arbeitspakete
- [x] game-core: `checkCanUpgrade`, `getQueueTimes`, `aiUpgrade`
- [x] Unit-Tests: anderer Typ gesperrt, Altbestand paralleler Ausbauten, Warteschlange nacheinander, KI
- [x] Web: Texte in 8 Sprachen (Ablehnungsgrund, Hinweis im Panel, Hilfe)
- [x] Spielanleitung de/en
- [x] Browser-Test Desktop und Smartphone, Screenshots prüfen
- [x] Messung mit `simulate` vorher/nachher (Nexium-Bestand)
- [x] Offene Version 0.108.0: CHANGELOG, Neuigkeiten

## Statuslog
- 2026-12-20: Phase angelegt.
- 2026-12-20: Umgesetzt (`hasRunningUpgrade` in `modifiers.ts`). Typecheck grün, Unit-Tests grün (game-core 1.168, web 458, server 297), Web-Build grün, E2E „Ausbaustufen“ 5/5 (chromium, mobile 360/412, iphone 375/390), Screenshot 360 px geprüft.
- 2026-12-20: Messung `simulate --ticks 1940 --seeds 3 --ai 20 --players 4` vorher → nachher: Ø Ausbaustufe am Ende praktisch gleich (KI Späher-Stationen 2,65 → 2,63, Nanitenfabriken 2,43 → 2,35), Punkte KI −0,5 %, aktiv +1,3 % (Streuung). Nexium-Vorrat ohne klaren Trend, z. B. Tick 1.700 Median/P90 in Ticks Einkommen: KI 66/202 → 116/267, aktiv 175/341 → 137/352. Dauer bleibt bei 24 Ticks.
- 2026-12-20: Veröffentlicht als v0.108.0 (Tag auf 0146da8; E2E 50620631433 voll grün). Release, Pages, Deploy web und Deploy server grün. /health: version 0.108.0, protocol 55, Tick 764.

## Offene Punkte
- Live beobachten, ob der Nexium-Vorrat aktiver Spieler spürbar steigt; dann `BUILDING_UPGRADE_TICKS` verkürzen.
