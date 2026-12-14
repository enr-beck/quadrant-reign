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
 */
import { availableParallelism } from 'node:os';
import { pathToFileURL } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { resolve } from 'node:path';
import {
  advanceTick,
  AI_PROFILES,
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
  aiResearch,
  aiSwapShips,
  aiUpdateDemand,
  countShips,
  createInitialState,
  getCreditsPerTick,
  getEmpireScore,
  getExposedResources,
  getBunkerProtection,
  getSpyShipType,
  getTheftAmount,
  getHostileActions,
  getTitaniumPerTick,
  RACE_IDS,
  RESEARCH_IDS,
  runAiTurns,
  withRules,
  AI_ALLIANCE_MAX_MEMBERS_MAX,
  AI_ALLIANCE_MAX_MEMBERS_MIN,
  AI_ALLIANCE_MAX_SHARE_PERCENT_MAX,
  type Empire,
  type EmpireId,
  type GameState,
  type HostileAction,
  type HostileKind,
} from '@quadrant-reign/game-core';
import { collectAllianceStats, formatAlliances, type AllianceStats } from './simulateAlliances';
import { collectSpecialEvent, collectSpecialFinal, collectSpecialTick, formatSpecial, withSpecialSetup, type SpecialStats, type SpecialVariant } from './simulateSpecial';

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
}

export const DEFAULT_SIMULATION: SimulationOptions = { ticks: 600, seeds: 5, ai: 20, players: 2, bucket: 100, theft: 0, diagnose: 0, jobs: 0, special: 0, alliances: 0, aiAllianceSize: 0, aiAllianceShare: -1 };

type Group = 'KI' | 'passiv' | 'aktiv';
const GROUPS: readonly Group[] = ['KI', 'passiv', 'aktiv'];
const KINDS: readonly HostileKind[] = ['attack', 'recon', 'theft', 'sabotage'];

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

interface RunResult {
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
}

/**
 * Spieler mit Verhalten „aktiv“: Ausbau wie die KI ihrer Rasse (seit Phase 79 mit Minenanteil nach Bedarf, Abriss und
 * Schiffstausch), aber ohne
 * Angriff, Spionage und Handel.
 */
function peacefulTurn(state: GameState, id: EmpireId): GameState {
  const profile = AI_PROFILES[state.empires[id]!.race];
  let s = aiUpdateDemand(state, id, profile);
  s = aiResearch(s, id, profile);
  s = aiDemolish(s, id, profile);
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
  return options.special > 0 ? withSpecialSetup(variant, () => simulate(seed, options, diplomacy)) : simulate(seed, options, diplomacy);
}

