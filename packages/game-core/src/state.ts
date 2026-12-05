import {
  RESEARCH_IDS,
  NEWBIE_PROTECTION_TICKS,
  STARTING_BUILDINGS,
  STARTING_CREDITS,
  STARTING_QUADRANTS,
  STARTING_TITANIUM,
  STATE_VERSION,
} from './constants';
import { createRng } from './rng';
import type { Empire, EmpireId, GameState, RaceId, ResearchId } from './types';

export interface PlayerSetup {
  name: string;
  race: RaceId;
  isAI: boolean;
}

export interface GameSetup {
  seed: number;
  players: PlayerSetup[];
}

/** Erzeugt die ID des n-ten Imperiums (0-basiert), z. B. "empire-01". */
export function empireIdForIndex(index: number): EmpireId {
  return `empire-${String(index + 1).padStart(2, '0')}`;
}

export function createEmpire(id: EmpireId, setup: PlayerSetup): Empire {
  const research = {} as Record<ResearchId, number>;
  for (const r of RESEARCH_IDS) research[r] = 0;
  return {
    id,
    name: setup.name,
    race: setup.race,
    isAI: setup.isAI,
    resources: { credits: STARTING_CREDITS, titanium: STARTING_TITANIUM },
    quadrants: STARTING_QUADRANTS,
    buildings: { ...STARTING_BUILDINGS },
    ships: {},
    research,
    buildQueue: [],
    shipQueue: [],
    activeResearch: null,
    fleets: [],
    protectedUntilTick: NEWBIE_PROTECTION_TICKS,
    lastAttackTickByTarget: {},
    spyActionsUsed: 0,
  };
}

export function createInitialState(setup: GameSetup): GameState {
  if (setup.players.length === 0) {
    throw new Error('createInitialState: mindestens ein Spieler erforderlich');
  }
  const empires: Record<EmpireId, Empire> = {};
  setup.players.forEach((player, index) => {
    const id = empireIdForIndex(index);
    empires[id] = createEmpire(id, player);
  });
  return {
    version: STATE_VERSION,
    tick: 0,
    rng: createRng(setup.seed),
    empires,
    events: [],
    nextEventId: 1,
    nextFleetId: 1,
  };
}

/**
 * Fügt einer laufenden Partie ein neues Imperium hinzu (Beitritt im Multiplayer).
 * Der Anfängerschutz gilt ab dem aktuellen Tick.
 */
export function addEmpire(state: GameState, setup: PlayerSetup): { state: GameState; empireId: EmpireId } {
  let index = Object.keys(state.empires).length;
  while (Object.prototype.hasOwnProperty.call(state.empires, empireIdForIndex(index))) index++;
  const empireId = empireIdForIndex(index);
  const empire = { ...createEmpire(empireId, setup), protectedUntilTick: state.tick + NEWBIE_PROTECTION_TICKS };
  return { state: { ...state, empires: { ...state.empires, [empireId]: empire } }, empireId };
}

/** Sortierte Imperiums-IDs für eine deterministische Verarbeitungsreihenfolge. */
export function getSortedEmpireIds(state: GameState): EmpireId[] {
  return Object.keys(state.empires).sort();
}

/** Gibt einen neuen State zurück, in dem das Imperium durch `update(empire)` ersetzt ist. */
export function updateEmpire(
  state: GameState,
  empireId: EmpireId,
  update: (empire: Empire) => Empire,
): GameState {
  const empire = state.empires[empireId];
  if (!empire) throw new Error(`updateEmpire: unbekanntes Imperium ${empireId}`);
  return { ...state, empires: { ...state.empires, [empireId]: update(empire) } };
}

/**
 * Hebt einen gelesenen Spielstand auf STATE_VERSION an (z. B. aus localStorage oder Serverdatei).
 * Gibt null zurück, wenn die Version unbekannt ist. Prüft nicht die übrige Struktur.
 * - 2 → 3: neue Forschungen (Forschungsbaum) mit Stufe 0 ergänzen
 */
export function migrateState(state: { version?: unknown; empires?: unknown }): GameState | null {
  if (state.version === STATE_VERSION) return state as GameState;
  if (state.version !== 2 || typeof state.empires !== 'object' || state.empires === null) return null;
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, empire] of Object.entries(state.empires as Record<EmpireId, Empire>)) {
    const research = { ...empire.research };
    for (const r of RESEARCH_IDS) research[r] ??= 0;
    empires[id] = { ...empire, research };
  }
  return { ...(state as GameState), version: STATE_VERSION, empires };
}
