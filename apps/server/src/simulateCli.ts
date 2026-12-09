/**
 * Simulation einer Partie mit KI-Imperien und Spielern, um die Aggressivität der KI zu messen (Phase 38).
 *   npm run simulate                       Standard: 5 Seeds, 600 Ticks, 20 KI, 2 Spieler je Verhalten
 *   npm run simulate -- --ticks 1000 --seeds 3 --ai 30 --players 4
 * Spieler gibt es in zwei Verhalten: „passiv“ (tut nichts, wie ein Neuling, der nur schaut) und
 * „aktiv“ (baut, forscht, rüstet und expandiert wie die KI, greift aber nie an und spioniert nicht).
 * Gezählt werden alle Angriffe und Spionagemissionen über getHostileActions, wie im Server-Protokoll.
 */
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import {
  advanceTick,
  AI_PROFILES,
  aiAnnex,
  aiBuild,
  aiBuildShips,
  aiResearch,
  createInitialState,
  getCreditsPerTick,
  getEmpireScore,
  getHostileActions,
  getTitaniumPerTick,
  RACE_IDS,
  RESEARCH_IDS,
  runAiTurns,
  type EmpireId,
  type GameState,
  type HostileAction,
  type HostileKind,
} from '@quadrant-reign/game-core';

export interface SimulationOptions {
  ticks: number;
  seeds: number;
  ai: number;
  /** Spieler je Verhalten (also insgesamt doppelt so viele) */
  players: number;
  /** Breite der Zeitabschnitte in der Auswertung */
  bucket: number;
}

export const DEFAULT_SIMULATION: SimulationOptions = { ticks: 600, seeds: 5, ai: 20, players: 2, bucket: 100 };

type Group = 'KI' | 'passiv' | 'aktiv';
const GROUPS: readonly Group[] = ['KI', 'passiv', 'aktiv'];
const KINDS: readonly HostileKind[] = ['attack', 'recon', 'theft', 'sabotage'];

interface RunResult {
  actions: HostileAction[];
  groupOf: Record<EmpireId, Group>;
  raceOf: Record<EmpireId, string>;
  final: GameState;
}

/** Spieler mit Verhalten „aktiv“: Ausbau wie die KI ihrer Rasse, aber ohne Angriff, Spionage und Handel. */
function peacefulTurn(state: GameState, id: EmpireId): GameState {
  const profile = AI_PROFILES[state.empires[id]!.race];
  let s = aiResearch(state, id, profile);
  s = aiBuild(s, id, profile);
  s = aiBuildShips(s, id, profile);
  return aiAnnex(s, id, profile);
}

export function runSimulation(seed: number, options: SimulationOptions): RunResult {
  const players: { name: string; race: (typeof RACE_IDS)[number]; isAI: boolean; group: Group }[] = [];
  for (let i = 0; i < options.ai; i++) players.push({ name: `KI ${i + 1}`, race: RACE_IDS[i % RACE_IDS.length]!, isAI: true, group: 'KI' });
  for (const group of ['passiv', 'aktiv'] as const) {
    for (let i = 0; i < options.players; i++) {
      players.push({ name: `${group} ${i + 1}`, race: RACE_IDS[(seed + i) % RACE_IDS.length]!, isAI: false, group });
    }
  }
  let s = createInitialState({ seed, players: players.map(({ name, race, isAI }) => ({ name, race, isAI })) });
  const ids = Object.keys(s.empires).sort();
  const groupOf: Record<EmpireId, Group> = {};
  const raceOf: Record<EmpireId, string> = {};
  ids.forEach((id, i) => {
    groupOf[id] = players[i]!.group;
    raceOf[id] = players[i]!.race;
  });

  const actions: HostileAction[] = [];
  let lastEventId = 0;
  const collect = () => {
    const fresh = getHostileActions(s, lastEventId);
    actions.push(...fresh);
    lastEventId = s.events.reduce((max, e) => Math.max(max, e.id), lastEventId);
  };
  for (let t = 0; t < options.ticks; t++) {
    s = runAiTurns(s);
    for (const id of ids) if (groupOf[id] === 'aktiv') s = peacefulTurn(s, id);
    collect();
    s = advanceTick(s);
    collect();
  }
  return { actions, groupOf, raceOf, final: s };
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

  // 4. Angriffe je Rasse des Täters
  out.push('Angriffe je KI-Rasse (Summe), davon auf Spieler:');
  for (const race of RACE_IDS) {
    const list = runs.flatMap((r) => r.actions.filter((a) => a.kind === 'attack' && r.raceOf[a.actorId] === race && r.groupOf[a.actorId] === 'KI').map((a) => ({ a, r })));
    if (list.length === 0) continue;
    const onPlayers = list.filter(({ a, r }) => r.groupOf[a.targetId] !== 'KI').length;
    out.push(`  ${race.padEnd(11)} ${String(list.length).padStart(5)}   davon auf Spieler ${onPlayers}`);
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

  // 6. Wirtschaft und Forschung je KI-Rasse am Ende (Phase 50)
  out.push('Je KI-Rasse am Ende (Durchschnitt): Quadranten, Punkte, Credits/Tick, Titanium/Tick, Forschungsstufen');
  out.push(`  ${''.padEnd(11)} ${'Quadr.'.padStart(7)} ${'Punkte'.padStart(8)} ${'Cr/T'.padStart(6)} ${'Ti/T'.padStart(6)} ${'Σ F.'.padStart(5)}   ${RESEARCH_IDS.map(researchShort).join(' ')}`);
  for (const race of RACE_IDS) {
    const empires = runs.flatMap((r) => Object.values(r.final.empires).filter((e) => r.groupOf[e.id] === 'KI' && e.race === race));
    if (empires.length === 0) continue;
    const avg = (f: (e: (typeof empires)[number]) => number) => empires.reduce((sum, e) => sum + f(e), 0) / empires.length;
    const levels = RESEARCH_IDS.map((r) => num(avg((e) => e.research[r])).padStart(researchShort(r).length));
    const total = avg((e) => RESEARCH_IDS.reduce((sum, r) => sum + e.research[r], 0));
    out.push(
      `  ${race.padEnd(11)} ${num(avg((e) => e.quadrants)).padStart(7)} ${num(avg(getEmpireScore), 0).padStart(8)} ` +
        `${num(avg(getCreditsPerTick), 0).padStart(6)} ${num(avg(getTitaniumPerTick), 0).padStart(6)} ${num(total).padStart(5)}   ${levels.join(' ')}`,
    );
  }
  return out;
}

const USAGE = 'Aufruf: npm run simulate [-- --ticks N --seeds N --ai N --players N --bucket N]';

export function parseSimulationArgs(args: readonly string[]): SimulationOptions | null {
  const options = { ...DEFAULT_SIMULATION };
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]?.replace(/^--/, '') as keyof SimulationOptions | undefined;
    const value = Number(args[i + 1]);
    if (!key || !(key in options) || !Number.isInteger(value) || value < 0) return null;
    options[key] = value;
  }
  if (options.ticks < 1 || options.seeds < 1 || options.bucket < 1 || options.ai + options.players < 1) return null;
  return options;
}

export function runSimulateCommand(args: readonly string[], out: (line: string) => void, err: (line: string) => void): number {
  const options = parseSimulationArgs(args);
  if (!options) {
    err(USAGE);
    return 2;
  }
  const runs: RunResult[] = [];
  for (let seed = 1; seed <= options.seeds; seed++) runs.push(runSimulation(seed, options));
  for (const line of formatSimulation(runs, options)) out(line);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = runSimulateCommand(process.argv.slice(2), (l) => console.log(l), (l) => console.error(l));
}
