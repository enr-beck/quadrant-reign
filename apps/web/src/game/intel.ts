import {
  getDefensePower,
  getEmpireEvents,
  getSpyDefensePower,
  type Empire,
  type EmpireId,
  type GameState,
  type SpyIntel,
} from '@star-attack/game-core';

export interface KnownIntel {
  tick: number;
  intel: SpyIntel;
}

/** Letzter erfolgreicher Aufklärungsbericht des Spielers über ein Ziel (oder null). */
export function latestIntel(state: GameState, playerId: EmpireId, targetId: EmpireId): KnownIntel | null {
  const events = getEmpireEvents(state, playerId);
  for (let i = events.length - 1; i >= 0; i--) {
    const ev = events[i]!;
    if (ev.type === 'SPY_REPORT' && ev.report.targetId === targetId && ev.report.intel) {
      return { tick: ev.tick, intel: ev.report.intel };
    }
  }
  return null;
}

/**
 * Sicht auf ein Ziel, wie sie der Aufklärungsbericht beschreibt: öffentliche Felder (Rasse)
 * vom Ziel, alles andere aus dem Bericht. Damit werden die Kernformeln wiederverwendet.
 */
function asSeen(target: Empire, known: KnownIntel): Empire {
  return {
    ...target,
    resources: known.intel.resources,
    quadrants: known.intel.quadrants,
    buildings: known.intel.buildings,
    ships: known.intel.ships,
    research: known.intel.research,
    fleets: [],
  };
}

/** Geschätzte Verteidigungskraft laut Aufklärungsbericht (ohne Zufallsschwankung). */
export function estimateDefense(target: Empire, known: KnownIntel): number {
  return getDefensePower(asSeen(target, known));
}

/** Geschätzte Spionageabwehr laut Aufklärungsbericht. */
export function estimateSpyDefense(target: Empire, known: KnownIntel): number {
  return getSpyDefensePower(asSeen(target, known));
}
