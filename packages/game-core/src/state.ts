import { aiNameRngFrom, pickAiEmpireName } from './aiNames';
import { getSpyActionCapacity } from './spyActions';
import {
  LATE_JOIN_CREDITS_PER_QUADRANT,
  LATE_JOIN_MAX_EXTRA_PROTECTION_TICKS,
  LATE_JOIN_PROTECTION_PER_TICK,
  LATE_JOIN_QUADRANT_SHARE,
  LATE_JOIN_TITANIUM_PER_QUADRANT,
  MISSIONS,
  RESEARCH_IDS,
  NEWBIE_PROTECTION_TICKS,
  STARTING_BUILDINGS,
  STARTING_CREDITS,
  STARTING_QUADRANTS,
  STARTING_TITANIUM,
  STATE_VERSION,
} from './constants';
import { removeFromAlliances } from './alliances';
import { emblemFromKey, isValidEmblem } from './emblem';
import { getEmpireSamples, startEmpireHistory } from './history';
import { initialMarket } from './market';
import { withUnlockedMissions } from './missions';
import { createRng } from './rng';
import type { Emblem, Empire, EmpireId, EmpireQueues, EmpireStats, GameState, MissionId, RaceId, ResearchId } from './types';

export interface PlayerSetup {
  name: string;
  race: RaceId;
  isAI: boolean;
  /** Gewähltes Wappen (vorher mit isValidEmblem geprüft); ohne Angabe ein deterministisches Zufallswappen */
  emblem?: Emblem;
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
    emblem: setup.emblem ?? emblemFromKey(id),
    resources: { credits: STARTING_CREDITS, titanium: STARTING_TITANIUM },
    quadrants: STARTING_QUADRANTS,
    buildings: { ...STARTING_BUILDINGS },
    ships: {},
    research,
    buildQueue: [],
    shipQueue: [],
    annexQueue: [],
    activeResearch: null,
    queues: emptyQueues(),
    nextQueueEntryId: 1,
    fleets: [],
    protectedUntilTick: NEWBIE_PROTECTION_TICKS,
    lastAttackTickByTarget: {},
    lastSpyTickByTarget: {},
    knownIntel: {},
    revengeUntilByTarget: {},
    lostDefenseTicks: [],
    // Neue Imperien starten mit vollem Vorrat (ohne Forschung = Aktionen je Tick)
    spyActions: getSpyActionCapacity({ race: setup.race, research }),
    pioneerProgress: 0,
    missionsDone: [],
    // Aufträge ohne Voraussetzungen (der erste Tutorial-Auftrag)
    missionsActive: MISSIONS.filter((m) => !m.requires).map((m) => m.id),
    stats: { ...EMPTY_STATS },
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
    empires[id] = createEmpire(id, { ...player, emblem: player.emblem ?? emblemFromKey(`${setup.seed}:${id}`) });
  });
  return {
    version: STATE_VERSION,
    tick: 0,
    rng: createRng(setup.seed),
    empires: startEmpireHistory(empires, 0),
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
  const base = createEmpire(empireId, { ...setup, emblem: setup.emblem ?? emblemFromKey(`${state.rng}:${empireId}`) });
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
  empires[empireId] = { ...empire, history: [getEmpireSamples(empires, state.tick)[empireId]!] };
  return { state: { ...state, empires }, empireId };
}

/** Sortierte Imperiums-IDs für eine deterministische Verarbeitungsreihenfolge. */
export function getSortedEmpireIds(state: GameState): EmpireId[] {
  return Object.keys(state.empires).sort();
}

/**
 * Freier zufälliger KI-Name der Rasse aus Präfix und Suffix (Phase 76), abgeleitet aus dem PRNG-Zustand der Partie,
 * ohne ihn zu verbrauchen. Ist nach vielen Versuchen nichts frei, mit Zählung („Vyrnath 2“).
 * `except` ist ein Imperium, dessen eigener Name nicht als belegt gilt.
 */
export function freeAiEmpireName(state: GameState, race: RaceId, except?: EmpireId): string {
  const used = new Set(
    Object.values(state.empires)
      .filter((e) => e.id !== except)
      .map((e) => e.name),
  );
  return pickAiEmpireName(aiNameRngFrom(state.rng, race), race, used)[0];
}

/**
 * Ein Mensch gibt sein Imperium auf (Konto gelöscht): Die KI übernimmt es unter einem freien KI-Namen,
 * damit der gewählte Name aus der Partie verschwindet. Alles andere (Flotten, Gebäude, Ereignisse) bleibt.
 */
