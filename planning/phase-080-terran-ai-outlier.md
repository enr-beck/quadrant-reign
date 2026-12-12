# Phase 80: Terraner-KI-Ausreißer

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-11, Version 0.74.0 (neutrale KI-Aufklärung; Ziel 1,3× nicht erreicht, Rest im Backlog) (Backlog B „Terraner-KI bleibt Ausreißer“, User 2026-12-11; Messungen in [Phase 78](phase-078-terran-patrol-fighter.md) und [Phase 79](phase-079-ai-dynamic-economy.md))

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
- [x] Schritt 1: Diagnose per temporärem Probe-Test bzw. Erweiterung von `simulateCli.ts` (Kennzahlen oben), Ergebnis im Statuslog
- [x] Entscheidung des Users über den Hebel (neutrale Aufklärung + Hebel a; a unwirksam; danach Option 3: abschließen)
- [x] Schritt 2: Umsetzung in game-core (nur `chooseSpyTarget('recon')` in `ai.ts`; keine neuen Werte nötig) (`ai.ts` bzw. Profil in `constants.ts`), Werte in `constants.ts`
- [x] Unit-Tests für geänderte KI-Regeln (Determinismus, keine Mutation)
- [x] Simulation vorher/nachher: Punkte je KI-Rasse und je Rasse der aktiven Spieler, Kampfbilanz, Angriffe auf Spieler
- [x] Doku prüfen (Zielwahl der KI-Aufklärung nirgends beschrieben) (`docs/gameplay*.md`, Hilfe), falls dort KI-Verhalten beschrieben ist
- [x] Version 0.74.0, CHANGELOG, Neuigkeiten (`/release`)

## Statuslog
- 2026-12-11: Phase angelegt (Backlog B „Terraner-KI bleibt Ausreißer“).
- 2026-12-11: `v0.72.0` auf `13b1994` getaggt und veröffentlicht, Season auf dem Live-Server neu gestartet (50 KI-Imperien). Logzeile „Neue Partie angelegt“ für 0.73.0 korrigiert (zählte nur die 3 Start-KIs); Typecheck grün, Unit-Tests 1285/1285 grün.
- 2026-12-11: 0.73.0 (nur Logzeile) veröffentlicht, Season erneut zurückgesetzt; die am 2026-12-11 um 19:21 UTC gestartete Partie wurde auf Wunsch des Users ohne Archiv verworfen. Phase 80 kommt in 0.74.0.
- 2026-12-11: **Schritt 1 Diagnose.** `simulateCli` dauerhaft um `--diagnose N` erweitert (offener Punkt entschieden: dauerhaft): je KI-Rasse als Ziel Verteidigung je Quadrant (V/Q), Anteil der KI-Angreifer mit brauchbarem Bericht, Angriffskraft ÷ geschätzte bzw. echte Verteidigung (Median), Anteil ≥ 1,15, Aufklärungsmissionen je Imperium; Unit-Test in `simulate.test.ts`. Alle Läufe 10 Seeds × 1200 Ticks, `--players 10`:
  - **Ausgangslage (0.73.0):** Terraner-KI 162.668, Lumen 86.417 (**1,88×**). Terraner als Ziel: V/Q 49,8 (andere 15–33, Collective 54), Bericht **3 %** (andere 9–60 %), A/V echt 0,21, nur 8 % der Angreifer ≥ 1,15, Aufklärung 14,9 je Imperium (andere 58–174). Erlittene Angriffe 2 je Imperium (andere 12–181), Quadranten erobert/verloren 1.571/180.
  - **Ursache 1 – Aufklärung:** `chooseSpyTarget('recon')` wählt unter Zielen ohne Bericht die *kleinste Punktzahl* zuerst. Der Spitzenreiter wird so praktisch nie aufgeklärt, also nie angegriffen (Schneeball).
  - **Ursache 2 – Verteidigung:** Das Flottenziel verlangt Angriff *und* Verteidigung ≥ `fleetPowerPerQuadrant` × Quadranten; der Patrouillenjäger (A 20 / V 23) erfüllt beides mit einem Schiffstyp. Das spart Geld fürs Annektieren und gibt die höchste echte Verteidigung.
  - **Wachstum:** Die Terraner-KI wächst vor allem durch Annexion (≈ 6.400 Quadranten, davon 1.571 erobert); als friedlicher Spieler hat Terran 5.629 Quadranten / 106k. Die übrigen KI-Rassen liegen weit unter ihren Spieler-Gegenstücken (z. B. Lumen-KI 86k, Lumen-Spieler 125k), weil sie im Krieg netto Quadranten verlieren; die Terraner-KI nicht.
  - **Gegenprobe Forschung** (Terraner mit Standardplan): 168.142, V/Q 48,8, Bericht 3 %: **nicht die Ursache.**
  - **Gegenprobe Aufklärung neutral** (ältester bzw. fehlender eigener Bericht zuerst statt kleinste Punktzahl): Terraner 150.788, Lumen 81.930 (**1,84×**); Bericht gegen Terraner 19 % (alle Rassen 14–19 %), erlittene Angriffe 10,7, verloren 444 Quadranten. Das Feld wird ausgeglichener (Drakoniden 19k → 46k, Chitari 38k → 70k, Pyrarch 25k → 52k), KI-Durchschnitt 59,6k → 65,5k. Echte Verteidigung bleibt der Engpass (A/V echt 0,29, 12 % ≥ 1,15).
  - **Gegenprobe Aufklärung neutral + Terraner `fleetPowerPerQuadrant` 70:** 145.437, Lumen 79.863 (**1,82×**); V/Q 46,4. Kaum Wirkung.
  - Proben nur temporär, zurückgesetzt. Typecheck grün, `simulate.test.ts` 6/6 grün.