function simulate(seed: number, options: SimulationOptions, diplomacy: boolean): RunResult {
  const players: { name: string; race: (typeof RACE_IDS)[number]; isAI: boolean; group: Group }[] = [];
  for (let i = 0; i < options.ai; i++) players.push({ name: `KI ${i + 1}`, race: RACE_IDS[i % RACE_IDS.length]!, isAI: true, group: 'KI' });
  for (const group of ['passiv', 'aktiv'] as const) {
    for (let i = 0; i < options.players; i++) {
      players.push({ name: `${group} ${i + 1}`, race: RACE_IDS[(seed + i) % RACE_IDS.length]!, isAI: false, group });
    }
  }
  let s = createInitialState({ seed, players: players.map(({ name, race, isAI }) => ({ name, race, isAI })) });
  if (options.aiAllianceSize > 0) s = withRules(s, { aiAllianceMaxMembers: options.aiAllianceSize });
  if (options.aiAllianceShare >= 0) s = withRules(s, { aiAllianceMaxShare: options.aiAllianceShare });
  const ids = Object.keys(s.empires).sort();
  const groupOf: Record<EmpireId, Group> = {};
  const raceOf: Record<EmpireId, string> = {};
  ids.forEach((id, i) => {
    groupOf[id] = players[i]!.group;
    raceOf[id] = players[i]!.race;
  });

  const actions: HostileAction[] = [];
  const decay: Record<Group, { events: number; ships: number }> = { KI: { events: 0, ships: 0 }, passiv: { events: 0, ships: 0 }, aktiv: { events: 0, ships: 0 } };
  const rebuild: Record<Group, { demolished: number; dismissed: number }> = {
    KI: { demolished: 0, dismissed: 0 },
    passiv: { demolished: 0, dismissed: 0 },
    aktiv: { demolished: 0, dismissed: 0 },
  };
  let lastEventId = 0;
  const special: SpecialStats | undefined = options.special > 0 ? {} : undefined;
  const isAi = (id: EmpireId) => groupOf[id] === 'KI';
  const allianceChanges = { founded: 0, left: 0, kicked: 0 };
  const collect = () => {
    const fresh = getHostileActions(s, lastEventId);
    actions.push(...fresh);
    for (const e of s.events) {
      if (e.id <= lastEventId) continue;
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
  const theft: TheftSamples = { stock: { KI: [], passiv: [], aktiv: [] }, gain: { KI: [], passiv: [], aktiv: [] }, bunkered: { KI: [], passiv: [], aktiv: [] } };
  const diagnose: DiagnoseSamples = { defensePerQuadrant: {}, pairs: {}, withIntel: {}, ratioEstimated: {}, ratioReal: {} };
  for (let t = 0; t < options.ticks; t++) {
    if (options.diagnose > 0 && t > 0 && t % options.diagnose === 0) sampleDiagnose(s, ids, groupOf, diagnose);
    if (options.theft > 0 && t > 0 && t % options.theft === 0) sampleTheft(s, ids, groupOf, theft);
    s = runAiTurns(s, { diplomacy });
    for (const id of ids) if (groupOf[id] === 'aktiv') s = peacefulTurn(s, id);
    collect();
    if (special) collectSpecialTick(special, s, isAi);
    s = advanceTick(s);
    collect();
  }
  if (special) collectSpecialFinal(special, s, isAi);
  const alliances = options.alliances > 0 ? { ...collectAllianceStats(s, groupOf, actions), ...allianceChanges } : undefined;
  return { actions, theft, diagnose, groupOf, raceOf, final: s, decay, rebuild, ...(special ? { special } : {}), ...(alliances ? { alliances } : {}) };
}

/** Wert von Credits, Titanium und Nexium in Credits zum aktuellen Durchschnittspreis der Märkte. */
const valueOf = (state: GameState, r: { credits: number; titanium: number; nexium?: number }) =>
  r.credits + r.titanium * state.markets.titanium.referencePrice + (r.nexium ?? 0) * state.markets.nexium.referencePrice;
const incomeOf = (state: GameState, e: Empire) => Math.max(1, valueOf(state, { credits: getCreditsPerTick(e), titanium: getTitaniumPerTick(e) }));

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

/** Perzentil (0–1) einer Liste, ohne sie zu verändern. */
function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]!;
}

/** Kurzname einer Forschung für die Tabelle (Anfangsbuchstaben der Wörter, z. B. economicDevelopment → eD). */
const researchShort = (id: string) => id.replace(/^(.)[a-z]*/, '$1').replace(/([A-Z])[a-z]*/g, '$1').padStart(3);

