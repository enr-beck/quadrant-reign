import {
  createEmpire,
  getDefensePower,
  getSpyDefensePower,
  type Empire,
  type EmpireId,
  type IntelSnapshot,
  type PlayerView,
  type PublicEmpire,
  type SpyIntel,
} from '@quadrant-reign/game-core';

export interface KnownIntel {
  tick: number;
  intel: SpyIntel;
}

/** Letzter erfolgreicher Aufklärungsbericht des Spielers über ein Ziel (oder null). */
export function latestIntel(view: PlayerView, targetId: EmpireId): KnownIntel | null {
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
 * Das Ziel, wie es der Aufklärungsbericht beschreibt: öffentliche Felder (Name, Rasse)
 * aus der Spielersicht, alles andere aus dem Bericht. Damit werden die Kernformeln wiederverwendet.
 */
function asSeen(target: PublicEmpire, known: KnownIntel): Empire {
  return {
    ...createEmpire(target.id, { name: target.name, race: target.race, isAI: target.isAI }),
    resources: known.intel.resources,
    quadrants: known.intel.quadrants,
    buildings: known.intel.buildings,
    ships: known.intel.ships,
    research: known.intel.research,
    protectedUntilTick: target.protectedUntilTick,
  };
}

/** Geschätzte Verteidigungskraft laut Aufklärungsbericht (ohne Zufallsschwankung). */
export function estimateDefense(target: PublicEmpire, known: KnownIntel): number {
  return getDefensePower(asSeen(target, known));
}

/** Geschätzte Spionageabwehr laut Aufklärungsbericht. */
export function estimateSpyDefense(target: PublicEmpire, known: KnownIntel): number {
  return getSpyDefensePower(asSeen(target, known));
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
