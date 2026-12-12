# Phase 111: Laufende Aufträge abbrechen

> Übersicht: [plan.md](plan.md) · Stand: ✅ umgesetzt 2026-12-12, offene Version 0.89.0 (Backlog A „Laufende Bauaufträge abbrechen“, offener Punkt aus Phase 1)

## Ausgangslage
Wartende Einträge lassen sich entfernen (`QUEUE_REMOVE`), laufende Einrichtungen, Schiffe, Annexionen und Forschung nicht. `ABANDON_RESEARCH` gibt nur abgeschlossene Stufen auf (im Backlog stand fälschlich, laufende Forschung ließe sich abbrechen).

## Ziel & Scope
- Neue Aktion `CANCEL_RUNNING` für einen laufenden Auftrag (Einrichtung, Schiffe, Annexion, Forschung), mit `validateAction`.
- Erstattung: **Schiffe** wie beim Entlassen (`SHIP_DISMISS_REFUND_SHARE` vom Grundpreis, nie Gewinn); **Einrichtungen, Annexionen, Forschung** nichts (wie beim Abriss).
- Web: Knopf „Abbrechen“ an laufenden Aufträgen mit Rückfrage, Ereignis im Bericht.
- **Nicht** im Scope: Teilabbruch eines Auftrags (immer der ganze Auftrag).

## Entscheidungen
- **Erstattung** (User, 2026-12-12): Schiffe wie Entlassen, Einrichtungen/Annexion/Forschung ohne Erstattung; laufende Forschung soll abbrechbar sein.
- **Identifikation:** Art + Index + ID (Einrichtung/Schiffstyp/Forschung); passt der Eintrag am Index nicht mehr (z. B. inzwischen fertig), wird abgelehnt statt etwas anderes abzubrechen.
- **Version:** in offene Version 0.89.0; Protokollversion bleibt 45.

## Arbeitspakete
- [x] game-core: Aktion, Validierung, Erstattung, Ereignis `RUNNING_CANCELLED`, Protokoll-Parser
- [x] Unit-Tests
- [x] Web: Knopf an laufenden Aufträgen, Texte de/en, Berichtstext
- [x] Browser-Test Desktop und Smartphone
- [x] Hilfe, CHANGELOG/Neuigkeiten 0.89.0

## Statuslog
- 2026-12-12: Phase angelegt und umgesetzt: `running.ts` (checkCancelRunning, applyCancelRunning, getCancelRunningRefund), Ereignis `RUNNING_CANCELLED`, Grund `RUNNING_ORDER_NOT_FOUND`; Web: Knopf „Abbrechen“ mit Rückfrage in `InProgress` (Quadranten, Werft, Forschung). Typecheck ok; game-core `running.test.ts` 6/6; Playwright `game/buildings.spec.ts` + `game/research.spec.ts` (chromium, 15/15), `mobile/start-nav.spec.ts` (mobile 27/27), `start-nav` + `reports` (iphone 43/43). Screenshots geprüft.

## Offene Punkte
- keine