export function abandonEmpire(state: GameState, empireId: EmpireId): GameState {
  const empire = state.empires[empireId];
  if (!empire) throw new Error(`abandonEmpire: unbekanntes Imperium ${empireId}`);
  const name = freeAiEmpireName(state, empire.race, empireId);
  // Die KI ist in keiner Allianz (Phase 91)
  return updateEmpire(removeFromAlliances(state, empireId), empireId, (e) => ({ ...e, isAI: true, name }));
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
 * Prüft die Version eines gelesenen Spielstands (z. B. aus localStorage oder Serverdatei) und hebt ältere an,
 * Schritt für Schritt bis STATE_VERSION:
 * - 11 → 12: Der Markt (Phase 37: Angebote statt Systemkurs) startet leer, alte Handelsberichte entfallen.
 * - 12 → 13: Phase 38 – jedes Imperium beginnt ohne verlorene Verteidigungen (Angriffs-Status) und ohne
 *   gemerkte Spionageziele.
 * - 13 → 14: Phase 40 – neue Einrichtungen (Nanitenfabrik, Ressourcenbunker, Untergrundhangar) mit Bestand 0.
 * Alles andere bleibt. Noch ältere Stände (vor Phase 32) werden verworfen; gibt dann null zurück.
 * Prüft nicht die übrige Struktur.
 */
export function migrateState(state: { version?: unknown; empires?: unknown }): GameState | null {
  if (state.version === STATE_VERSION) return state as GameState;
  if (state.version === 11) return migrateState(migrateFrom11(state));
  if (state.version === 12) return migrateState(migrateFrom12(state));
  if (state.version === 13) return migrateState(migrateFrom13(state));
  if (state.version === 14) return migrateState(migrateFrom14(state));
  if (state.version === 15) return migrateState(migrateFrom15(state));
  if (state.version === 16) return migrateState(migrateFrom16(state));
  if (state.version === 17) return migrateState(migrateFrom17(state));
  if (state.version === 18) return migrateState(migrateFrom18(state));
  if (state.version === 19) return migrateState(migrateFrom19(state));
  if (state.version === 20) return migrateState(migrateFrom20(state));
  if (state.version === 21) return migrateState(migrateFrom21(state));
  if (state.version === 22) return migrateState(migrateFrom22(state));
  return null;
}

function migrateFrom11(state: object): object {
  const old = state as { events: { type: string }[] };
  return {
    ...old,
    version: 12,
    // Ereignistyp TRADE gibt es nicht mehr
    events: old.events.filter((e) => e.type !== 'TRADE'),
    market: initialMarket(),
  };
}

function migrateFrom12(state: object): object {
  const old = state as { empires: Record<EmpireId, Omit<Empire, 'lostDefenseTicks' | 'lastSpyTickByTarget'>> };
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, empire] of Object.entries(old.empires)) empires[id] = { ...empire, lostDefenseTicks: [], lastSpyTickByTarget: {} };
  return { ...old, version: 13, empires };
}

function migrateFrom13(state: object): object {
  const old = state as { empires: Record<EmpireId, Empire> };
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, empire] of Object.entries(old.empires)) {
    empires[id] = { ...empire, buildings: { ...empire.buildings, naniteFactory: 0, resourceBunker: 0, undergroundHangar: 0 } };
  }
  return { ...old, version: 14, empires };
}

/** Phase 51: neue Forschungen Dockerweiterung und Spurenanalyse mit Stufe 0. */
function migrateFrom14(state: object): object {
  const old = state as { empires: Record<EmpireId, Empire> };
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, empire] of Object.entries(old.empires)) {
    empires[id] = { ...empire, research: { ...empire.research, dockExtension: 0, traceAnalysis: 0 } };
  }
  return { ...old, version: 15, empires };
}

/** Phase 52: Vorrat an Spionageaktionen statt verbrauchter Aktionen; neue Forschungen mit Stufe 0. */
function migrateFrom15(state: object): object {
  const old = state as { empires: Record<EmpireId, Omit<Empire, 'spyActions'> & { spyActionsUsed?: number }> };
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, { spyActionsUsed = 0, ...empire }] of Object.entries(old.empires)) {
    const research = { ...empire.research, rapidDeployment: 0, operationsReserve: 0 };
    const capacity = getSpyActionCapacity({ race: empire.race, research });
    empires[id] = { ...empire, research, spyActions: Math.max(0, capacity - spyActionsUsed) };
  }
  return { ...old, version: 16, empires };
}

/** Phase 58: neue Ebene-3-Forschungen mit Stufe 0. */
function migrateFrom20(state: object): object {
  const old = state as { empires: Record<EmpireId, Empire> };
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, empire] of Object.entries(old.empires)) {
    empires[id] = {
      ...empire,
      research: { ...empire.research, planetaryBulwarks: 0, salvageTeams: 0, carrierDocks: 0, invasionDoctrine: 0 },
    };
  }
  return { ...old, version: 21, empires };
}

/** Phase 63: neue Einrichtung Geheimdienstzentrale mit Bestand 0, leerer Wissensstand (`knownIntel`). */
function migrateFrom21(state: object): object {
  const old = state as { empires: Record<EmpireId, Empire> };
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, empire] of Object.entries(old.empires)) {
    empires[id] = { ...empire, buildings: { ...empire.buildings, intelligenceCenter: 0 }, knownIntel: {} };
  }
  return { ...old, version: 22, empires };
}

