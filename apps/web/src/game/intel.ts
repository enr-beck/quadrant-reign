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

/** Was der Spieler über die Quadrantenzahl eines Imperiums weiß. */
export type QuadrantKnowledge =
  | { kind: 'own'; quadrants: number }
  | { kind: 'spied'; quadrants: number; tick: number; age: number }
  | { kind: 'unknown' };

/**
 * Quadrantenzahlen aller Imperien aus Sicht des Spielers: die eigene genau, fremde aus dem letzten
 * erfolgreichen Aufklärungsbericht (Ereignisse oder gespeicherter Wissensstand) (mit dessen Alter in Ticks), sonst unbekannt.
 */
export function knownQuadrants(view: PlayerView): (id: EmpireId) => QuadrantKnowledge {
  const latest = new Map<EmpireId, KnownIntel>();
  for (let i = view.events.length - 1; i >= 0; i--) {
    const ev = view.events[i]!;
    if (ev.type !== 'SPY_REPORT' || !ev.report.intel || latest.has(ev.report.targetId)) continue;
    latest.set(ev.report.targetId, { tick: ev.tick, intel: ev.report.intel });
  }
  // Gespeicherter Wissensstand (Phase 63) bleibt auch, wenn der Bericht aus den Ereignissen gefallen ist (Phase 66)
  for (const [id, known] of Object.entries(view.self.knownIntel ?? {})) {
    if (known && (latest.get(id)?.tick ?? -1) < known.tick) latest.set(id, known);
  }
  return (id) => {
    if (id === view.playerId) return { kind: 'own', quadrants: view.self.quadrants };
    const known = latest.get(id);
    if (!known) return { kind: 'unknown' };
    return { kind: 'spied', quadrants: known.intel.quadrants, tick: known.tick, age: Math.max(0, view.tick - known.tick) };
  };
}
