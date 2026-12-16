/**
 * Simulation einer Partie mit KI-Imperien und Spielern, um die Aggressivität der KI zu messen (Phase 38).
 *   npm run simulate                       Standard: 5 Seeds, 600 Ticks, 20 KI, 2 Spieler je Verhalten
 *   npm run simulate -- --ticks 1000 --seeds 3 --ai 30 --players 4
 * Spieler gibt es in zwei Verhalten: „passiv“ (tut nichts, wie ein Neuling, der nur schaut) und
 * „aktiv“ (baut, forscht, rüstet und expandiert wie die KI, greift aber nie an und spioniert nicht).
 * Gezählt werden alle Angriffe und Spionagemissionen über getHostileActions, wie im Server-Protokoll.
 *   npm run simulate -- --theft 50          zusätzlich Raub-Auswertung (Phase 68), Stichprobe alle 50 Ticks:
 *                                           ungeschützter Vorrat in Ticks Einkommen und Beute je Raub (KI-Dieb → Ziel)
 *                                           in Ticks Einkommen des Diebs, je Zielgruppe (Median und 90. Perzentil)
 *   npm run simulate -- --diagnose 100      zusätzlich Diagnose je KI-Rasse als Ziel (Phase 80), Stichprobe alle 100 Ticks:
 *                                           Verteidigung je Quadrant, Anteil der KI-Angreifer mit brauchbarem Bericht,
 *                                           Angriffskraft ÷ geschätzte bzw. echte Verteidigung (Median), Aufklärung
 *   npm run simulate -- --jobs 4            Seeds parallel in so vielen Worker-Threads (Standard 0 = automatisch:
 *                                           je Seed einer, höchstens Prozessorkerne − 1; 1 = nacheinander). Ergebnisse
 *                                           sind unabhängig davon gleich.
 *   npm run simulate -- --special 1         zusätzlich Spezialschiff-Vergleich (Phase 115, simulateSpecial.ts): jeder Seed
 *                                           zweimal, mit wirksamen und mit wirkungslosen Fähigkeiten bei gleichen Kosten,
 *                                           Sonderprojekte für alle Rassen früh erzwungen; Quadranten je Rasse, Spezial-
 *                                           schiffe je Angriff und Wirkung je Fähigkeit (lohnt erst mit --ticks 1500)
 *   npm run simulate -- --alliances 1       zusätzlich KI-Allianzen (Phase 127, simulateAlliances.ts): jeder Seed zweimal,
 *                                           mit und ohne KI-Diplomatie; Allianzen, Punkte (KI verbündet/allein, Spieler)
 *                                           und Angriffe KI → Mensch bzw. KI → KI im Vergleich
 *   npm run simulate -- --alliances 1 --ai-alliance-size 5
 *                                           Höchstgröße der KI-Allianzen (GameState.rules.aiAllianceMaxMembers,
 *                                           AI_ALLIANCE_MAX_MEMBERS_MIN–_MAX; Standard 0 = Vorgabe AI_ALLIANCE_MAX_MEMBERS)
 *   npm run simulate -- --alliances 1 --ai-alliance-share 30
 *                                           Höchstanteil verbündeter KI in Prozent (GameState.rules.aiAllianceMaxShare,
 *                                           0–100; ohne Angabe die Vorgabe AI_ALLIANCE_MAX_SHARE_PERCENT)
 *   npm run simulate -- --detail 1          Verlauf Punkte & Vorräte (Phase 130, immer an) im Text zusätzlich je KI-Rasse
 *                                           und für die Top 10 je Zeitabschnitt (sonst nur am Ende); das JSON enthält immer alles
 *   npm run simulate -- --ai-races collective:5,nyxari,lumen
 *                                           Rassen der KI (Phase 131): mit Anzahl genau so viele, die übrigen von --ai reihum
 *                                           auf die Rassen ohne Anzahl; ohne --ai und nur mit Anzahlen gilt deren Summe
 *   npm run simulate -- --passive-races terran,korund --active-races nyxari
 *                                           Rassen der passiven bzw. aktiven Spieler reihum (Standard: je Seed reihum)
 *   npm run simulate -- --late 1000 --late-players 2
 *                                           Späteinsteiger (Phase 131): bei Tick 1000 treten je 2 Spieler beider Verhalten wie
 *                                           live bei (addEmpire: Bonus-Quadranten, Startkapital, längerer Schutz), Gruppen
 *                                           „spät-passiv“ und „spät-aktiv“ (Rassen aus --passive-races bzw. --active-races)
 *   npm run simulate -- --set ai.collective.annexBudgetShare=0.5 --ab 1
 *                                           Was-wäre-wenn (Phase 132, simulateSet.ts): Werte der Balancing-Objekte nur für diesen
 *                                           Lauf ändern (mehrere per Komma oder mehrfach --set); --ab 1 rechnet dieselben Seeds
 *                                           zusätzlich ohne die Änderung und zeigt den Vergleich wie simulate:compare
 *   npm run simulate -- --strategies 1      KI-Strategien (Phase 133): die KI-Imperien jeder Rasse spielen die Strategien
 *                                           (AI_STRATEGY_IDS) reihum; Auswertung je Rasse × Strategie
 *   npm run simulate -- --strategy collective:attack,nyxari:espionage
 *                                           Strategie einzelner Rassen festlegen (Vorrang vor --strategies)
 *   npm run simulate -- --counter 1         zusätzlich Gegenschlag im Angriffsfenster (Backlog B, simulateCounter.ts): je Angriff
 *                                           auf eine KI hypothetische Gegenschläge mit reinen Angriffsschiffen, Fenster und
 *                                           Gewinnchance gegen die echte Verteidigung des Angreifers (Obergrenze, ändert nichts)
 *   npm run simulate -- --active-strategy economy
 *                                           Strategie der aktiven Spieler und Späteinsteiger „spät-aktiv“ (sonst Rassenprofil)
 */
