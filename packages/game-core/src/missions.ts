/**
 * Aufträge mit Belohnungen. Jeder Auftrag erscheint, sobald seine Voraussetzungen erfüllt sind (Phase 56), mehrere können
 * gleichzeitig aktiv sein. Die ersten TUTORIAL_MISSION_COUNT bilden als Tutorial eine Kette. Freischalten und Gutschrift
 * passieren am Ende jedes Ticks.
 */
import { addResources } from './resources';
import { getDefensePower } from './combat';
import { getSpyDefensePower } from './espionage';
import { FIRST_STEPS, MISSIONS, RESEARCH, RESEARCH_IDS, SHIPS, STARTING_BUILDINGS, STARTING_QUADRANTS } from './constants';
import { floorSafe } from './math';
import type { EventEntry } from './events';
import { sumShips } from './ships';
import { isLateJoiner } from './idle';
import { updateEmpire } from './state';
import type { Empire, EmpireId, FirstStepId, GameState, MissionDef, MissionGoal, MissionId } from './types';

export interface MissionProgress {
  current: number;
  target: number;
  done: boolean;
}

const MISSION_BY_ID = new Map<MissionId, MissionDef>(MISSIONS.map((m) => [m.id, m]));

export function getMission(id: MissionId): MissionDef {
  return MISSION_BY_ID.get(id)!;
}

/**
 * Aufträge, die das Imperium bekommen kann oder bekommen hat (Phase 160): alle außer denen nur für Späteinsteiger, wenn es
 * keiner ist. Grundlage für „n von m erledigt“.
 */
export function getAvailableMissions(empire: Empire): MissionDef[] {
  return MISSIONS.filter(
    (m) => !m.requires?.lateJoin || isLateJoiner(empire) || empire.missionsDone.includes(m.id) || empire.missionsActive.includes(m.id),
  );
}

/** Aktive Aufträge des Imperiums in der Reihenfolge ihrer Freischaltung. */
export function getActiveMissions(empire: Empire): MissionDef[] {
  return empire.missionsActive.map(getMission);
}

/** Sind die Voraussetzungen des Auftrags erfüllt? (Ob er schon aktiv oder erledigt ist, prüft das nicht.) */
export function isMissionUnlocked(empire: Empire, mission: MissionDef): boolean {
  const req = mission.requires;
  if (!req) return true;
  return (
    (!req.lateJoin || isLateJoiner(empire)) &&
    (req.missions ?? []).every((id) => empire.missionsDone.includes(id)) &&
    (req.conditions ?? []).every((goal) => getMissionProgress(empire, goal).done)
  );
}

/** Aufträge, die jetzt neu freigeschaltet würden (weder aktiv noch erledigt, Voraussetzungen erfüllt), in MISSIONS-Reihenfolge. */
export function getNewlyUnlockedMissions(empire: Empire): MissionId[] {
  return MISSIONS.filter(
    (m) => !empire.missionsDone.includes(m.id) && !empire.missionsActive.includes(m.id) && isMissionUnlocked(empire, m),
  ).map((m) => m.id);
}

/** Schaltet frei, was freigeschaltet werden kann (ohne Gutschrift und ohne Ereignisse), etwa nach einer Migration. */
export function withUnlockedMissions(empire: Empire): Empire {
  const unlocked = getNewlyUnlockedMissions(empire);
  return unlocked.length === 0 ? empire : { ...empire, missionsActive: [...empire.missionsActive, ...unlocked] };
}

function countShipsOfKind(empire: Empire, kind: 'combat' | 'spy'): number {
  const ofKind = (ships: Empire['ships']) => sumShips(ships, (id) => (SHIPS[id].kind === kind ? 1 : 0));
  let total = ofKind(empire.ships);
  for (const fleet of empire.fleets) total += ofKind(fleet.ships);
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
    case 'defensePerQuadrant':
      [current, target] = [floorSafe(getDefensePower(empire)), Math.ceil(empire.quadrants * goal.power)];
      break;
    case 'spyDefensePower':
      [current, target] = [floorSafe(getSpyDefensePower(empire)), goal.power];
      break;
    case 'researchMaxLevel':
      [current, target] = [Math.max(...RESEARCH_IDS.map((r) => empire.research[r])), goal.level];
      break;
    case 'defensesWon':
      [current, target] = [empire.stats.defensesWon, goal.count];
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
 * Checkliste „Erste Schritte“ (0.90.0): je Schritt, ob er erledigt ist. Ein Auftrag zählt als erledigt, wenn er gutgeschrieben
 * ist oder sein Ziel gerade erfüllt ist (z. B. Schiffe gebaut, bevor der Auftrag erschienen ist).
 */
export function getFirstSteps(empire: Empire): { id: FirstStepId; done: boolean }[] {
  const missionDone = (id: MissionId) => empire.missionsDone.includes(id) || getMissionProgress(empire, getMission(id).goal).done;
  return FIRST_STEPS.map((step) => ({ id: step.id, done: step.missions.every(missionDone) }));
}

/**
 * Schaltet Aufträge frei und schreibt alle erfüllten gut, so lange, bis sich nichts mehr ändert (ein erledigter Auftrag kann
 * den nächsten freischalten, der schon erfüllt ist). Sammelt je Gutschrift ein MISSION_COMPLETED- und je neuem, noch offenem
 * Auftrag ein MISSION_UNLOCKED-Ereignis. Aufträge gelten nur für Spieler: Sie sind zugleich das Tutorial, und Belohnungen für
 * KI-Imperien würden deren Balancing verschieben.
 */
export function completeMissions(state: GameState, id: EmpireId, pending: EventEntry[]): GameState {
  if (state.empires[id]!.isAI) return state;
  let next = state;
  const unlocked: MissionId[] = [];
  for (;;) {
    const empire = withUnlockedMissions(next.empires[id]!);
    unlocked.push(...empire.missionsActive.filter((m) => !next.empires[id]!.missionsActive.includes(m)));
    const finished = getActiveMissions(empire).filter((m) => getMissionProgress(empire, m.goal).done);
    if (finished.length === 0) {
      next = empire === next.empires[id] ? next : updateEmpire(next, id, () => empire);
      break;
    }
    const reward = finished.reduce(
      (sum, m) => ({ credits: sum.credits + m.reward.credits, titanium: sum.titanium + m.reward.titanium }),
      { credits: 0, titanium: 0 },
    );
    const finishedIds = finished.map((m) => m.id);
    next = updateEmpire(next, id, () => ({
      ...empire,
      missionsDone: [...empire.missionsDone, ...finishedIds],
      missionsActive: empire.missionsActive.filter((m) => !finishedIds.includes(m)),
      resources: addResources(empire.resources, reward),
    }));
    for (const m of finished) pending.push({ empireId: id, payload: { type: 'MISSION_COMPLETED', mission: m.id, reward: m.reward } });
  }
  // Nur melden, was nach diesem Tick noch offen ist (sofort Erfülltes meldet schon MISSION_COMPLETED)
  const active = next.empires[id]!.missionsActive;
  for (const m of unlocked) if (active.includes(m)) pending.push({ empireId: id, payload: { type: 'MISSION_UNLOCKED', mission: m } });
  return next;
}
