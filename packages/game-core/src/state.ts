import {
  AI_EMPIRE_NAMES,
  LATE_JOIN_CREDITS_PER_QUADRANT,
  LATE_JOIN_MAX_EXTRA_PROTECTION_TICKS,
  LATE_JOIN_PROTECTION_PER_TICK,
  LATE_JOIN_QUADRANT_SHARE,
  LATE_JOIN_TITANIUM_PER_QUADRANT,
  RESEARCH_IDS,
  NEWBIE_PROTECTION_TICKS,
  STARTING_BUILDINGS,
  STARTING_CREDITS,
  STARTING_QUADRANTS,
  STARTING_TITANIUM,
  STATE_VERSION,
} from './constants';
import { getEmpireSamples, startEmpireHistory } from './history';
import { initialMarket } from './market';
import { createRng } from './rng';
import type { Empire, EmpireId, EmpireQueues, GameState, RaceId, ResearchId } from './types';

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
    queues: emptyQueues(),
    nextQueueEntryId: 1,
    fleets: [],
    protectedUntilTick: NEWBIE_PROTECTION_TICKS,
    lastAttackTickByTarget: {},
    revengeUntilByTarget: {},
    spyActionsUsed: 0,
    missionIndex: 0,
    stats: { spyMissions: 0, attacks: 0 },
    // Der erste Messpunkt braucht den Platz unter allen Imperien; ihn setzen createInitialState und addEmpire.
    history: [],
  };
}

export function emptyQueues(): EmpireQueues {
  return { building: [], ship: [], annex: [], research: [] };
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
    empires: startEmpireHistory(empires),
    events: [],
    nextEventId: 1,
    nextFleetId: 1,
    market: initialMarket(),
  };
}

/**
 * Fügt einer laufenden Partie ein neues Imperium hinzu (Beitritt im Multiplayer).
 * Der Anfängerschutz gilt ab dem aktuellen Tick.
 */
export interface LateJoinBonus {
  /** Zusätzliche (unbebaute) Quadranten über STARTING_QUADRANTS hinaus */
  quadrants: number;
  credits: number;
  titanium: number;
  /** Anfängerschutz über NEWBIE_PROTECTION_TICKS hinaus */
  protectionTicks: number;
}

/**
 * Ausgleich für Imperien, die einer laufenden Partie beitreten: Quadranten bis zu einem Anteil
 * des Durchschnitts, Kapital zum Bebauen und ein längerer Anfängerschutz, der mit der Spieldauer wächst.
 */
export function getLateJoinBonus(state: GameState): LateJoinBonus {
  const empires = Object.values(state.empires);
  const average = empires.length > 0 ? empires.reduce((sum, e) => sum + e.quadrants, 0) / empires.length : 0;
  const quadrants = Math.max(0, Math.floor(average * LATE_JOIN_QUADRANT_SHARE) - STARTING_QUADRANTS);
  return {
    quadrants,
    credits: quadrants * LATE_JOIN_CREDITS_PER_QUADRANT,
    titanium: quadrants * LATE_JOIN_TITANIUM_PER_QUADRANT,
    protectionTicks: Math.min(LATE_JOIN_MAX_EXTRA_PROTECTION_TICKS, Math.floor(state.tick * LATE_JOIN_PROTECTION_PER_TICK)),
  };
}

/** Fügt einer laufenden Partie ein neues Imperium hinzu – mit Ausgleich für den späten Einstieg. */
export function addEmpire(state: GameState, setup: PlayerSetup): { state: GameState; empireId: EmpireId } {
  let index = Object.keys(state.empires).length;
  while (Object.prototype.hasOwnProperty.call(state.empires, empireIdForIndex(index))) index++;
  const empireId = empireIdForIndex(index);
  const bonus = getLateJoinBonus(state);
  const base = createEmpire(empireId, setup);
  const empire: Empire = {
    ...base,
    quadrants: base.quadrants + bonus.quadrants,
    resources: {
      credits: base.resources.credits + bonus.credits,
      titanium: base.resources.titanium + bonus.titanium,
    },
    protectedUntilTick: state.tick + NEWBIE_PROTECTION_TICKS + bonus.protectionTicks,
  };
  const empires = { ...state.empires, [empireId]: empire };
  empires[empireId] = { ...empire, history: [getEmpireSamples(empires)[empireId]!] };
  return { state: { ...state, empires }, empireId };
}