import { availableParallelism } from 'node:os';
import { pathToFileURL } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { resolve } from 'node:path';
import {
  addEmpire,
  AI_STRATEGY_IDS,
  getAiProfile,
  updateEmpire,
  type AiStrategyId,
  advanceTick,
  aiAnnex,
  aiEstimatedDefense,
  aiFreshIntel,
  checkCanAttack,
  chooseAttackFleet,
  getDefensePower,
  getFleetAttackPower,
  aiBuild,
  aiBuildShips,
  aiDemolish,
  aiDemolishSurplus,
  aiUpgrade,
  getBuildingLevel,
  UPGRADABLE_BUILDING_IDS,
  type UpgradableBuildingId,
  aiResearch,
  aiSwapShips,
  aiUpdateDemand,
  countShips,
  createInitialState,
  getCreditsPerTick,
  getEmpireScore,
  getEmpireScoreParts,
  getExposedResources,
  getResourceDeltaPerTick,
  getBunkerProtection,
  getSpyShipType,
  getTheftAmount,
  getHostileActions,
  getTitaniumPerTick,
  RACE_IDS,
  runAiTurns,
  withRules,
  AI_ALLIANCE_MAX_MEMBERS_MAX,
  AI_ALLIANCE_MAX_MEMBERS_MIN,
  AI_ALLIANCE_MAX_SHARE_PERCENT_MAX,
  type Empire,
  type EmpireId,
  type EmpireScoreParts,
  type RaceId,
  type Resources,
  type GameState,
  type HostileAction,
} from '@quadrant-reign/game-core';
import { collectAllianceStats, type AllianceStats } from './simulateAlliances';
import { compareSummaryLines, readGit, REFERENCE_ARGS, repoRoot, rootVersion, saveSimulation, type SaveInput } from './simulateArchive';
import { formatSetList, parseSetList, withSettings, type SetEntry } from './simulateSet';
import { collectMarketEvent, collectMarketFinal, emptyMarketStats, type MarketStats } from './simulateMarket';
import { CounterTracker, type CounterRecord } from './simulateCounter';
import { formatSummary, summarizeSimulation } from './simulateReport';
import { collectSpecialEvent, collectSpecialFinal, collectSpecialTick, withSpecialSetup, type SpecialStats, type SpecialVariant } from './simulateSpecial';

export interface SimulationOptions {
  ticks: number;
  seeds: number;
  ai: number;
  /** Spieler je Verhalten (also insgesamt doppelt so viele) */
  players: number;
  /** Breite der Zeitabschnitte in der Auswertung */
  bucket: number;
  /** Raub-Auswertung: Stichprobe alle so viele Ticks (0 = aus) */
  theft: number;
  /** Diagnose je KI-Rasse als Ziel (Phase 80): Stichprobe alle so viele Ticks (0 = aus) */
  diagnose: number;
  /** Worker-Threads für die Seeds (0 = automatisch, 1 = nacheinander); nur auf der Kommandozeile */
  jobs: number;
  /** Spezialschiff-Vergleich (Phase 115): 1 = an, 0 = aus */
  special: number;
  /** KI-Allianzen mit/ohne Diplomatie vergleichen (Phase 127): 1 = an, 0 = aus */
  alliances: number;
  /** Höchstgröße der KI-Allianzen (Phase 127, `--ai-alliance-size`): 0 = Vorgabe aus constants */
  aiAllianceSize: number;
  /** Höchstanteil verbündeter KI in Prozent (`--ai-alliance-share`): -1 = Vorgabe aus constants (0 ist ein gültiger Wert) */
  aiAllianceShare: number;
  /** Verlauf Punkte & Vorräte im Text auch je KI-Rasse und Top 10 je Zeitabschnitt (Phase 130); ändert nur den Text */
  detail: number;
  /** KI-Rassen (Phase 131), z. B. „collective:5,nyxari“; leer = reihum über alle Rassen */
  aiRaces: string;
  /** Rassen der passiven bzw. aktiven Spieler reihum (Phase 131); leer = je Seed reihum */
  passiveRaces: string;
  activeRaces: string;
  /** Tick, zu dem Späteinsteiger beitreten (Phase 131); 0 = keine */
  late: number;
  /** Späteinsteiger je Verhalten */
  latePlayers: number;
  /** Was-wäre-wenn (Phase 132): „pfad=wert,…“ in Balancing-Objekten, nur für diesen Lauf; leer = keine Änderung */
  set: string;
  /** 1 = dieselben Seeds zusätzlich ohne --set rechnen und vergleichen */
  ab: number;
  /** KI-Strategien reihum je Rasse (Phase 133): 1 = an */
  strategies: number;
  /** feste Strategie je Rasse, z. B. „collective:attack,nyxari:espionage“ */
  strategy: string;
  /** Strategie der aktiven Spieler (und spät-aktiv); leer = Rassenprofil */
  activeStrategy: string;
  /** Gegenschlag im Angriffsfenster messen (Backlog B): 1 = an */
  counter: number;
}

export const DEFAULT_SIMULATION: SimulationOptions = {
  ticks: 600,
  seeds: 5,
  ai: 20,
  players: 2,
  bucket: 100,
  theft: 0,
  diagnose: 0,
  jobs: 0,
  special: 0,
  alliances: 0,
  aiAllianceSize: 0,
  aiAllianceShare: -1,
  detail: 0,
  aiRaces: '',
  passiveRaces: '',
  activeRaces: '',
  late: 0,
  latePlayers: 1,
  set: '',
  ab: 0,
  strategies: 0,
  strategy: '',
  activeStrategy: '',
  counter: 0,
};

