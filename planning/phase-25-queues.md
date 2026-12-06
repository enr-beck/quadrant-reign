# Phase 25: Warteschlangen für Bau, Schiffe, Quadranten und Forschung

> Übersicht: [plan.md](plan.md) · Stand: ✅ abgeschlossen (0.25.0)

## Ziel & Scope
Spieler planen Aufträge voraus, statt auf den richtigen Moment zu warten. Jede Warteschlange startet ihre Einträge der Reihe nach, sobald Ressourcen und Platz reichen. Kosten, Bauzeiten und Voraussetzungen bleiben gleich; die Warteschlange spart nur Klicks und Wartezeit vor dem Bildschirm.

**In dieser Phase:**
- Vier Warteschlangen je Imperium: Einrichtungen, Schiffe, Quadranten (Annexion), Forschung. Jede hält höchstens 10 Einträge.
- Einreihen, Entfernen, Verschieben (nach oben/unten).
- Für alle Spieler, online und im Einzelspiel.

**Nicht in dieser Phase:** Beschränkung auf Premium (kommt mit Phase 27; der Server prüft dann vor `QUEUE_ADD`, game-core bleibt gleich), Warteschlangen für die KI, Reservieren von Ressourcen.

## Entscheidungen (mit dem User abgestimmt am 2026-12-06)
- **Vier getrennte Warteschlangen** (Einrichtungen, Schiffe, Quadranten, Forschung) mit je höchstens `QUEUE_MAX_ENTRIES = 10` Einträgen (`constants.ts`). Ein Eintrag hat eine Anzahl (z. B. 20 Minen); die Forschung je Eintrag eine Stufe.
- **Strikt der Reihe nach:** Nur der erste Eintrag einer Warteschlange kann starten. Ist er nicht startbar, warten alle dahinter. Reichen die Ressourcen, starten in einem Tick auch mehrere Einträge nacheinander.
- **Bedienung:** Einträge entfernen und um eine Position nach oben/unten verschieben.
- **Bezahlt wird beim Start**, nicht beim Einreihen. Nichts wird reserviert; „Bauen“ von Hand bleibt möglich und kann der Warteschlange Ressourcen wegnehmen.
- **Zeitpunkt:** Warteschlangen werden am Ende jedes Ticks abgearbeitet (nach Produktion, Fertigstellungen, Flotten und Aufträgen). Ein eingereihter Eintrag startet also frühestens mit dem nächsten Tick. Reihenfolge zwischen den Warteschlangen: Quadranten → Einrichtungen → Schiffe → Forschung (neue Quadranten stehen den Einrichtungen sofort zur Verfügung).
- **Warten oder Verwerfen:** Fehlen Credits, Titanium, freie Quadranten oder Schiffskapazität oder läuft schon eine Forschung, wartet der Eintrag. Kann er nie mehr starten (Forschung auf Höchststufe oder Voraussetzung fehlt, z. B. nach Entfernen oder Verschieben eines vorherigen Eintrags), wird er verworfen; der Spieler sieht ein Ereignis mit Grund.
- **Prüfung beim Einreihen:** gültige ID, eigene Rasse bei Schiffen, positive ganze Anzahl, Platz in der Warteschlange. Forschung: Höchststufe und Voraussetzungen gegen die geplanten Stufen (erreicht + laufend + davor eingereiht).
- **Einträge haben IDs** (`nextQueueEntryId` je Imperium), damit Entfernen und Verschieben online nicht den falschen Eintrag treffen, wenn zwischendurch ein Tick einen Eintrag gestartet hat.
- **Spielstand Version 9:** leere Warteschlangen für bestehende Imperien. **Protokoll 6** (neue Aktionen).

## Arbeitspakete
- [x] AP1 – game-core: Typen, Konstante, Aktionen `QUEUE_ADD` / `QUEUE_REMOVE` / `QUEUE_MOVE` mit Validierung, Abarbeitung im Tick, Ereignisse `QUEUE_STARTED` / `QUEUE_DROPPED`, Migration 8 → 9; Tests
- [x] AP2 – Protokoll 6: Aktionen parsen; Tests
- [x] AP3 – Web: Warteschlangen-Liste (Bauen, Werft, Forschung, Quadranten), Knopf „Einreihen“, Grund für den wartenden ersten Eintrag, Ereignistexte, Gründe, Hilfe; Render-Tests
- [x] AP4 – Browser-Tests (Desktop + Smartphone), Screenshots
- [x] AP5 – Version 0.25.0, Changelog, Neuigkeiten, Spielanleitung, Plan (README unverändert)

## Statuslog
| Datum | Schritt | Typecheck | Tests |
|---|---|---|---|
| 2026-12-06 | AP1/AP2 game-core: Warteschlangen, Tick, Migration, Protokoll 6 | ✅ | ✅ game-core 340 (davon 22 in `queues.test.ts`) |
| 2026-12-06 | AP3/AP4 Web: `QueuePanel`, „Einreihen“, Ereignisse, Hilfe; Render- und Browser-Tests | ✅ | ✅ Server 81, Web 159; e2e 90 (Desktop, Pixel 7, iPhone 13); Build ✅ |
| 2026-12-06 | AP5 Version 0.25.0, Changelog, Neuigkeiten, Spielanleitung | ✅ | ✅ alle |

## Implementierungsnotizen
- **Datenmodell:** `Empire.queues: Record<QueueKind, QueueEntry[]>` (`building`, `ship`, `annex`, `research`), `QueueEntry = QueuedOrder & { id }`, `Empire.nextQueueEntryId`.
- **Regeln** in `game-core/src/queues.ts`: `checkQueueAdd` / `checkQueueRemove` / `checkQueueMove`, `getPlannedResearchLevels` und `getResearchQueueLevels` (Zielstufe je Eintrag, auch für die Anzeige), `queuedOrderAction` (Eintrag → `BUILD` / `BUILD_SHIPS` / `ANNEX_QUADRANTS` / `START_RESEARCH`), `isQueueWaitingReason`.
- **Abarbeitung** (`processQueues` in `tick.ts`) nach Aufträgen und Flotten, mit denselben `validateAction`/`applyAction` wie ein direkter Auftrag – keine doppelten Regeln. Die Ereignisse des Ticks werden vorher angehängt; der Verlaufs-Messpunkt kommt danach und enthält die Ausgaben.
- **Ereignisse:** `QUEUE_STARTED` (nicht für Quadranten, die melden `QUADRANTS_ANNEXED` mit Kosten), `QUEUE_DROPPED` mit Grund.
- **Web:** `components/QueuePanel.tsx` (Liste mit ↑ ↓ ✕, zugängliche Namen „… nach oben/unten/entfernen“, Status des ersten Eintrags per `game.check`); `ActionButton` hat `label` und `className` bekommen. Hilfe-Thema „Warteschlangen“.
- Die KI nutzt keine Warteschlangen.

## Offene Punkte
- Nach dem Update: Server neu starten (Protokoll 6, Spielstand wird beim Laden auf Version 9 angehoben) und Web neu veröffentlichen.
- Phase 28 (Premium): entscheiden, ob Nicht-Premium-Spieler eine kleinere Warteschlange (z. B. 1–2 Einträge) behalten.
