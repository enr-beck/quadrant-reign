/**
 * Aufträge: eine feste Kette mit Belohnungen. Die ersten TUTORIAL_MISSION_COUNT führen als
 * Tutorial durch das Spiel. Erfüllte Aufträge werden am Ende jedes Ticks gutgeschrieben.
 */
import { getDefensePower } from './combat';
import { MISSIONS, RESEARCH, RESEARCH_IDS, SHIP_TYPE_IDS, SHIPS, STARTING_BUILDINGS, STARTING_QUADRANTS } from './constants';
import { floorSafe } from './math';
import type { EventEntry } from './events';
import { updateEmpire } from './state';
import type { Empire, EmpireId, GameState, MissionDef, MissionGoal } from './types';

export interface MissionProgress {
  current: number;
  target: number;
  done: boolean;
}

/** Aktueller Auftrag des Imperiums; null, wenn alle erledigt sind. */
export function getCurrentMission(empire: Empire): MissionDef | null {
  return MISSIONS[empire.missionIndex] ?? null;
}

function countShipsOfKind(empire: Empire, kind: 'combat' | 'spy'): number {
  let total = 0;
  const add = (ships: Empire['ships']) => {
    for (const id of SHIP_TYPE_IDS) if (SHIPS[id].kind === kind) total += ships[id] ?? 0;
  };
  add(empire.ships);
  for (const fleet of empire.fleets) add(fleet.ships);
  return total;
}

/** Fortschritt eines Ziels; current ist auf target gedeckelt. */
export function getMissionProgress(empire: Empire, goal: MissionGoal): MissionProgress {
  let current: number;
  let target: number;
  switch (goal.type) {
    case 'buildings': {
      const start = goal.beyondStart ? STARTING_BUILDINGS[goal.building] : 0;
      [current, target] = [Math.max(0, empire.buildings[goal.building] - start), goal.count];
      break;
    }
    case 'quadrants': {
      const start = goal.beyondStart ? STARTING_QUADRANTS : 0;
      [current, target] = [Math.max(0, empire.quadrants - start), goal.count];
      break;
    }
    case 'ships':
      [current, target] = [countShipsOfKind(empire, goal.kind), goal.count];
      break;
    case 'researchLevels':
      [current, target] = [RESEARCH_IDS.reduce((sum, r) => sum + empire.research[r], 0), goal.count];
      break;
    case 'researchTier':
      [current, target] = [RESEARCH_IDS.some((r) => RESEARCH[r].tier === goal.tier && empire.research[r] > 0) ? 1 : 0, 1];
      break;
    case 'spyMissions':
      [current, target] = [empire.stats.spyMissions, goal.count];
      break;
    case 'attacks':
      [current, target] = [empire.stats.attacks, goal.count];
      break;
    case 'research':
      [current, target] = [empire.research[goal.research], goal.level];
      break;
    case 'defensePower':
      [current, target] = [floorSafe(getDefensePower(empire)), goal.power];
      break;
    case 'queued':
      [current, target] = [empire.stats.queued, goal.count];
      break;
    case 'trades':
      [current, target] = [empire.stats.trades, goal.count];
      break;
  }
  return { current: Math.min(current, target), target, done: current >= target };
}

/**
 * Schreibt alle erfüllten Aufträge des Imperiums gut (auch mehrere hintereinander) und
 * sammelt je Auftrag ein MISSION_COMPLETED-Ereignis. Aufträge gelten nur für Spieler: Sie sind
 * zugleich das Tutorial, und Belohnungen für KI-Imperien würden deren Balancing verschieben.
 */
export function completeMissions(state: GameState, id: EmpireId, pending: EventEntry[]): GameState {
  if (state.empires[id]!.isAI) return state;
  let next = state;
  for (;;) {
    const empire = next.empires[id]!;
    const mission = getCurrentMission(empire);
    if (!mission || !getMissionProgress(empire, mission.goal).done) return next;
    next = updateEmpire(next, id, (e) => ({
      ...e,
      missionIndex: e.missionIndex + 1,
      resources: {
        credits: e.resources.credits + mission.reward.credits,
        titanium: e.resources.titanium + mission.reward.titanium,
      },
    }));
    pending.push({ empireId: id, payload: { type: 'MISSION_COMPLETED', mission: mission.id, reward: mission.reward } });
  }
}
