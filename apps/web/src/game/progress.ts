import type { QueuedOrder } from '@quadrant-reign/game-core';
/** Ein laufender Auftrag (Bau, Schiffsbau, Forschung) für die Anzeige „In Arbeit“. */
export interface WorkItem {
  key: string;
  label: string;
  ticksLeft: number;
  /** Gesamtdauer des Auftrags in Ticks, für den Fortschrittsbalken */
  totalTicks: number;
  /** Phase 111: laufender Auftrag, der sich abbrechen lässt (CANCEL_RUNNING) */
  cancel?: { order: QueuedOrder; index: number };
}

/** Nach Restdauer sortiert: was zuerst fertig wird, steht oben. */
export function sortWork(items: readonly WorkItem[]): WorkItem[] {
  return [...items].sort((a, b) => a.ticksLeft - b.ticksLeft || a.label.localeCompare(b.label));
}

/** Bereits vergangene Ticks eines Auftrags (nie negativ, nie über der Gesamtdauer). */
export function workDone(item: WorkItem): number {
  return Math.min(item.totalTicks, Math.max(0, item.totalTicks - item.ticksLeft));
}

/**
 * Voraussichtlicher Zeitpunkt (ms), zu dem ein Auftrag online fertig wird:
 * der nächste Server-Tick erledigt einen Tick, jeder weitere kommt nach dem Tick-Abstand.
 * null ohne bekannten Tick-Zeitpunkt.
 */
export function finishEstimate(ticksLeft: number, nextTickAt: number | null, tickIntervalMs: number): number | null {
  if (nextTickAt === null || tickIntervalMs <= 0 || ticksLeft < 1) return null;
  return nextTickAt + (ticksLeft - 1) * tickIntervalMs;
}

/**
 * Ungefährer Zeitpunkt (ms) eines vergangenen Ticks online (Phase 122, „Letzte Ereignisse“): der zuletzt
 * verarbeitete Tick lag einen Tick-Abstand vor dem nächsten. Bei geänderter Tickdauer nur eine Schätzung.
 */
export function tickTimeEstimate(tick: number, currentTick: number, nextTickAt: number | null, tickIntervalMs: number): number | null {
  if (nextTickAt === null || tickIntervalMs <= 0 || tick > currentTick) return null;
  return nextTickAt - (currentTick - tick + 1) * tickIntervalMs;
}