/** Sortierte Imperiums-IDs für eine deterministische Verarbeitungsreihenfolge. */
export function getSortedEmpireIds(state: GameState): EmpireId[] {
  return Object.keys(state.empires).sort();
}

/**
 * Erster freier KI-Name der Rasse: erst die Namen aus AI_EMPIRE_NAMES, dann mit Zählung („Synthex 2“).
 * `except` ist ein Imperium, dessen eigener Name nicht als belegt gilt.
 */
export function freeAiEmpireName(state: GameState, race: RaceId, except?: EmpireId): string {
  const used = new Set(
    Object.values(state.empires)
      .filter((e) => e.id !== except)
      .map((e) => e.name),
  );
  const names = AI_EMPIRE_NAMES[race];
  for (let round = 0; ; round++) {
    for (const base of names) {
      const name = round === 0 ? base : `${base} ${round + 1}`;
      if (!used.has(name)) return name;
    }
  }
}

/**
 * Ein Mensch gibt sein Imperium auf (Konto gelöscht): Die KI übernimmt es unter einem freien KI-Namen,
 * damit der gewählte Name aus der Partie verschwindet. Alles andere (Flotten, Gebäude, Ereignisse) bleibt.
 */
export function abandonEmpire(state: GameState, empireId: EmpireId): GameState {
  const empire = state.empires[empireId];
  if (!empire) throw new Error(`abandonEmpire: unbekanntes Imperium ${empireId}`);
  const name = freeAiEmpireName(state, empire.race, empireId);
  return updateEmpire(state, empireId, (e) => ({ ...e, isAI: true, name }));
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
 * - 3 → 4: Aufträge – Kette beginnt von vorn; bereits erfüllte Aufträge werden in den nächsten Ticks gutgeschrieben
 * - 4 → 5: Markt mit Grundkurs
 * - 5 → 6: Kursverlauf, beginnend mit dem aktuellen Kurs
 * - 6 → 7: Verlauf je Imperium, beginnend mit dem aktuellen Stand
 * - 7 → 8: Racherecht, noch keines vergeben
 * - 8 → 9: leere Warteschlangen
 */
export function migrateState(state: { version?: unknown; empires?: unknown }): GameState | null {
  if (state.version === STATE_VERSION) return state as GameState;
  const known = state.version === 2 || state.version === 3 || state.version === 4 || state.version === 5 || state.version === 6 || state.version === 7 || state.version === 8;
  if (!known || typeof state.empires !== 'object' || state.empires === null) return null;
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, empire] of Object.entries(state.empires as Record<EmpireId, Empire>)) {
    const research = { ...empire.research };
    for (const r of RESEARCH_IDS) research[r] ??= 0;
    empires[id] = {
      ...empire,
      research,
      missionIndex: empire.missionIndex ?? 0,
      stats: empire.stats ?? { spyMissions: 0, attacks: 0 },
      revengeUntilByTarget: empire.revengeUntilByTarget ?? {},
      queues: empire.queues ?? emptyQueues(),
      nextQueueEntryId: empire.nextQueueEntryId ?? 1,
    };
  }
  // Version 4: kein Markt; Version 5: Markt ohne Verlauf
  const old = (state as { market?: { price: number; history?: number[] } }).market;
  const market = old ? { price: old.price, history: old.history ?? [old.price] } : initialMarket();
  return { ...(state as GameState), version: STATE_VERSION, empires: startEmpireHistory(empires), market };
}