const isStrategy = (text: string): text is AiStrategyId => (AI_STRATEGY_IDS as readonly string[]).includes(text);
const unknownStrategy = (text: string) => `Unbekannte Strategie „${text}“, gültig: ${AI_STRATEGY_IDS.join(', ')}`;

/** Liest „collective:attack,nyxari:espionage“ (Phase 133). */
export function parseStrategyList(text: string): Partial<Record<RaceId, AiStrategyId>> | string {
  const out: Partial<Record<RaceId, AiStrategyId>> = {};
  for (const part of text.split(',').map((p) => p.trim())) {
    const [race = '', strategy = ''] = part.split(':').map((p) => p.trim());
    if (!(RACE_IDS as readonly string[]).includes(race)) return `Unbekannte Rasse „${race}“, gültig: ${RACE_IDS.join(', ')}`;
    if (!isStrategy(strategy)) return unknownStrategy(strategy);
    if (out[race as RaceId]) return `Rasse „${race}“ doppelt`;
    out[race as RaceId] = strategy;
  }
  return out;
}

/** Strategie des k-ten KI-Imperiums einer Rasse: fest per --strategy, sonst reihum mit --strategies, sonst keine. */
export function aiStrategyFor(o: Pick<SimulationOptions, 'strategies' | 'strategy'>, race: RaceId, k: number): AiStrategyId | undefined {
  const fixed = o.strategy ? (parseStrategyList(o.strategy) as Partial<Record<RaceId, AiStrategyId>>)[race] : undefined;
  return fixed ?? (o.strategies > 0 ? AI_STRATEGY_IDS[k % AI_STRATEGY_IDS.length] : undefined);
}

/** Optionen mit Text als Wert (Phase 131); alle übrigen sind ganze Zahlen. */
const TEXT_OPTIONS = ['aiRaces', 'passiveRaces', 'activeRaces', 'set', 'strategy', 'activeStrategy'] as const;
type TextOption = (typeof TEXT_OPTIONS)[number];
const isTextOption = (key: string): key is TextOption => (TEXT_OPTIONS as readonly string[]).includes(key);

/** Eintrag einer Rassenliste: Rasse und feste Anzahl (null = reihum). */
interface RaceEntry {
  race: RaceId;
  count: number | null;
}

/** Liest „collective:5,nyxari“; Fehlertext bei unbekannter Rasse, doppelter Rasse oder falscher Anzahl. */
export function parseRaceList(text: string, withCounts: boolean): RaceEntry[] | string {
  const entries: RaceEntry[] = [];
  for (const part of text.split(',').map((p) => p.trim())) {
    const [name = '', countText] = part.split(':');
    if (!(RACE_IDS as readonly string[]).includes(name)) return `Unbekannte Rasse „${name}“, gültig: ${RACE_IDS.join(', ')}`;
    if (entries.some((e) => e.race === name)) return `Rasse „${name}“ doppelt`;
    if (countText !== undefined && !withCounts) return `Anzahl nur bei --ai-races: „${part}“`;
    const count = countText === undefined ? null : Number(countText);
    if (count !== null && (!Number.isInteger(count) || count < 1)) return `Anzahl muss eine ganze Zahl ab 1 sein: „${part}“`;
    entries.push({ race: name as RaceId, count });
  }
  return entries;
}

/** Rassen der KI-Imperien in Reihenfolge (Phase 131): feste Anzahlen zuerst, dann der Rest von --ai reihum. */
export function aiRaceList(o: Pick<SimulationOptions, 'ai' | 'aiRaces'>): RaceId[] {
  const entries = o.aiRaces ? (parseRaceList(o.aiRaces, true) as RaceEntry[]) : RACE_IDS.map((race) => ({ race, count: null }));
  const list = entries.flatMap((e) => Array.from({ length: e.count ?? 0 }, () => e.race));
  const rest = entries.filter((e) => e.count === null).map((e) => e.race);
  for (let i = 0; list.length < o.ai && rest.length > 0; i++) list.push(rest[i % rest.length]!);
  return list.slice(0, o.ai);
}

/** Rasse des i-ten Spielers eines Verhaltens: aus --passive-races/--active-races reihum, sonst je Seed reihum. */
export function playerRace(o: Pick<SimulationOptions, 'passiveRaces' | 'activeRaces'>, behavior: 'passiv' | 'aktiv', seed: number, i: number): RaceId {
  const text = behavior === 'passiv' ? o.passiveRaces : o.activeRaces;
  const list = text ? (parseRaceList(text, false) as RaceEntry[]).map((e) => e.race) : null;
  return list ? list[i % list.length]! : RACE_IDS[(seed + i) % RACE_IDS.length]!;
}

/** Gruppen der Imperien; Späteinsteiger (Phase 131) nur mit --late */
export const BASE_GROUPS = ['KI', 'passiv', 'aktiv'] as const;
export const LATE_GROUPS = ['spät-passiv', 'spät-aktiv'] as const;
export const ALL_GROUPS = [...BASE_GROUPS, ...LATE_GROUPS] as const;
export type BaseGroup = (typeof BASE_GROUPS)[number];
export type LateGroup = (typeof LATE_GROUPS)[number];
export type Group = BaseGroup | LateGroup;

/** Gruppen eines Laufs: Späteinsteiger nur mit --late. */
export function simulationGroups(o: Pick<SimulationOptions, 'late'>): Group[] {
  return o.late > 0 ? [...ALL_GROUPS] : [...BASE_GROUPS];
}

