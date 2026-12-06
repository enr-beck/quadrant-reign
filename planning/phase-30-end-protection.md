# Phase 30: Anfängerschutz vorzeitig beenden

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen 2026-12-06 (Version 0.30.0)

## Ziel & Scope
Wunsch des Users vom 2026-12-06: „es soll die möglichkeit geben vorzeitig die newcomer protection zu beenden“. Wer nicht 48 Ticks warten will, soll sofort angreifen und spionieren können – und ist dann selbst angreifbar.

**In dieser Phase:**
- Neue Spieleraktion `END_PROTECTION` in `game-core` (Prüfung, Anwendung, Ereignis, Protokoll).
- Knopf mit Rückfrage in der Galaxie, Meldung in den Berichten, Hilfe und Spielanleitung ergänzt.

**Nicht in dieser Phase:** Schutz wieder einschalten, Belohnung für frühes Beenden, Nutzung durch die KI.

## Entscheidungen
- **Wirkung:** `protectedUntilTick` wird auf den aktuellen Tick gesetzt. Da `isNewbieProtected` `tick < protectedUntilTick` prüft, ist das Imperium sofort (noch im selben Tick) ungeschützt: Angreifen/Spionieren und Angegriffen-/Ausspioniertwerden sind ab sofort möglich (Punktekorridor und Cooldown gelten wie immer).
- **Endgültig:** keine Aktion zum Wiedereinschalten. Deshalb in der UI zweistufig (Knopf → Warnhinweis mit „Ja, endgültig beenden“ / „Abbrechen“), wie beim Löschen des Kontos.
- **Ablehnung:** ohne aktiven Schutz `NOT_PROTECTED` (neuer Grund in `reasons.ts`, Texte DE/EN).
- **Ereignis** `PROTECTION_ENDED` nur für das eigene Imperium (andere sehen den Statuswechsel in Galaxie/Rangliste ohnehin).
- **Ort des Knopfs:** Galaxie, Panel „Erreichbare Ziele“, unter dem Hinweis auf den eigenen Schutz – dort, wo man merkt, dass der Schutz einen bremst.
- **KI** nutzt die Aktion nicht (keine Balancing-Änderung). Keine neuen Konstanten nötig.
- **Protokoll 10** (neue Aktion; ein alter Server würde sie als unbekannt ablehnen). Spielstand-Version unverändert (kein neues Feld).
- **Phasennummer:** als Phase 30 eingeschoben; „Große Zahlen abkürzen“ wird Phase 31, Premium Phase 32.

## Arbeitspakete
- [x] AP1 – game-core: Aktion, Prüfung, Anwendung, Ereignis, `parseAction`, Protokoll 10; Tests (`endProtection.test.ts`)
- [x] AP2 – Web: Knopf mit Rückfrage in der Galaxie, Ereignistext, Ablehnungsgrund, Hilfe; Spielanleitung (`docs/gameplay*.md`)
- [x] AP3 – Browser-Tests (Desktop in `game.spec.ts`, Smartphone in `mobile.spec.ts`), Screenshots geprüft
- [x] AP4 – Version 0.30.0, CHANGELOG, Neuigkeiten, Plan

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-06 | AP1 game-core | ✅ | ✅ `endProtection.test.ts` 9 |
| 2026-12-06 | AP2/AP3 Web, Browser-Tests (Desktop + 4 Smartphone-Breiten), Screenshots geprüft | ✅ | ✅ |
| 2026-12-06 | AP4 Version, Changelog, Neuigkeiten; komplette Prüfung | ✅ | ✅ game-core 369, Server 119, Web 183, e2e 109, Build ✅ |

## Implementierungsnotizen
- `validateInContext` prüft mit `isNewbieProtected(ctx, actor)`, daher gilt dieselbe Regel auf dem Server (voller Stand) und im Client (`validateActionInView`).
- UI-Komponente `EndProtection` in `views/Galaxy.tsx`; der Bestätigungsknopf ist ein `ActionButton`, also deaktiviert mit Grund, falls der Schutz inzwischen abgelaufen ist.

## Offene Punkte
- Nach dem Update Server neu starten und Web neu veröffentlichen (Protokoll 10).