/** Phase 67: Imperiums-Wappen, aus der Imperiums-ID abgeleitet (deterministisch, ohne state.rng). */
function migrateFrom22(state: object): object {
  const old = state as { empires: Record<EmpireId, Omit<Empire, 'emblem'> & { emblem?: unknown }> };
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, empire] of Object.entries(old.empires)) {
    // Ein schon vorhandenes gültiges Wappen bleibt (z. B. bei Ständen, die aus neueren zurückgebaut wurden).
    const emblem = isValidEmblem(empire.emblem) ? empire.emblem : emblemFromKey(id);
    empires[id] = { ...empire, emblem };
  }
  return { ...old, version: 23, empires };
}

/** Alle Zähler auf 0 – Grundlage für neue Imperien und Migrationen. */
export const EMPTY_STATS: EmpireStats = {
  spyMissions: 0, attacks: 0, queued: 0, trades: 0, defensesWon: 0, defensesLost: 0, attacksWon: 0, attacksLost: 0,
  spySucceeded: 0, spyFailed: 0, spyRepelled: 0, spySuffered: 0,
};

/** Auftragskette in Spielstand 19 (Phase 55), um `missionIndex` in erledigte und aktive Aufträge umzurechnen. */
const MISSIONS_PHASE_55: readonly MissionId[] = [
  'buildSpaceports', 'buildMines', 'queueOrder', 'annexQuadrants', 'firstTrade', 'buildFleet', 'firstResearch', 'buildSpies',
  'firstSpyMission', 'defendEmpire', 'firstAttack', 'reach100Quadrants', 'researchTier2', 'buildScoutStations',
  'researchSettlementLogistics', 'reach200Quadrants', 'researchTier3',
];

/**
 * Phase 56: neue Zähler (Statistik der Angriffe und Spionage, abgewehrte Angriffe) mit 0. Aus dem Auftragsindex werden
 * erledigte Aufträge (alle davor in der Kette von Phase 55); aktiv wird, was nach den neuen Voraussetzungen frei ist.
 * Bereits erfüllte Aufträge schreibt der nächste Tick gut.
 */
function migrateFrom19(state: object): object {
  type OldEmpire = Omit<Empire, 'stats' | 'missionsDone' | 'missionsActive'> & {
    missionIndex: number;
    stats: Pick<EmpireStats, 'spyMissions' | 'attacks' | 'queued' | 'trades'>;
  };
  const old = state as { empires: Record<EmpireId, OldEmpire> };
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, { missionIndex, ...empire }] of Object.entries(old.empires)) {
    const done = MISSIONS_PHASE_55.slice(0, missionIndex ?? 0);
    empires[id] = withUnlockedMissions({ ...empire, missionsDone: done, missionsActive: [], stats: { ...EMPTY_STATS, ...empire.stats } });
  }
  return { ...old, version: 20, empires };
}

/** Auftragskette bis Spielstand 18 (vor Phase 55), um `missionIndex` auf die neue Kette umzurechnen. */
const MISSIONS_BEFORE_PHASE_55: readonly MissionId[] = [
  'buildSpaceports', 'buildMines', 'annexQuadrants', 'buildFleet', 'firstResearch', 'buildSpies', 'firstSpyMission',
  'firstAttack', 'reach100Quadrants', 'researchTier2', 'buildScoutStations', 'reach200Quadrants', 'researchTier3',
];

/**
 * Phase 55: neue Zähler (Einreihungen, Handel) mit 0. Der Auftragsindex zeigt danach auf denselben Auftrag wie vorher;
 * neu eingeschobene Aufträge davor gelten als übersprungen. Wer alle alten erledigt hatte, hat auch alle neuen erledigt.
 */
function migrateFrom18(state: object): object {
  type OldEmpire = { missionIndex: number; stats: object };
  const old = state as { empires: Record<EmpireId, OldEmpire> };
  const empires: Record<EmpireId, OldEmpire> = {};
  for (const [id, empire] of Object.entries(old.empires)) {
    const current = MISSIONS_BEFORE_PHASE_55[empire.missionIndex ?? 0];
    // in die Kette von Spielstand 19 (MISSIONS_PHASE_55); spätere Migrationen rechnen von dort weiter
    const missionIndex = current ? MISSIONS_PHASE_55.indexOf(current) : MISSIONS_PHASE_55.length;
    empires[id] = { ...empire, missionIndex, stats: { ...empire.stats, queued: 0, trades: 0 } };
  }
  return { ...old, version: 19, empires };
}

/** Phase 54: Siedlungslogistik mit Stufe 0; vorhandene Stufen von Kolonialverwaltung und Pionierprogramm bleiben. */
function migrateFrom17(state: object): object {
  const old = state as { empires: Record<EmpireId, Empire> };
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, empire] of Object.entries(old.empires)) {
    empires[id] = { ...empire, research: { ...empire.research, settlementLogistics: 0 } };
  }
  return { ...old, version: 18, empires };
}

/** Phase 53: Pionierprogramm mit Stufe 0, noch kein erschlossener Bruchteil. */
function migrateFrom16(state: object): object {
  const old = state as { empires: Record<EmpireId, Omit<Empire, 'pioneerProgress'>> };
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, empire] of Object.entries(old.empires)) {
    empires[id] = { ...empire, research: { ...empire.research, pioneerProgram: 0 }, pioneerProgress: 0 };
  }
  return { ...old, version: 17, empires };
}
