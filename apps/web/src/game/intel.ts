import {
  estimateDefenseFromIntel,
  estimateSpyDefenseFromIntel,
  getIntelLevel,
  type EmpireId,
  type IntelSnapshot,
  type KnownIntel,
  type PlayerView,
  type PublicEmpire,
} from '@quadrant-reign/game-core';

export type { KnownIntel };

/**
 * Letzter erfolgreicher Aufklärungsbericht des Spielers über ein Ziel (oder null): aus dem eigenen Wissensstand
 * (Phase 63), sonst – für Spielstände davor – aus den Ereignissen.
 */
export function latestIntel(view: PlayerView, targetId: EmpireId): KnownIntel | null {
  const known = view.self.knownIntel?.[targetId];
  if (known) return known;
  const events = view.events;
  for (let i = events.length - 1; i >= 0; i--) {
    const ev = events[i]!;
    if (ev.type === 'SPY_REPORT' && ev.report.targetId === targetId && ev.report.intel) {
      return { tick: ev.tick, intel: ev.report.intel };
    }
  }
  return null;
}

/**
 * Geschätzte Verteidigungskraft laut Aufklärungsbericht (ohne Zufallsschwankung; Formeln aus game-core).
 * Nicht aufgeklärte Schiffe und Forschung zählen als 0 – dann ist der Wert eine Untergrenze (isLowerBound).
 */
export function estimateDefense(target: PublicEmpire, known: KnownIntel): number {
  return estimateDefenseFromIntel(target, known);
}

/** Geschätzte Spionageabwehr laut Aufklärungsbericht (ebenso eine Untergrenze, wenn etwas fehlt). */
export function estimateSpyDefense(target: PublicEmpire, known: KnownIntel): number {
  return estimateSpyDefenseFromIntel(target, known);
}

/** Fehlen im Bericht Schiffe oder Forschung (Phase 63), sind die Schätzungen nur Untergrenzen. */
export function isLowerBound(known: KnownIntel): boolean {
  return getIntelLevel(known.intel) !== 'full';
}

/** Ein erfolgreicher eigener Aufklärungsbericht mit allem, was der Kampfrechner braucht. */
export interface ReconReport {
  eventId: number;
  tick: number;
  targetId: EmpireId;
  snapshot: IntelSnapshot;
}

/**
 * Erfolgreiche Aufklärungsberichte des Spielers, neueste zuerst. Die Rasse kommt aus der Spielersicht;
 * Berichte über Imperien, die es nicht mehr gibt, fehlen.
 */
export function reconReports(view: PlayerView): ReconReport[] {
  const result: ReconReport[] = [];
  for (let i = view.events.length - 1; i >= 0; i--) {
    const ev = view.events[i]!;
    if (ev.type !== 'SPY_REPORT' || !ev.report.intel) continue;
    const target = view.empires[ev.report.targetId];
    if (!target) continue;
    result.push({
      eventId: ev.id,
      tick: ev.tick,
      targetId: target.id,
      snapshot: { ...ev.report.intel, race: target.race, tick: ev.tick, targetId: target.id },
    });
  }
  return result;
}