const emptyByGroup = <T>(make: () => T) => Object.fromEntries(ALL_GROUPS.map((g) => [g, make()])) as Record<Group, T>;

/** Stand der Späteinsteiger beim Beitritt (Phase 131). */
export interface LateJoinSample {
  tick: number;
  empires: Record<EmpireId, { quadrants: number; score: number; protectedUntilTick: number }>;
}

/** Stichproben der Raub-Auswertung je Zielgruppe (alle in Ticks Einkommen). */
export interface TheftSamples {
  /** ungeschützter Vorrat des Ziels in Ticks seines eigenen Einkommens */
  stock: Record<Group, number[]>;
  /** Beute eines Raubs (KI-Dieb mit allen Spionageschiffen daheim) in Ticks Einkommen des Diebs */
  gain: Record<Group, number[]>;
  /** Anteil des Vorrats, den Ressourcenbunker schützen */
  bunkered: Record<Group, number[]>;
}

/**
 * Diagnose-Stichproben je Rasse des Ziels (nur KI-Ziele, Phase 80). Paare = KI-Angreifer mit Angriffsflotte × erlaubtes
 * KI-Ziel; Verhältnisse sind Angriffskraft der Angriffsflotte ÷ Verteidigung (geschätzt laut Bericht bzw. echt).
 */
export interface DiagnoseSamples {
  defensePerQuadrant: Record<string, number[]>;
  pairs: Record<string, number>;
  withIntel: Record<string, number>;
  ratioEstimated: Record<string, number[]>;
  ratioReal: Record<string, number[]>;
}

/** Stand eines Imperiums am Ende eines Zeitabschnitts (Phase 130). */
export interface EmpireSample {
  /** Anzahl Quadranten (Phase 133, für den Verlauf je Strategie) */
  quadrants: number;
  score: EmpireScoreParts;
  stock: Resources;
  /** Änderung des Vorrats je Tick durch Produktion, Bohrschiffe und Raffinerien (ohne Aufträge, Handel, Kämpfe) */
  income: Resources;
  /** Phase 146: je ausbaubarem Typ Anteil an den Quadranten (0–1) und Ausbaustufe; fehlt in älteren gespeicherten Läufen */
  facilities?: Record<UpgradableBuildingId, { share: number; level: number }>;
}

/** Momentaufnahme aller Imperien am Ende des Zeitabschnitts, der bei Tick `from` beginnt. */
export interface ProgressSample {
  from: number;
  empires: Record<EmpireId, EmpireSample>;
}

export interface RunResult {
  diagnose: DiagnoseSamples;
  actions: HostileAction[];
  theft: TheftSamples;
  groupOf: Record<EmpireId, Group>;
  raceOf: Record<EmpireId, string>;
  final: GameState;
  /** Verfall über der Kapazität (Phase 77): Ereignisse und verlorene Schiffe je Gruppe */
  decay: Record<Group, { events: number; ships: number }>;
  /** Abriss und Schiffstausch (Phase 79): abgerissene Gebäude, entlassene Schiffe */
  rebuild: Record<Group, { demolished: number; dismissed: number }>;
  /** Spezialschiff-Vergleich (Phase 115): Summen je KI-Rasse, nur mit --special */
  special?: SpecialStats;
  /** KI-Allianzen (Phase 127), nur mit --alliances */
  alliances?: AllianceStats;
  /** je Zeitabschnitt (--bucket) der Stand am Ende des Abschnitts (Phase 130) */
  samples: ProgressSample[];
  /** Späteinsteiger beim Beitritt (Phase 131), nur mit --late */
  late?: LateJoinSample;
  /** Strategie je KI-Imperium (Phase 133; ohne Strategie „standard“) */
  strategyOf: Record<EmpireId, AiStrategyId>;
  /** Markt (Phase 142): gehandelte Menge, Ausführung der KI-Angebote, Preis am Ende */
  market: MarketStats;
  /** Gegenschlag im Angriffsfenster, nur mit --counter */
  counter?: CounterRecord[];
}

/**
 * Spieler mit Verhalten „aktiv“: Ausbau wie die KI ihrer Rasse (seit Phase 79 mit Minenanteil nach Bedarf, Abriss und
 * Schiffstausch), aber ohne
 * Angriff, Spionage und Handel.
 */
function peacefulTurn(state: GameState, id: EmpireId): GameState {
  const profile = getAiProfile(state.empires[id]!);
  let s = aiUpdateDemand(state, id, profile);
  s = aiResearch(s, id, profile);
  s = aiDemolish(s, id, profile);
  // Phase 146: Ausbaustufen wie die KI
  s = aiDemolishSurplus(s, id, profile);
  s = aiUpgrade(s, id, profile);
  s = aiBuild(s, id, profile);
  s = aiBuildShips(s, id, profile);
  s = aiSwapShips(s, id, profile);
  return aiAnnex(s, id, profile);
}

/**
 * Eine Partie. Mit --special läuft sie mit früh erzwungenen Sonderprojekten und, bei `variant` „neutral“, mit
 * wirkungslosen Fähigkeiten der Spezialschiffe (withSpecialSetup).
 */
export function runSimulation(seed: number, options: SimulationOptions, variant: SpecialVariant = 'real', diplomacy = true): RunResult {
  const go = () => (options.special > 0 ? withSpecialSetup(variant, () => simulate(seed, options, diplomacy)) : simulate(seed, options, diplomacy));
  // --set außen, damit withSpecialSetup die geänderten Profile sichert und wiederherstellt (Phase 132)
  return options.set ? withSettings(parseSetList(options.set) as SetEntry[], go) : go();
}

