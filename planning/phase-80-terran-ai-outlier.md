# Phase 80: Terraner-KI-Ausreißer

> Übersicht: [plan.md](plan.md) · Stand: 🚧 in Planung (Backlog B „Terraner-KI bleibt Ausreißer“, User 2026-12-11; Messungen in [Phase 78](phase-78-terran-patrol-fighter.md) und [Phase 79](phase-79-ai-dynamic-economy.md))

## Ausgangslage
Nach Phase 79 (Gebäudemix nach Bedarf, 10 Seeds × 1200 Ticks, `--players 10`) hat die Terraner-KI 162.668 Punkte. Das ist das 1,9-Fache der zweitstärksten KI-Rasse (Lumen 86.417). Als Spielerrasse liegen die Terraner im Mittelfeld (aktive Spieler 75–125k), der Ausreißer betrifft also nur das Verhalten der KI.

Was bekannt ist:
- **Nicht die Schiffskosten:** Variante A (Patrouillenjäger 300 Cr + 75 Ti) senkt die Terraner-KI mit dynamischem Mix nur auf 151.270 Punkte; Phase 78 ist verworfen.
- **Kaum angegriffen:** 2,9 erlittene Angriffe je Imperium, 190 verlorene gegenüber 1.584 eroberten Quadranten (Messung Phase 79).
- **Diagnose Phase 78** (vor Phase 79, 3 Seeds): Verteidigung je Quadrant der Terraner (Median) 63,7, alle anderen 13–36. Angreifer erreichen im Median nur 0,28 der geschätzten Verteidigung; nötig ist `attackMargin` 1,15–1,3 (`aiAttack`). Gegen Terraner-Ziele hatten Angreifer zu 85 % keinen brauchbaren Bericht, die Terraner werden auch am seltensten aufgeklärt.
- Das Terraner-Profil forscht früh und viel in Verteidigung (`defenseBelt` bis 7), das Hauptschiff (Patrouillenjäger, A 20 / V 23) bringt Angriff und Verteidigung zugleich; mit dem Flottenziel für den Angriff ist die Verteidigung automatisch übererfüllt.

## Ziel & Scope
- **Schritt 1 – Diagnose** (nur messen, kein Spielverhalten ändern): mit dem aktuellen Stand (Phase 79) erneut messen, woran es liegt. Kandidaten:
  - Verteidigung je Quadrant und Verhältnis Angriffskraft ÷ geschätzte Verteidigung der Angreifer gegen Terraner-Ziele
  - Aufklärung: Anteil brauchbarer Berichte gegen Terraner, Erfolgsquote der Spionage gegen sie
  - Wachstum der Terraner-KI: Eroberung gegenüber Annexion, Einkommen, Flottenzusammensetzung
  - Gegenprobe: Terraner-KI mit dem Standard-Forschungsplan (ohne Verteidigungsschwerpunkt) bzw. mit anderem Verteidigungsanteil
- **Schritt 2 – Hebel wählen** (Entscheidung des Users anhand der Zahlen): z. B. Profil der Terraner-KI (Forschungsplan, Flottenziel, Angriffsneigung) oder allgemeine KI-Logik (Zielwahl, Angriffsschwelle, Aufklärung starker Verteidiger).
- **Ziel:** Terraner-KI höchstens das **1,3-Fache** der zweitstärksten KI-Rasse (10 Seeds × 1200 Ticks, `--players 10`), ohne dass andere KI-Rassen abstürzen und ohne die Terraner als Spielerrasse zu verändern.
- **Nicht** im Scope: Werte der Terraner-Schiffe und Rassenboni (Phase 78 verworfen), menschliche Spieler; „Schildkröte“ für alle Rassen (eigener offener Punkt aus Phase 78).

## Entscheidungen
- **Vorgehen** (User, 2026-12-11): erst messen, dann den Hebel entscheiden.
- **Ziel** (User, 2026-12-11): höchstens 1,3-fach der zweitstärksten KI-Rasse.
- **Version** (User, 2026-12-11): nicht mehr in 0.72.0, sondern als **0.73.0** nach dem Season-Reset; **geändert** (User, 2026-12-11): 0.73.0 wurde vorab als kleines Server-Release (Logzeile) mit erneutem Season-Reset veröffentlicht, Phase 80 kommt damit in **0.74.0**; Protokollversion voraussichtlich unverändert (nur KI-Verhalten).
- **Reihenfolge mit 0.72.0:** Diagnose (Schritt 1) ändert kein Spielverhalten und darf auf `master`. Änderungen am KI-Verhalten (Schritt 2) erst nach dem Tag `v0.72.0`, oder `v0.72.0` auf den letzten Commit davor setzen (Stand jetzt `13b1994`, E2E grün), damit 0.72.0 genau den getesteten Stand enthält.

## Arbeitspakete
- [ ] Schritt 1: Diagnose per temporärem Probe-Test bzw. Erweiterung von `simulateCli.ts` (Kennzahlen oben), Ergebnis im Statuslog
- [ ] Entscheidung des Users über den Hebel
- [ ] Schritt 2: Umsetzung in game-core (`ai.ts` bzw. Profil in `constants.ts`), Werte in `constants.ts`
- [ ] Unit-Tests für geänderte KI-Regeln (Determinismus, keine Mutation)
- [ ] Simulation vorher/nachher: Punkte je KI-Rasse und je Rasse der aktiven Spieler, Kampfbilanz, Angriffe auf Spieler
- [ ] Doku prüfen (`docs/gameplay*.md`, Hilfe), falls dort KI-Verhalten beschrieben ist
- [ ] Version 0.74.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-11: Phase angelegt (Backlog B „Terraner-KI bleibt Ausreißer“).
- 2026-12-11: `v0.72.0` auf `13b1994` getaggt und veröffentlicht, Season auf dem Live-Server neu gestartet (50 KI-Imperien). Logzeile „Neue Partie angelegt“ für 0.73.0 korrigiert (zählte nur die 3 Start-KIs); Typecheck grün, Unit-Tests 1285/1285 grün.
- 2026-12-11: 0.73.0 (nur Logzeile) veröffentlicht, Season erneut zurückgesetzt; die am 2026-12-11 um 19:21 UTC gestartete Partie wurde auf Wunsch des Users ohne Archiv verworfen. Phase 80 kommt in 0.74.0.

## Offene Punkte
- Wird für die Diagnose `simulateCli.ts` dauerhaft erweitert (z. B. Verteidigung je Quadrant und Aufklärungsquote je KI-Rasse) oder nur ein temporärer Probe-Test? Dauerhaft hilft auch späteren Balancing-Fragen.
