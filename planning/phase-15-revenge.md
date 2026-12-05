# Phase 15: Racherecht

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-05

## Ziel & Scope
Aus Gruppe E des Ideen-Backlogs: Wer angegriffen wurde, darf den Angreifer für eine begrenzte Zeit auch außerhalb des Punktekorridors angreifen.

Nicht in dieser Phase: der erweiterte Korridor für Allianzmitglieder des Opfers. Er braucht Allianzen und damit Konten (inzwischen Phase 18).

## Entscheidungen
- **Entstehung:** Ein Racherecht entsteht, wenn eine Angriffsflotte beim Verteidiger ankommt und kämpft, egal ob der Angriff gelingt oder abgewehrt wird.
  - Es gilt `REVENGE_TICKS` (48) Ticks ab dem Kampf gegen genau dieses Imperium. Ein neuer Angriff desselben Angreifers verlängert es.
  - Gespeichert wird es beim Opfer: `Empire.revengeUntilByTarget[angreiferId]` = Tick, bis zu dem es gilt (ausschließlich, wie beim Anfängerschutz).
- **Wirkung:** Das Racherecht hebt nur den Punktekorridor auf, für Angriff **und** Spionage. Ohne Aufklärung wäre ein Gegenschlag gegen ein viel größeres Imperium blind.
  - Anfängerschutz und Angriffs-Cooldown gelten weiter.
- **Einmalig:** Startet das Opfer einen Angriff gegen den Angreifer, ist das Racherecht verbraucht. Spionage verbraucht es nicht.
- **Warum es trotz Korridor nötig ist:** Beim Angriff liegt der Angreifer immer im Korridor des Opfers. Erobert er Quadranten oder wächst er weiter, kann er ihn schnell verlassen und wäre dann unerreichbar.
- **Anzeige:**
  - Der Kampfbericht des Verteidigers nennt das Racherecht mit Ablauftick (`revengeUntil` im Ereignis).
  - Die Galaxie markiert Ziele mit Racherecht und zeigt die restlichen Ticks.
  - Hilfe-Thema „Schutzregeln“ erklärt die Regel mit den Konstanten.
- **KI:** Sie zieht Ziele mit Racherecht vor, wenn ihr Kräfteverhältnis dafür reicht.
- **Spielstände:** `STATE_VERSION` 8. `migrateState` ergänzt ein leeres `revengeUntilByTarget`.
- **Version:** 0.15.0. Die geplanten Phasen „Benutzerkonten“ und „Premium“ rücken auf 16 und 17.

## Arbeitspakete
- [x] AP1 – Kern: Konstante, Feld, Entstehung im Kampf, Regelprüfung, Verbrauch, Migration 7 → 8, KI, Tests
- [x] AP2 – Web: Kampfbericht, Galaxie, Hilfe (DE/EN), Render- und Browser-Test
- [x] AP3 – Version 0.15.0, Changelog, Neuigkeiten, Plan, Doku-Screenshots

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-05 | AP1–AP3 | ✅ 0 Fehler | ✅ core 281, server 47, web 108; Build ✅; E2E 39 bestanden, 12 übersprungen (Breiten der jeweils anderen Engine); Doku-Screenshots neu erzeugt |

## Implementierungsnotizen
- Regeln in `protection.ts`: `getRevengeTicksLeft`, `hasRevengeRight`, `grantRevenge`, `consumeRevenge`. `checkTarget` überspringt bei Racherecht nur die Korridorprüfung.
- Vergeben wird im Tick in `advanceFleets` direkt nach `resolveBattle`, also mit dem neuen Tick als Start.
- Browser-Test mit vorbereitetem Spielstand (`apps/web/e2e/fixtures.ts`): Ein KI-Imperium greift an und wächst danach weit über den Korridor. Den Stand nutzen `revenge.spec.ts` und die Smartphone-Prüfung der Galaxie.

## Offene Punkte
- Erweiterter Korridor für Allianzmitglieder des Opfers: kommt mit Allianzen (Backlog E, nach den Konten in Phase 18).
- Das Racherecht verfällt still; eine Meldung beim Ablauf gibt es nicht.