/** Optionen des Basislaufs im A/B-Vergleich: gleich, nur ohne --set. */
export const baseOptions = (o: SimulationOptions): SimulationOptions => ({ ...o, set: '', ab: 0 });

/** Läufe aller Seeds einer Variante: wirksam, mit --special neutral, mit --alliances ohne Diplomatie. */
interface RunBundle {
  runs: RunResult[];
  neutral: RunResult[];
  peaceful: RunResult[];
}

function simulate(seed: number, options: SimulationOptions, diplomacy: boolean): RunResult {
  const players: { name: string; race: RaceId; isAI: boolean; group: Group }[] = [];
  aiRaceList(options).forEach((race, i) => players.push({ name: `KI ${i + 1}`, race, isAI: true, group: 'KI' }));
  for (const group of ['passiv', 'aktiv'] as const) {
    for (let i = 0; i < options.players; i++) players.push({ name: `${group} ${i + 1}`, race: playerRace(options, group, seed, i), isAI: false, group });
  }
  let s = createInitialState({ seed, players: players.map(({ name, race, isAI }) => ({ name, race, isAI })) });
  if (options.aiAllianceSize > 0) s = withRules(s, { aiAllianceMaxMembers: options.aiAllianceSize });
  if (options.aiAllianceShare >= 0) s = withRules(s, { aiAllianceMaxShare: options.aiAllianceShare });
  let ids = Object.keys(s.empires).sort();
  const groupOf: Record<EmpireId, Group> = {};
  const raceOf: Record<EmpireId, string> = {};
  ids.forEach((id, i) => {
    groupOf[id] = players[i]!.group;
    raceOf[id] = players[i]!.race;
  });
  // Strategien (Phase 133): KI je Rasse reihum bzw. fest, aktive Spieler per --active-strategy
  const strategyOf: Record<EmpireId, AiStrategyId> = {};
  const perRace = new Map<string, number>();
  const assign = (id: EmpireId, strategy: AiStrategyId | undefined) => {
    // standard = Rassenprofil, dafür kein Feld
    if (strategy && strategy !== 'standard') s = updateEmpire(s, id, (e) => ({ ...e, aiStrategy: strategy }));
  };
  const activeStrategy = options.activeStrategy ? (options.activeStrategy as AiStrategyId) : undefined;
  for (const id of ids) {
    if (groupOf[id] === 'KI') {
      const k = perRace.get(raceOf[id]!) ?? 0;
      perRace.set(raceOf[id]!, k + 1);
      const strategy = aiStrategyFor(options, raceOf[id] as RaceId, k);
      assign(id, strategy);
      strategyOf[id] = strategy ?? 'standard';
    } else if (groupOf[id] === 'aktiv') assign(id, activeStrategy);
  }

  const actions: HostileAction[] = [];
  const decay = emptyByGroup(() => ({ events: 0, ships: 0 }));
  const rebuild = emptyByGroup(() => ({ demolished: 0, dismissed: 0 }));
  let lastEventId = 0;
  const special: SpecialStats | undefined = options.special > 0 ? {} : undefined;
  const isAi = (id: EmpireId) => groupOf[id] === 'KI';
  const allianceChanges = { founded: 0, left: 0, kicked: 0 };
  const market = emptyMarketStats();
  const collect = () => {
    const fresh = getHostileActions(s, lastEventId);
    actions.push(...fresh);
    for (const e of s.events) {
      if (e.id <= lastEventId) continue;
      collectMarketEvent(market, e, isAi);
      if (special && isAi(e.empireId)) collectSpecialEvent(special, s, e, raceOf[e.empireId]!);
      if (e.type === 'BUILDINGS_DEMOLISHED') rebuild[groupOf[e.empireId]!].demolished += e.count;
      if (e.type === 'SHIPS_DISMISSED') rebuild[groupOf[e.empireId]!].dismissed += e.count;
      if (e.type === 'ALLIANCE' && e.subjectId === e.empireId && (e.change === 'founded' || e.change === 'left' || e.change === 'kicked')) allianceChanges[e.change]++;
      if (e.type !== 'SHIPS_DECAYED') continue;
      const d = decay[groupOf[e.empireId]!];
      d.events++;
      d.ships += countShips(e.ships);
    }
    lastEventId = s.events.reduce((max, e) => Math.max(max, e.id), lastEventId);
  };
  const theft: TheftSamples = { stock: emptyByGroup(() => []), gain: emptyByGroup(() => []), bunkered: emptyByGroup(() => []) };
  const diagnose: DiagnoseSamples = { defensePerQuadrant: {}, pairs: {}, withIntel: {}, ratioEstimated: {}, ratioReal: {} };
  const samples: ProgressSample[] = [];
  let late: LateJoinSample | undefined;
  const counter = options.counter > 0 ? new CounterTracker((id) => groupOf[id] === 'KI') : undefined;
  for (let t = 0; t < options.ticks; t++) {
    if (options.late > 0 && t === options.late) {
      // Späteinsteiger treten wie live per addEmpire bei (Phase 131); abwechselnd je Verhalten, weil jeder Beitritt den
      // Durchschnitt und damit den Quadranten-Bonus der folgenden senkt
      late = { tick: s.tick, empires: {} };
      for (let i = 0; i < options.latePlayers; i++) {
        for (const behavior of ['passiv', 'aktiv'] as const) {
          const race = playerRace(options, behavior, seed, options.players + i);
          const added = addEmpire(s, { name: `spät-${behavior} ${i + 1}`, race, isAI: false });
          s = added.state;
          if (behavior === 'aktiv') assign(added.empireId, activeStrategy);
          groupOf[added.empireId] = `spät-${behavior}`;
          raceOf[added.empireId] = race;
          const e = s.empires[added.empireId]!;
          late.empires[e.id] = { quadrants: e.quadrants, score: getEmpireScore(e), protectedUntilTick: e.protectedUntilTick };
        }
      }
      ids = Object.keys(s.empires).sort();
    }
    if (options.diagnose > 0 && t > 0 && t % options.diagnose === 0) sampleDiagnose(s, ids, groupOf, diagnose);
    if (options.theft > 0 && t > 0 && t % options.theft === 0) sampleTheft(s, ids, groupOf, theft);
    s = runAiTurns(s, { diplomacy });
    for (const id of ids) if (groupOf[id] === 'aktiv' || groupOf[id] === 'spät-aktiv') s = peacefulTurn(s, id);
    collect();
    if (special) collectSpecialTick(special, s, isAi);
    counter?.beforeTick(s);
    s = advanceTick(s);
    collect();
    counter?.afterTick(s);
    // Ende eines Zeitabschnitts (oder des Laufs): Stand aller Imperien
    if ((t + 1) % options.bucket === 0 || t + 1 === options.ticks) samples.push({ from: t - (t % options.bucket), empires: sampleEmpires(s, ids) });
  }
  if (special) collectSpecialFinal(special, s, isAi);
  collectMarketFinal(market, s);
  const alliances = options.alliances > 0 ? { ...collectAllianceStats(s, groupOf, actions), ...allianceChanges } : undefined;
  return { actions, theft, diagnose, groupOf, raceOf, final: s, decay, rebuild, samples, strategyOf, market, ...(late ? { late } : {}), ...(counter ? { counter: counter.finish() } : {}), ...(special ? { special } : {}), ...(alliances ? { alliances } : {}) };
}

