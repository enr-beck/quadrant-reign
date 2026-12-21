# Phase 156: Kein Fehlalarm der Überwachung vor der Weltöffnung

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-20, veröffentlicht 2026-12-21 (Version 0.111.0)

## Ausgangslage
Der Workflow „Server monitor“ schlug am 2026-12-20 fehl (Lauf 50657137903): `/w/altair/health` meldete `stalled` (HTTP 503). Vega und Altair öffnen erst am 2027-01-01 um 18 Uhr und ticken bis dahin absichtlich nicht (Phase 153); die Statusabfrage kannte nur die Ausnahme „Season beendet“.

## Ziel & Scope
- `/health` meldet vor der Eröffnung `ok`, nach der Eröffnung gilt die Prüfung unverändert.
- **Nicht** im Scope: Änderungen am Workflow selbst.

## Entscheidungen
- **Ort:** Korrektur im Server statt im Workflow, damit auch andere Überwachungen den richtigen Status sehen.
- **Nach der Eröffnung:** `startNewSeason` setzt `lastTickAt` neu; die Wartezeit zählt nicht als Stillstand.
- **Version:** 0.111.0 (Server betroffen, 0.110.2 ist veröffentlicht); Protokollversion bleibt.

## Arbeitspakete
- [x] Server: `healthReport` berücksichtigt `room.opensAt`
- [x] Unit-Tests: vor der Eröffnung ok, direkt danach ok, geöffnet ohne Ticks `stalled`
- [x] README, CHANGELOG, Neuigkeiten, Version 0.111.0

## Statuslog
- 2026-12-20: Phase angelegt und umgesetzt; Typecheck, 1.956 Unit-Tests und Web-Build grün (neuer Test schlägt ohne die Korrektur fehl).
- 2026-12-21: als v0.111.0 veröffentlicht (Tag auf 3058534); `monitor.yml` nach dem Deploy grün (Lauf 50700252917), Vega und Altair melden vor der Eröffnung `ok` statt `stalled`.

## Offene Punkte
- ~~Nach dem Deployment: `gh workflow run monitor.yml` starten und prüfen, dass alle Welten grün sind.~~ Erledigt 2026-12-21, grün.
