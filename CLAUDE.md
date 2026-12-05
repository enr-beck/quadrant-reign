# CLAUDE.md

## Projektübersicht
Tick-basiertes Weltraum-Strategie-Browsergame in TypeScript (inspiriert von klassischen Browsergames der frühen 2000er wie *Star Attack*, jedoch mit eigenen Namen, Texten und Assets).
Den vollständigen Fahrplan und alle Spielmechaniken findest du in `plan.md`.

## Architektur & Strikte Grenzen
- **`packages/game-core` (Reine Simulation):**
  - Enthält den gesamten deterministischen Spielkern: `GameState`, `PlayerAction`, `validateAction()`, `applyAction()`, `advanceTick()`, Kampf-, Spionage- und KI-Logik.
  - **STRIKTES VERBOT:** Keine Imports aus React, DOM-APIs (`window`, `document`, `localStorage`), Node-APIs oder Netzwerkbibliotheken.
  - **Determinismus:** Verwende im Kern niemals `Math.random()`. Alle Zufallswerte müssen über den Seeded-PRNG aus `GameState` laufen, damit Simulationen reproduzierbar und testbar bleiben.
  - **Immutability:** `applyAction()` und `advanceTick()` mutieren den eingehenden `GameState` nicht direkt, sondern geben einen neuen serialisierbaren State zurück.
- **`apps/web` (React + Vite Frontend):**
  - Darf aus `packages/game-core` importieren, enthält aber selbst **keine** Spielregeln, Formeln oder Balancing-Werte.
  - Persistenz (`localStorage`), Tick-Timer und UI-State gehören ausschließlich in `apps/web`.
- **`apps/server` (Spätere Multiplayer-/WebSocket-Phase):**
  - Nutzt exakt dieselben Funktionen (`validateAction`, `applyAction`, `advanceTick`) aus `packages/game-core`.

## Code-Konventionen
- **TypeScript:** `strict: true`, kein `any` ohne explizite Begründung.
- **Zentrales Balancing:** Alle Kosten, Bauzeiten, Produktionsraten, Rassenboni und Formelfaktoren gehören in `packages/game-core/src/constants.ts` – keine Magic Numbers in Reducer-, Tick- oder UI-Dateien.
- **Validierung:** Jede Spieleraktion muss zuerst `validateAction(state, action)` durchlaufen (liefert `{ ok: true } | { ok: false, reason: string }`), bevor `applyAction()` den State ändert.

## Verifikation & Arbeitsweise
1. **Phasen einhalten:** Arbeite phasenweise gemäß `plan.md`. Beginne keine Backend-/WebSocket- oder Auth-Implementierung, bevor Phase 1–3 lokal stabil und getestet sind.
2. **Pflicht-Checks nach jeder Änderung:**
   - Typecheck ausführen (`npm run typecheck` bzw. `tsc --noEmit`)
   - Unit-Tests ausführen (`npm test` / `vitest run`)
3. **Neue Regel = Neuer Test:** Jede neue Spielmechanik in `packages/game-core` (Ressourcen, Boni, Bauschleifen, Kampf, Spionage, Schutzregeln) benötigt passende Vitest-Unit-Tests.
4. **Kleine Schritte:** Halte Änderungen fokussiert, erkläre kurz den Plan vor größeren Umbauten und halte `plan.md` bei abgeschlossenen Meilensteinen aktuell.