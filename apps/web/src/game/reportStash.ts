/**
 * Übergabe eines archivierten Aufklärungsberichts an den Kampfrechner (Phase 66; nur UI-Zustand im Speicher).
 * Der Rechner liest Berichte sonst aus den Ereignissen der Spielersicht; ältere aus dem Archiv des Servers stehen dort
 * nicht mehr. „Berichte“ legt den Bericht hier ab und öffnet `#calculator/<Ereignis-ID>`.
 */
import type { ReconReport } from './intel';

/** So viele Berichte merkt sich die Übergabe (die zuletzt geöffneten). */
const KEPT = 20;

let stash: ReconReport[] = [];

export function stashReconReport(report: ReconReport): void {
  stash = [...stash.filter((r) => r.eventId !== report.eventId), report].slice(-KEPT);
}

export function findStashedReport(eventId: number): ReconReport | undefined {
  return stash.find((r) => r.eventId === eventId);
}