/** Wert von Credits, Titanium und Nexium in Credits zum aktuellen Durchschnittspreis der Märkte. */
const valueOf = (state: GameState, r: { credits: number; titanium: number; nexium?: number }) =>
  r.credits + r.titanium * state.markets.titanium.referencePrice + (r.nexium ?? 0) * state.markets.nexium.referencePrice;
const incomeOf = (state: GameState, e: Empire) => Math.max(1, valueOf(state, { credits: getCreditsPerTick(e), titanium: getTitaniumPerTick(e) }));

/** Punkte-Teile, Vorrat und Einkommen je Imperium (Phase 130). */
function sampleEmpires(state: GameState, ids: readonly EmpireId[]): Record<EmpireId, EmpireSample> {
  const out: Record<EmpireId, EmpireSample> = {};
  for (const id of ids) {
    const e = state.empires[id]!;
    const facilities = Object.fromEntries(
      UPGRADABLE_BUILDING_IDS.map((b) => [b, { share: e.quadrants > 0 ? e.buildings[b] / e.quadrants : 0, level: getBuildingLevel(e, b) }]),
    ) as EmpireSample['facilities'];
    out[id] = { quadrants: e.quadrants, score: getEmpireScoreParts(e), stock: { ...e.resources }, income: getResourceDeltaPerTick(e), facilities };
  }
  return out;
}

/** Eine Stichprobe der Raub-Auswertung: Vorrat jedes Ziels und Beute jedes KI-Diebs bei jedem Ziel. */
function sampleTheft(state: GameState, ids: readonly EmpireId[], groupOf: Record<EmpireId, Group>, out: TheftSamples): void {
  const thieves = ids.filter((id) => groupOf[id] === 'KI').map((id) => state.empires[id]!);
  for (const id of ids) {
    const target = state.empires[id]!;
    const group = groupOf[id]!;
    const total = valueOf(state, target.resources);
    out.stock[group].push(valueOf(state, getExposedResources(target)) / incomeOf(state, target));
    out.bunkered[group].push(total > 0 ? valueOf(state, getBunkerProtection(target)) / total : 0);
    for (const thief of thieves) {
      if (thief.id === id) continue;
      const spies = thief.ships[getSpyShipType(thief.race)] ?? 0;
      out.gain[group].push(valueOf(state, getTheftAmount(thief, target, spies)) / incomeOf(state, thief));
    }
  }
}

/** Eine Diagnose-Stichprobe (Phase 80): Verteidigung der KI-Ziele und was KI-Angreifer über sie wissen. */
function sampleDiagnose(state: GameState, ids: readonly EmpireId[], groupOf: Record<EmpireId, Group>, out: DiagnoseSamples): void {
  const push = (map: Record<string, number[]>, race: string, value: number) => (map[race] ??= []).push(value);
  const ais = ids.filter((id) => groupOf[id] === 'KI').map((id) => state.empires[id]!);
  for (const target of ais) push(out.defensePerQuadrant, target.race, getDefensePower(target) / Math.max(1, target.quadrants));
  for (const attacker of ais) {
    const power = getFleetAttackPower(attacker, chooseAttackFleet(attacker));
    if (power <= 0) continue;
    for (const target of ais) {
      if (target.id === attacker.id || !checkCanAttack(state, attacker.id, target.id).ok) continue;
      out.pairs[target.race] = (out.pairs[target.race] ?? 0) + 1;
      push(out.ratioReal, target.race, power / Math.max(1, getDefensePower(target)));
      if (!aiFreshIntel(state, attacker, target.id)) continue;
      out.withIntel[target.race] = (out.withIntel[target.race] ?? 0) + 1;
      push(out.ratioEstimated, target.race, power / Math.max(1, aiEstimatedDefense(state, attacker, target.id) ?? 0));
    }
  }
}

const USAGE =
  'Aufruf: npm run simulate [-- --ticks N --seeds N --ai N --players N --bucket N --theft N --diagnose N --jobs N --special 1 --alliances 1 --ai-alliance-size N --ai-alliance-share N --detail 1 --ai-races R[:N],… --passive-races R,… --active-races R,… --late T --late-players N --set pfad=wert,… --ab 1 --strategies 1 --strategy R:S,… --active-strategy S --counter 1 --save] | npm run simulate:reference';