const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)} %` : '–');
const num = (n: number, digits = 1) => n.toFixed(digits).replace(/\.0+$/, '');

/** Auswertung mehrerer Läufe als Textzeilen. */
export function formatSimulation(runs: readonly RunResult[], options: SimulationOptions): string[] {
  const out: string[] = [];
  const seeds = runs.length;
  const perGroup = { KI: options.ai, passiv: options.players, aktiv: options.players } as Record<Group, number>;
  out.push(`Simulation: ${seeds} Seeds × ${options.ticks} Ticks, ${options.ai} KI, je ${options.players} passive und aktive Spieler`);
  out.push('');

  // 1. Täter → Ziel je Art, mit Erfolgsquote
  out.push('Aktionen je Art (Täter → Ziel), Summe über alle Seeds, Erfolgsquote in Klammern:');
  for (const kind of KINDS) {
    const cells = GROUPS.map((target) => {
      const list = runs.flatMap((r) => r.actions.filter((a) => a.kind === kind && r.groupOf[a.targetId] === target));
      return `→ ${target}: ${list.length} (${pct(list.filter((a) => a.success).length, list.length)})`;
    });
    out.push(`  ${kind.padEnd(9)} ${cells.join('   ')}`);
  }
  out.push('');

  // 2. Je Ziel-Imperium: wie oft getroffen, je 100 Ticks
  out.push('Je Ziel-Imperium und 100 Ticks (Durchschnitt), erster Treffer (frühester Tick über alle Seeds):');
  for (const group of GROUPS) {
    const per100 = (kind: HostileKind | 'spy') => {
      const n = runs.reduce(
        (sum, r) =>
          sum + r.actions.filter((a) => r.groupOf[a.targetId] === group && (kind === 'spy' ? a.kind !== 'attack' : a.kind === kind)).length,
        0,
      );
      return n / (seeds * perGroup[group]) / (options.ticks / 100);
    };
    const first = (attack: boolean) => {
      const ticks = runs.flatMap((r) => r.actions.filter((a) => r.groupOf[a.targetId] === group && (a.kind === 'attack') === attack).map((a) => a.tick));
      return ticks.length > 0 ? String(Math.min(...ticks)) : '–';
    };
    out.push(
      `  ${group.padEnd(7)} Angriffe ${num(per100('attack'), 2).padStart(5)}  Spionage ${num(per100('spy'), 2).padStart(5)}` +
        `   erster Angriff Tick ${first(true).padStart(4)}, erste Spionage Tick ${first(false).padStart(4)}`,
    );
  }
  out.push('');

  // 3. Verlauf: Angriffe und Spionage je Zeitabschnitt und Zielgruppe
  out.push(`Verlauf je ${options.bucket} Ticks (Summe über alle Seeds): Angriffe / Spionage auf KI | passiv | aktiv`);
  for (let from = 0; from < options.ticks; from += options.bucket) {
    const cells = GROUPS.map((group) => {
      const inBucket = runs.flatMap((r) => r.actions.filter((a) => a.tick >= from && a.tick < from + options.bucket && r.groupOf[a.targetId] === group));
      const attacks = inBucket.filter((a) => a.kind === 'attack').length;
      return `${String(attacks).padStart(4)} / ${String(inBucket.length - attacks).padEnd(5)}`;
    });
    out.push(`  Tick ${String(from).padStart(5)}–${String(from + options.bucket - 1).padEnd(5)} ${cells.join(' | ')}`);
  }
  out.push('');

  // 4. Kampfbilanz je KI-Rasse (je Imperium): eigene Angriffe, Siegquote, davon auf Spieler, erlittene Angriffe
  // (von allen Tätern), Abwehrquote, eroberte und verlorene Quadranten
  out.push('Kampfbilanz je KI-Rasse (Durchschnitt je Imperium): Angriffe (Siege), davon auf Spieler, erlitten (abgewehrt), Quadranten erobert / verloren');
  for (const race of RACE_IDS) {
    const isRace = (r: RunResult, id: EmpireId) => r.groupOf[id] === 'KI' && r.raceOf[id] === race;
    const count = runs.reduce((sum, r) => sum + Object.keys(r.groupOf).filter((id) => isRace(r, id)).length, 0);
    if (count === 0) continue;
    const attacks = runs.flatMap((r) => r.actions.filter((a) => a.kind === 'attack' && isRace(r, a.actorId)).map((a) => ({ a, r })));
    const suffered = runs.flatMap((r) => r.actions.filter((a) => a.kind === 'attack' && isRace(r, a.targetId)));
    const conquered = (list: readonly HostileAction[]) => list.reduce((sum, a) => sum + (a.kind === 'attack' ? a.quadrantsConquered : 0), 0);
    const won = attacks.filter(({ a }) => a.success).length;
    const onPlayers = attacks.filter(({ a, r }) => r.groupOf[a.targetId] !== 'KI').length;
    const repelled = suffered.filter((a) => !a.success).length;
    const per = (n: number) => num(n / count).padStart(7);
    out.push(
      `  ${race.padEnd(11)} ${per(attacks.length)} (${pct(won, attacks.length).padStart(5)})  Spieler ${per(onPlayers)}   ` +
        `erlitten ${per(suffered.length)} (${pct(repelled, suffered.length).padStart(5)})   Quadr. ${per(conquered(attacks.map(({ a }) => a)))} / ${per(conquered(suffered))}`,
    );
  }
  out.push('');

  // 5. Stand am Ende: Quadranten und Punkte je Gruppe
  out.push('Stand am Ende (Durchschnitt je Imperium):');
  for (const group of GROUPS) {
    const empires = runs.flatMap((r) => Object.values(r.final.empires).filter((e) => r.groupOf[e.id] === group));
    const avg = (f: (e: (typeof empires)[number]) => number) => empires.reduce((sum, e) => sum + f(e), 0) / Math.max(1, empires.length);
    out.push(`  ${group.padEnd(7)} Quadranten ${num(avg((e) => e.quadrants)).padStart(7)}   Punkte ${num(avg(getEmpireScore), 0).padStart(8)}`);
  }
  out.push('');

  // 5b. Verfall über der Kapazität (Phase 77)
  out.push('Verfall über der Kapazität (Summe über alle Seeds): Ticks mit Verfall, verlorene Schiffe');
  for (const group of GROUPS) {
    const events = runs.reduce((sum, r) => sum + r.decay[group].events, 0);
    const ships = runs.reduce((sum, r) => sum + r.decay[group].ships, 0);
    out.push(`  ${group.padEnd(7)} ${String(events).padStart(6)} Ticks   ${String(ships).padStart(7)} Schiffe`);
  }
  out.push('');

  // 5c. Abriss und Schiffstausch (Phase 79)
  out.push('Abriss und Schiffstausch (Summe über alle Seeds): abgerissene Minen/Raumhäfen, entlassene Schiffe');
  for (const group of GROUPS) {
    const demolished = runs.reduce((sum, r) => sum + r.rebuild[group].demolished, 0);
    const dismissed = runs.reduce((sum, r) => sum + r.rebuild[group].dismissed, 0);
    out.push(`  ${group.padEnd(7)} ${String(demolished).padStart(7)} Gebäude   ${String(dismissed).padStart(7)} Schiffe`);
  }
  out.push('');

  // 6. Wirtschaft und Forschung je Rasse am Ende: KI (Phase 50) und aktive Spieler (gleiches Verhalten für alle Rassen,
  // zeigt die Stärke der Rasse ohne KI-Profil; mit --players 10 kommt jede Rasse in jedem Seed vor)
  const raceTable = (group: Group, title: string) => {
    out.push(`${title} am Ende (Durchschnitt): Quadranten, Punkte, Credits/Tick, Titanium/Tick, Forschungsstufen`);
    out.push(`  ${''.padEnd(11)} ${'Quadr.'.padStart(7)} ${'Punkte'.padStart(8)} ${'Cr/T'.padStart(6)} ${'Ti/T'.padStart(6)} ${'Σ F.'.padStart(5)}   ${RESEARCH_IDS.map(researchShort).join(' ')}`);
    for (const race of RACE_IDS) {
      const empires = runs.flatMap((r) => Object.values(r.final.empires).filter((e) => r.groupOf[e.id] === group && e.race === race));
      if (empires.length === 0) continue;
      const avg = (f: (e: (typeof empires)[number]) => number) => empires.reduce((sum, e) => sum + f(e), 0) / empires.length;
      const levels = RESEARCH_IDS.map((r) => num(avg((e) => e.research[r])).padStart(researchShort(r).length));
      const total = avg((e) => RESEARCH_IDS.reduce((sum, r) => sum + e.research[r], 0));
      out.push(
        `  ${race.padEnd(11)} ${num(avg((e) => e.quadrants)).padStart(7)} ${num(avg(getEmpireScore), 0).padStart(8)} ` +
          `${num(avg(getCreditsPerTick), 0).padStart(6)} ${num(avg(getTitaniumPerTick), 0).padStart(6)} ${num(total).padStart(5)}   ${levels.join(' ')}`,
      );
    }
  };
  raceTable('KI', 'Je KI-Rasse');
  if (options.players > 0) {
    out.push('');
    raceTable('aktiv', 'Je Rasse der aktiven Spieler');
  }

  // 7. Diagnose je KI-Rasse als Ziel (Phase 80)
  if (options.diagnose > 0) {
    out.push('');
    out.push(`Diagnose je KI-Rasse als Ziel (Stichprobe alle ${options.diagnose} Ticks, Median über Stichproben und Seeds):`);
    out.push('  V/Q = Verteidigung je Quadrant; Bericht = Anteil der KI-Angreifer (mit Flotte, Ziel erlaubt) mit brauchbarem Bericht;');
    out.push('  A/V geschätzt bzw. echt = Angriffskraft der Angriffsflotte ÷ Verteidigung (Angriff ab attackMargin); Aufklärung = Missionen je Imperium (Erfolg)');
    out.push(`  ${''.padEnd(11)} ${'V/Q'.padStart(7)} ${'Bericht'.padStart(8)} ${'A/V geschätzt'.padStart(14)} ${'A/V echt'.padStart(9)} ${'≥ 1,15 echt'.padStart(12)}   Aufklärung`);
    for (const race of RACE_IDS) {
      const all = (key: 'defensePerQuadrant' | 'ratioEstimated' | 'ratioReal') => runs.flatMap((r) => r.diagnose[key][race] ?? []);
      const sum = (key: 'pairs' | 'withIntel') => runs.reduce((n, r) => n + (r.diagnose[key][race] ?? 0), 0);
      const count = runs.reduce((n, r) => n + Object.keys(r.groupOf).filter((id) => r.groupOf[id] === 'KI' && r.raceOf[id] === race).length, 0);
      if (count === 0) continue;
      const real = all('ratioReal');
      const recon = runs.flatMap((r) => r.actions.filter((a) => a.kind === 'recon' && r.groupOf[a.targetId] === 'KI' && r.raceOf[a.targetId] === race));
      out.push(
        `  ${race.padEnd(11)} ${num(percentile(all('defensePerQuadrant'), 0.5)).padStart(7)} ${pct(sum('withIntel'), sum('pairs')).padStart(8)} ` +
          `${num(percentile(all('ratioEstimated'), 0.5), 2).padStart(14)} ${num(percentile(real, 0.5), 2).padStart(9)} ` +
          `${pct(real.filter((v) => v >= 1.15).length, real.length).padStart(12)}   ${num(recon.length / count).padStart(6)} (${pct(recon.filter((a) => a.success).length, recon.length)})`,
      );
    }
  }

  // 8. Raub-Auswertung (Phase 68)
  if (options.theft > 0) {
    out.push('');
    out.push(`Raub-Auswertung (Stichprobe alle ${options.theft} Ticks): Median / 90. Perzentil`);
    out.push('  Vorrat = ungeschützter Vorrat in Ticks eigenen Einkommens; Beute = Raub eines KI-Diebs in Ticks seines Einkommens');
    for (const group of GROUPS) {
      const all = (key: keyof TheftSamples) => runs.flatMap((r) => r.theft[key][group]);
      const pair = (key: keyof TheftSamples, digits: number) =>
        `${num(percentile(all(key), 0.5), digits).padStart(7)} / ${num(percentile(all(key), 0.9), digits).padEnd(7)}`;
      out.push(`  ${group.padEnd(7)} Vorrat ${pair('stock', 1)}  Beute ${pair('gain', 2)}  im Bunker ${pct(percentile(all('bunkered'), 0.5), 1)}`);
    }
  }
  return out;
}

const USAGE = 'Aufruf: npm run simulate [-- --ticks N --seeds N --ai N --players N --bucket N --theft N --diagnose N --jobs N --special 1 --alliances 1 --ai-alliance-size N --ai-alliance-share N]';

export function parseSimulationArgs(args: readonly string[]): SimulationOptions | null {
  const options = { ...DEFAULT_SIMULATION };
  for (let i = 0; i < args.length; i += 2) {
    // --ai-alliance-size → aiAllianceSize
    const key = args[i]?.replace(/^--/, '').replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()) as keyof SimulationOptions | undefined;
    const value = Number(args[i + 1]);
    if (!key || !(key in options) || !Number.isInteger(value) || value < 0) return null;
    options[key] = value;
  }
  if (options.ticks < 1 || options.seeds < 1 || options.bucket < 1 || options.ai + options.players < 1) return null;
  const size = options.aiAllianceSize;
  if (size !== 0 && (size < AI_ALLIANCE_MAX_MEMBERS_MIN || size > AI_ALLIANCE_MAX_MEMBERS_MAX)) return null;
  if (options.aiAllianceShare > AI_ALLIANCE_MAX_SHARE_PERCENT_MAX) return null;
  return options;
}

export function runSimulateCommand(args: readonly string[], out: (line: string) => void, err: (line: string) => void): number {
  const options = parseSimulationArgs(args);
  if (!options) {
    err(USAGE);
    return 2;
  }
  const runs: RunResult[] = [];
  const neutral: RunResult[] = [];
  const peaceful: RunResult[] = [];
  for (let seed = 1; seed <= options.seeds; seed++) {
    runs.push(runSimulation(seed, options));
    if (options.special > 0) neutral.push(runSimulation(seed, options, 'neutral'));
    if (options.alliances > 0) peaceful.push(runSimulation(seed, options, 'real', false));
  }
  for (const line of formatAll(runs, neutral, options, peaceful)) out(line);
  return 0;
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

/** Normale Auswertung (wirksame Läufe), mit --special bzw. --alliances zusätzlich der Vergleich. */
function formatAll(runs: readonly RunResult[], neutral: readonly RunResult[], options: SimulationOptions, withoutDiplomacy: readonly RunResult[] = []): string[] {
  const lines = formatSimulation(runs, options);
  if (options.special > 0) lines.push(...formatSpecial(runs.map((r) => r.special ?? {}), neutral.map((r) => r.special ?? {})));
  if (options.alliances > 0) lines.push('', ...formatAlliances(runs.map((r) => r.alliances!), withoutDiplomacy.map((r) => r.alliances!)));
  return lines;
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
  args: readonly string[],
  out: (line: string) => void,
  err: (line: string) => void,
): Promise<number> {
  const options = parseSimulationArgs(args);
  if (!options) {
    err(USAGE);
    return 2;
  }
  const jobs = simulationJobs(options);
  if (jobs <= 1) return runSimulateCommand(args, out, err);
  const runs: RunResult[] = new Array<RunResult>(options.seeds);
  const neutral: RunResult[] = new Array<RunResult>(options.special > 0 ? options.seeds : 0);
  const peaceful: RunResult[] = new Array<RunResult>(options.alliances > 0 ? options.seeds : 0);
  // je Seed eine Aufgabe, mit --special zusätzlich die neutrale Variante, mit --alliances die ohne Diplomatie
  const tasks: { seed: number; variant: SpecialVariant; diplomacy: boolean }[] = [];
  for (let seed = 1; seed <= options.seeds; seed++) {
    tasks.push({ seed, variant: 'real', diplomacy: true });
    if (options.special > 0) tasks.push({ seed, variant: 'neutral', diplomacy: true });
    if (options.alliances > 0) tasks.push({ seed, variant: 'real', diplomacy: false });
  }
  let next = 0;
  const lane = async () => {
    while (next < tasks.length) {
      const { seed, variant, diplomacy } = tasks[next++]!;
      const result = await runSimulationInWorker(seed, options, variant, diplomacy);
      (!diplomacy ? peaceful : variant === 'real' ? runs : neutral)[seed - 1] = result;
    }
  };
  await Promise.all(Array.from({ length: simulationJobs({ ...options, seeds: tasks.length }) }, lane));
  for (const line of formatAll(runs, neutral, options, peaceful)) out(line);
  return 0;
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
