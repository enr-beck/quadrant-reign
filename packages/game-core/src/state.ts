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
import { initialMarket, initialMarkets } from './market';
import { withUnlockedMissions } from './missions';
import { createRng } from './rng';
import type {
  Emblem,
  Empire,
  EmpireId,
  EmpireStats,
  GameEvent,
  GameState,
  MarketPendingFill,
  MarketState,
  MissionId,
  QueueEntry,
  RaceId,
  ResearchId,
  Resources,
  TradeGood,
} from './types';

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
    resources: { credits: STARTING_CREDITS, titanium: STARTING_TITANIUM, nexium: 0 },
    quadrants: STARTING_QUADRANTS,
    buildings: { ...STARTING_BUILDINGS },
    ships: {},
    research,
    buildQueue: [],
    shipQueue: [],
    annexQueue: [],
    activeResearch: null,
    queue: [],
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
    refineriesPaused: false,
    missionsDone: [],
    // Aufträge ohne Voraussetzungen (der erste Tutorial-Auftrag)
    missionsActive: MISSIONS.filter((m) => !m.requires).map((m) => m.id),
    stats: { ...EMPTY_STATS },
    // Der erste Messpunkt braucht den Platz unter allen Imperien; ihn setzen createInitialState und addEmpire.
    history: [],
  };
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
    markets: initialMarkets(),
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
      nexium: 0,
    },
    protectedUntilTick: state.tick + NEWBIE_PROTECTION_TICKS + bonus.protectionTicks,
    // Ab dem Beitritt zählt die Zeit bis zum Ruhen (Phase 160)
    ...(setup.isAI ? {} : { lastActionTick: state.tick }),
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
  if (state.version === 23) return migrateState(migrateFrom23(state));
  if (state.version === 24) return migrateState(migrateFrom24(state));
  if (state.version === 25) return migrateState(migrateFrom25(state));
  return null;
}

/** Spielstand 24 → 25 (Phase 92): Forschung Sonderprojekte (Stufe 0) für alle Imperien; Spezialschiffe sind neue Typen ohne Pflichtfelder. */
function migrateFrom24(state: object): object {
  const old = state as { empires: Record<EmpireId, Empire> };
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, e] of Object.entries(old.empires)) empires[id] = { ...e, research: { ...e.research, specialProjects: e.research.specialProjects ?? 0 } };
  return { ...old, version: 25, empires };
}

/**
 * Spielstand 25 → 26 (Phase 126): die vier Warteschlangen je Art werden eine gemeinsame Liste. Reihenfolge nach Eintrags-ID,
 * also in der Reihenfolge des Einreihens; innerhalb einer Art bleibt die (evtl. umsortierte) Reihenfolge erhalten.
 */
function migrateFrom25(state: object): object {
  const old = state as { empires: Record<EmpireId, Empire & { queues?: Record<string, QueueEntry[]> }> };
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, { queues, ...e }] of Object.entries(old.empires)) empires[id] = { ...e, queue: mergeOldQueues(queues ?? {}) };
  return { ...old, version: 26, empires };
}

/** Führt die Listen je Art zusammen: immer den kleinsten nächsten Kopf zuerst, so bleibt die Reihenfolge je Art erhalten. */
function mergeOldQueues(queues: Record<string, QueueEntry[]>): QueueEntry[] {
  const lists = Object.values(queues).map((list) => [...list]);
  const merged: QueueEntry[] = [];
  for (;;) {
    let best: QueueEntry[] | null = null;
    for (const list of lists) if (list.length > 0 && (!best || list[0]!.id < best[0]!.id)) best = list;
    if (!best) return merged;
    merged.push(best.shift()!);
  }
}