/** Schalter ohne Wert (Phase 129): --save speichert im Archiv, --reference rechnet den Referenzlauf und speichert ihn. */
export function splitFlags(args: readonly string[]): { args: string[]; save: boolean } {
  const reference = args.includes('--reference');
  const rest = args.filter((a) => a !== '--save' && a !== '--reference');
  return { args: reference ? [...REFERENCE_ARGS, ...rest] : rest, save: reference || args.includes('--save') };
}

/** Speichert einen Lauf im Archiv des Repos (Phase 129); in Tests ersetzt. */
export type SaveRun = (input: SaveInput) => string;

const saveInRepo: SaveRun = (input) => {
  const root = repoRoot();
  return saveSimulation(input, { root, git: readGit(root), now: new Date(), version: rootVersion(root) });
};

/** Ausgabe und auf Wunsch Speichern; gemeinsam für die Läufe nacheinander und parallel. */
function finish(
  main: RunBundle,
  options: SimulationOptions,
  run: { save: boolean; startedAt: number },
  out: (line: string) => void,
  save: SaveRun,
  base?: RunBundle,
): number {
  const summary = summarizeSimulation(main.runs, options, main.neutral, main.peaceful);
  const lines = formatSummary(summary);
  if (base) {
    // A/B (Phase 132): Basis ohne --set auf denselben Seeds, Vergleich wie simulate:compare
    summary.ab = summarizeSimulation(base.runs, baseOptions(options), base.neutral, base.peaceful);
    const { ab, ...changed } = summary;
    lines.push('', `A/B auf denselben Seeds: a = ohne, b = mit --set ${options.set}`, ...compareSummaryLines(ab, changed, { min: AB_MIN_PERCENT, all: false }));
  }
  for (const line of lines) out(line);
  if (run.save) {
    const file = save({ summary, lines, options, defaults: DEFAULT_SIMULATION, runtimeMs: performance.now() - run.startedAt });
    out('');
    out(`Gespeichert: ${file} (+ .txt)`);
  }
  return 0;
}

/** Schwelle des A/B-Vergleichs in Prozent (wie simulate:compare ohne --min) */
const AB_MIN_PERCENT = 5;

export function parseSimulationArgs(args: readonly string[]): SimulationOptions | null {
  const parsed = parseSimulationArgsDetailed(args);
  return 'error' in parsed ? null : parsed.options;
}

/** Wie parseSimulationArgs, aber mit Fehlertext (z. B. unbekannte Rasse); null-Text = nur der Aufruf. */
export function parseSimulationArgsDetailed(args: readonly string[]): { options: SimulationOptions } | { error: string | null } {
  const options = { ...DEFAULT_SIMULATION };
  const given = new Set<string>();
  for (let i = 0; i < args.length; i += 2) {
    // --ai-alliance-size → aiAllianceSize
    const key = args[i]?.replace(/^--/, '').replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()) as keyof SimulationOptions | undefined;
    const raw = args[i + 1];
    if (!key || !(key in options) || raw === undefined) return { error: null };
    given.add(key);
    if (key === 'strategy') {
      const parsedStrategies = parseStrategyList(raw);
      if (typeof parsedStrategies === 'string') return { error: `--strategy: ${parsedStrategies}` };
      options.strategy = Object.entries(parsedStrategies).map(([race, st]) => `${race}:${st}`).join(',');
      continue;
    }
    if (key === 'activeStrategy') {
      if (!isStrategy(raw.trim())) return { error: `--active-strategy: ${unknownStrategy(raw.trim())}` };
      options.activeStrategy = raw.trim();
      continue;
    }
    if (key === 'set') {
      // mehrfach --set erlaubt; einheitliche Schreibweise
      const entries = parseSetList(options.set ? `${options.set},${raw}` : raw);
      if (typeof entries === 'string') return { error: `--set: ${entries}` };
      options.set = formatSetList(entries);
      continue;
    }
    if (isTextOption(key)) {
      const entries = parseRaceList(raw, key === 'aiRaces');
      if (typeof entries === 'string') return { error: `--${args[i]!.replace(/^--/, '')}: ${entries}` };
      // einheitliche Schreibweise (Dateiname, meta.options, compare)
      options[key] = entries.map((e) => (e.count === null ? e.race : `${e.race}:${e.count}`)).join(',');
      continue;
    }
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 0) return { error: null };
    options[key] = value;
  }
  if (options.aiRaces) {
    const entries = parseRaceList(options.aiRaces, true) as RaceEntry[];
    const fixed = entries.reduce((sum, e) => sum + (e.count ?? 0), 0);
    const roundRobin = entries.some((e) => e.count === null);
    if (!given.has('ai') && !roundRobin) options.ai = fixed;
    if (fixed > options.ai) return { error: `--ai-races: ${fixed} KI mit fester Anzahl, aber --ai ${options.ai}` };
    if (!roundRobin && fixed !== options.ai) return { error: `--ai-races: ${fixed} KI mit fester Anzahl, aber --ai ${options.ai} (Rest braucht Rassen ohne Anzahl)` };
  }
  if (options.ticks < 1 || options.seeds < 1 || options.bucket < 1 || options.ai + options.players < 1) return { error: null };
  if (options.late > 0 && (options.late >= options.ticks || options.latePlayers < 1)) return { error: '--late muss vor dem Ende liegen (kleiner als --ticks), --late-players ab 1' };
  const size = options.aiAllianceSize;
  if (size !== 0 && (size < AI_ALLIANCE_MAX_MEMBERS_MIN || size > AI_ALLIANCE_MAX_MEMBERS_MAX)) return { error: null };
  if (options.aiAllianceShare > AI_ALLIANCE_MAX_SHARE_PERCENT_MAX) return { error: null };
  if (options.ab > 0 && !options.set) return { error: '--ab 1 braucht mindestens ein --set' };
  return { options };
}