- 2026-12-11: **Entscheidung** (User): neutrale Aufklärung + Hebel a (`annexBudgetShare` der Terraner-KI). **Neutrale Aufklärung umgesetzt** in `chooseSpyTarget('recon')` (nie aufgeklärt zuerst, sonst ältester eigener Bericht; Gleichstand kleinere ID), Test in `ai.test.ts` angepasst (65/65 grün).
  - **Hebel a gemessen, unwirksam:** `annexBudgetShare` 0,5 → Terraner 146.371, Lumen 81.701 (**1,79×**); 0,2 → 146.316, Korund 73.489 / Lumen 76.365 (**1,92×**), weniger Quadranten (5.368), aber V/Q 72,6: Das nicht fürs Annektieren ausgegebene Geld fließt in Schiffe, die ebenfalls Punkte bringen. Hebel a zurückgesetzt.
  - Beobachtung: Die Terraner-KI liegt mit neutraler Aufklärung etwa beim 1,4-Fachen des friedlichen Terraner-Spielers (146k zu 106k), die übrigen KI-Rassen bei 0,6–0,9 ihrer Spieler-Gegenstücke. Offen: nächster Hebel (Entscheidung User).
- 2026-12-11: **Abschluss** (User, Option 3): nur die neutrale Aufklärung kommt in **0.74.0**; Ergebnis Terraner 150.788 zu Lumen 81.930 (1,84×). Weitere Hebel (Spitzenreiter bevorzugt angreifen, Vergleich KI ↔ friedlicher Spieler derselben Rasse, Verluste der schwachen KI-Rassen) als Backlog B. Typecheck grün, Unit-Tests grün.

## Offene Punkte
- ~~Wird für die Diagnose `simulateCli.ts` dauerhaft erweitert (z. B. Verteidigung je Quadrant und Aufklärungsquote je KI-Rasse) oder nur ein temporärer Probe-Test? Dauerhaft hilft auch späteren Balancing-Fragen.~~ Entschieden: dauerhaft (`--diagnose N`).