function migrateFrom11(state: object): object {
  const old = state as { events: { type: string }[] };
  return {
    ...old,
    version: 12,
    // Ereignistyp TRADE gibt es nicht mehr
    events: old.events.filter((e) => e.type !== 'TRADE'),
    // Titanium-Markt in der Form bis Spielstand 23 (migrateFrom23 stellt um)
    market: { ...initialMarket('titanium'), history: { titanium: [], credits: [] }, current: { titanium: 0, credits: 0 } },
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

/** Markt bis Spielstand 23: Mengen hießen `titanium`. */
interface MarketStateV23 extends Omit<MarketState, 'history' | 'current' | 'pendingFills'> {
  history: { titanium: number[]; credits: number[] };
  current: { titanium: number; credits: number };
  pendingFills: (Omit<MarketPendingFill, 'amount'> & { titanium: number })[];
}

/** Ressourcen in Ereignissen bis Spielstand 23 (ohne Nexium) ergänzen. */
function withNexium<T extends object | undefined>(r: T): T {
  return r && typeof r === 'object' && !('nexium' in r) ? { ...r, nexium: 0 } : r;
}

/** Marktereignis bis Spielstand 23: Menge in `titanium`, kein Feld `good`. */
function migrateEventFrom23(event: GameEvent): GameEvent {
  const e = event as GameEvent & { titanium?: number; refund?: object; stolen?: object; reward?: object };
  switch (e.type) {
    case 'MARKET_TRADE':
    case 'SYSTEM_TRADE':
    case 'MARKET_FILL': {
      const { titanium, ...rest } = e;
      return 'good' in e ? e : ({ ...rest, good: 'titanium', amount: titanium ?? 0 } as GameEvent);
    }
    case 'MARKET_EXPIRED':
    case 'MARKET_CANCELLED':
      return { ...e, good: 'good' in e ? e.good : 'titanium', refund: withNexium(e.refund) } as GameEvent;
    default: {
      let next: GameEvent = e;
      if ('stolen' in e && e.stolen) next = { ...next, stolen: withNexium(e.stolen) } as GameEvent;
      if ('reward' in e && e.reward) next = { ...next, reward: withNexium(e.reward) } as GameEvent;
      return next;
    }
  }
}

/**
 * Phase 89: Nexium – Vorrat 0, Raffinerie und Nexium-Synthese mit 0, Raffinerien laufen; der Titanium-Markt wird zu
 * `markets.titanium` (Mengenfelder heißen `amount`), dazu ein leerer Nexium-Markt zum Startkurs. Ressourcen in
 * Ereignissen bekommen Nexium 0, Marktereignisse `good: 'titanium'` und `amount`.
 */
function migrateFrom23(state: object): object {
  type OldEmpire = Omit<Empire, 'resources' | 'refineriesPaused' | 'aiDemand'> & {
    resources: Omit<Resources, 'nexium'>;
    aiDemand?: Omit<Resources, 'nexium'>;
  };
  const { market, ...old } = state as {
    empires: Record<EmpireId, OldEmpire>;
    market?: MarketStateV23;
    markets?: Record<TradeGood, MarketState>;
    events: GameEvent[];
  };
  const empires: Record<EmpireId, Empire> = {};
  for (const [id, { aiDemand, ...empire }] of Object.entries(old.empires)) {
    empires[id] = {
      ...empire,
      // Vorhandene Werte bleiben (z. B. bei Ständen, die aus neueren zurückgebaut wurden)
      resources: { nexium: 0, ...empire.resources },
      buildings: { ...empire.buildings, refinery: empire.buildings.refinery ?? 0 },
      research: { ...empire.research, nexiumSynthesis: empire.research.nexiumSynthesis ?? 0 },
      refineriesPaused: (empire as Partial<Empire>).refineriesPaused ?? false,
      ...(aiDemand ? { aiDemand: { ...aiDemand, nexium: 0 } } : {}),
    };
  }
  if (!market) return { ...old, version: 24, empires, markets: old.markets ?? initialMarkets() };
  const titanium: MarketState = {
    ...market,
    history: { amount: market.history.titanium, credits: market.history.credits },
    current: { amount: market.current.titanium, credits: market.current.credits },
    pendingFills: market.pendingFills.map(({ titanium: amount, ...fill }) => ({ ...fill, amount })),
  };
  return {
    ...old,
    version: 24,
    empires,
    events: old.events.map(migrateEventFrom23),
    markets: { titanium, nexium: initialMarket('nexium') },
  };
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