export function runSimulateCommand(
  rawArgs: readonly string[],
  out: (line: string) => void,
  err: (line: string) => void,
  save: SaveRun = saveInRepo,
  startedAt: number = performance.now(),
): number {
  const flags = splitFlags(rawArgs);
  const parsed = parseSimulationArgsDetailed(flags.args);
  if ('error' in parsed) {
    if (parsed.error) err(parsed.error);
    err(USAGE);
    return 2;
  }
  const options = parsed.options;
  const all = (o: SimulationOptions): RunBundle => {
    const bundle: RunBundle = { runs: [], neutral: [], peaceful: [] };
    for (let seed = 1; seed <= o.seeds; seed++) {
      bundle.runs.push(runSimulation(seed, o));
      if (o.special > 0) bundle.neutral.push(runSimulation(seed, o, 'neutral'));
      if (o.alliances > 0) bundle.peaceful.push(runSimulation(seed, o, 'real', false));
    }
    return bundle;
  };
  return finish(all(options), options, { save: flags.save, startedAt }, out, save, options.ab > 0 ? all(baseOptions(options)) : undefined);
}

/** Anzahl Worker für die Seeds: --jobs oder automatisch (je Seed einer, höchstens Kerne − 1). */
export function simulationJobs(options: SimulationOptions, cores: number = availableParallelism()): number {
  const wanted = options.jobs > 0 ? options.jobs : Math.max(1, cores - 1);
  return Math.max(1, Math.min(wanted, options.seeds));
}

interface WorkerTask {
  simulateSeed: number;
  options: SimulationOptions;
  variant: SpecialVariant;
  /** false: ohne KI-Diplomatie (Vergleich mit --alliances) */
  diplomacy: boolean;
}

/** Rechnet einen Seed in einem Worker-Thread (dieselbe Datei, siehe unten). */
function runSimulationInWorker(seed: number, options: SimulationOptions, variant: SpecialVariant = 'real', diplomacy = true): Promise<RunResult> {
  return new Promise((done, fail) => {
    const task: WorkerTask = { simulateSeed: seed, options, variant, diplomacy };
    const worker = new Worker(new URL(import.meta.url), { workerData: task });
    worker.once('message', (result: RunResult) => done(result));
    worker.once('error', fail);
    worker.once('exit', (code) => {
      if (code !== 0) fail(new Error(`Simulation Seed ${seed}: Worker beendet mit Code ${code}`));
    });
  });
}

/** Wie runSimulateCommand, aber die Seeds parallel in Worker-Threads (Kommandozeile). */
export async function runSimulateCommandParallel(
  rawArgs: readonly string[],
  out: (line: string) => void,
  err: (line: string) => void,
): Promise<number> {
  const startedAt = performance.now();
  const flags = splitFlags(rawArgs);
  const parsed = parseSimulationArgsDetailed(flags.args);
  if ('error' in parsed) {
    if (parsed.error) err(parsed.error);
    err(USAGE);
    return 2;
  }
  const options = parsed.options;
  const jobs = simulationJobs(options);
  if (jobs <= 1) return runSimulateCommand(rawArgs, out, err, saveInRepo, startedAt);
  const bundle = (): RunBundle => ({ runs: new Array<RunResult>(options.seeds), neutral: [], peaceful: [] });
  const main = bundle();
  const base = options.ab > 0 ? bundle() : undefined;
  // je Seed eine Aufgabe, mit --special zusätzlich die neutrale Variante, mit --alliances die ohne Diplomatie, mit --ab alles
  // noch einmal ohne --set
  const tasks: { seed: number; variant: SpecialVariant; diplomacy: boolean; target: RunBundle; options: SimulationOptions }[] = [];
  for (const [target, o] of base ? ([[main, options], [base, baseOptions(options)]] as const) : ([[main, options]] as const)) {
    for (let seed = 1; seed <= options.seeds; seed++) {
      tasks.push({ seed, variant: 'real', diplomacy: true, target, options: o });
      if (options.special > 0) tasks.push({ seed, variant: 'neutral', diplomacy: true, target, options: o });
      if (options.alliances > 0) tasks.push({ seed, variant: 'real', diplomacy: false, target, options: o });
    }
  }
  let next = 0;
  const lane = async () => {
    while (next < tasks.length) {
      const { seed, variant, diplomacy, target, options: o } = tasks[next++]!;
      const result = await runSimulationInWorker(seed, o, variant, diplomacy);
      (!diplomacy ? target.peaceful : variant === 'real' ? target.runs : target.neutral)[seed - 1] = result;
    }
  };
  await Promise.all(Array.from({ length: simulationJobs({ ...options, seeds: tasks.length }) }, lane));
  return finish(main, options, { save: flags.save, startedAt }, out, saveInRepo, base);
}

const task = workerData as WorkerTask | undefined;
if (!isMainThread && parentPort && task?.simulateSeed) {
  parentPort.postMessage(runSimulation(task.simulateSeed, task.options, task.variant, task.diplomacy));
} else if (isMainThread && process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runSimulateCommandParallel(process.argv.slice(2), (l) => console.log(l), (l) => console.error(l)).then(
    (code) => {
      process.exitCode = code;
    },
    (error: unknown) => {
      console.error(error);
      process.exitCode = 1;
    },
  );
}
