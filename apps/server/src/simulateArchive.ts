/**
 * Archiv der Simulationsläufe (Phase 129).
 *   npm run simulate -- … --save        speichert Zusammenfassung (JSON) und Textausgabe (TXT) unter
 *                                       simulations/v<version>/<datum>_<commit>_<parameter>.json bzw. .txt;
 *                                       mit uncommitteten Änderungen an game-core/server unter simulations/wip/ (gitignored)
 *   npm run simulate:reference          Referenzlauf mit festen Parametern (REFERENCE_ARGS), gespeichert
 *   npm run simulate:compare <a> <b> [--min 5 | --all]
 *                                       vergleicht zwei Läufe; <a>/<b> = Datei, Versionsordner (z. B. v0.97.1, dann dessen
 *                                       Referenzlauf), `latest` (neuester Lauf) oder `wip` (neuester Lauf in wip/)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DEFAULT_SIMULATION, parseSimulationArgs, type SimulationOptions } from './simulateCli';
import type { SimulationSummary } from './simulateReport';
import { setNamePart } from './simulateSet';

/** Feste Parameter des Referenzlaufs je Version. */
export const REFERENCE_ARGS = ['--ticks', '1500', '--seeds', '3', '--special', '1'] as const;
/** Ordner der Läufe mit uncommitteten Änderungen (gitignored). */
export const WIP_DIR = 'wip';
/** Code, der die Simulation beeinflusst: Änderungen hier machen einen Lauf „dirty“. */
const SIMULATION_SOURCES = ['packages/game-core', 'apps/server'];

export interface GitInfo {
  commit: string;
  describe: string;
  dirty: boolean;
}

export interface SimulationMeta {
  version: string;
  describe: string;
  commit: string;
  dirty: boolean;
  date: string;
  /** Optionen ohne `jobs` und `detail` (ändern die Zahlen nicht) */
  options: Omit<SimulationOptions, 'jobs' | 'detail'>;
  seeds: number[];
  runtimeMs: number;
  node: string;
}

export interface ArchivedSimulation {
  meta: SimulationMeta;
  summary: SimulationSummary;
}

/** Parameter-Teil des Dateinamens: Grundwerte immer, Schalter nur, wenn gesetzt. */
export function parameterPart(o: SimulationOptions, defaults: SimulationOptions): string {
  const parts = [`t${o.ticks}`, `s${o.seeds}`, `ai${o.ai}`, `p${o.players}`];
  if (o.bucket !== defaults.bucket) parts.push(`b${o.bucket}`);
  if (o.theft > 0) parts.push(`theft${o.theft}`);
  if (o.diagnose > 0) parts.push(`diag${o.diagnose}`);
  if (o.special > 0) parts.push('special');
  if (o.alliances > 0) parts.push('alliances');
  if (o.aiAllianceSize > 0) parts.push(`asize${o.aiAllianceSize}`);
  if (o.aiAllianceShare >= 0) parts.push(`ashare${o.aiAllianceShare}`);
  // Zusammensetzung (Phase 131): „collective:5,nyxari“ → air-collective5-nyxari
  const races = (text: string) => text.replaceAll(':', '').replaceAll(',', '-');
  if (o.aiRaces) parts.push(`air-${races(o.aiRaces)}`);
  if (o.passiveRaces) parts.push(`pas-${races(o.passiveRaces)}`);
  if (o.activeRaces) parts.push(`act-${races(o.activeRaces)}`);
  if (o.late > 0) parts.push(`late${o.late}x${o.latePlayers}`);
  // Was-wäre-wenn (Phase 132): letzter Pfadteil und Wert, vollständig in meta.options.set
  if (o.set) parts.push(setNamePart(o.set));
  if (o.ab > 0) parts.push('ab');
  // Strategien (Phase 133)
  if (o.strategies > 0) parts.push('strat');
  if (o.strategy) parts.push(`st-${o.strategy.replaceAll(':', '-').replaceAll(',', '-')}`);
  if (o.activeStrategy) parts.push(`as-${o.activeStrategy}`);
  return parts.join('-');
}

/** Parameter-Teil des Referenzlaufs (daran erkennt `compare` ihn in einem Versionsordner). */
export function referenceParameterPart(): string {
  return parameterPart(parseSimulationArgs(REFERENCE_ARGS)!, DEFAULT_SIMULATION);
}

/** Dateiname ohne Endung: <datum>_<commit>_<parameter>. */
export function archiveName(o: SimulationOptions, defaults: SimulationOptions, date: Date, commit: string): string {
  return `${date.toISOString().slice(0, 10)}_${commit}_${parameterPart(o, defaults)}`;
}

/** Git-Stand des Repos (Commit, `describe`, uncommittete Änderungen an game-core/server). */
export function readGit(root: string): GitInfo {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  return {
    commit: git('rev-parse', '--short', 'HEAD'),
    describe: git('describe', '--tags', '--always'),
    dirty: git('status', '--porcelain', '--', ...SIMULATION_SOURCES).length > 0,
  };
}

/** Hauptordner des Repos (dort liegen package.json und simulations/). */
export function repoRoot(from: string = process.cwd()): string {
  return execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: from, encoding: 'utf8' }).trim();
}

export interface SaveInput {
  summary: SimulationSummary;
  lines: readonly string[];
  options: SimulationOptions;
  defaults: SimulationOptions;
  runtimeMs: number;
}

export interface SaveDeps {
  root: string;
  git: GitInfo;
  now: Date;
  version: string;
  node?: string;
}

/** Schreibt JSON und TXT; Läufe mit uncommitteten Änderungen nach simulations/wip/. Gibt den JSON-Pfad zurück. */
export function saveSimulation(input: SaveInput, deps: SaveDeps): string {
  const { jobs: _jobs, detail: _detail, ...options } = input.options;
  const meta: SimulationMeta = {
    version: deps.version,
    describe: deps.git.describe,
    commit: deps.git.commit,
    dirty: deps.git.dirty,
    date: deps.now.toISOString(),
    options,
    seeds: Array.from({ length: input.options.seeds }, (_, i) => i + 1),
    runtimeMs: Math.round(input.runtimeMs),
    node: deps.node ?? process.version,
  };
  const dir = join(deps.root, 'simulations', deps.git.dirty ? WIP_DIR : `v${deps.version}`);
  mkdirSync(dir, { recursive: true });
  const base = join(dir, archiveName(input.options, input.defaults, deps.now, deps.git.commit));
  const archived: ArchivedSimulation = { meta, summary: input.summary };
  writeFileSync(`${base}.json`, `${JSON.stringify(archived, null, 2)}\n`);
  writeFileSync(`${base}.txt`, `${input.lines.join('\n')}\n`);
  return `${base}.json`;
}

/** Version aus der package.json im Hauptordner. */
export function rootVersion(root: string): string {
  return (JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string }).version;
}

// ---------------------------------------------------------------- Vergleich

/** Alle archivierten Läufe (JSON) unter simulations/, optional nur in einem Unterordner. */
function listRuns(archive: string, sub?: string): string[] {
  const dirs = sub ? [join(archive, sub)] : existsSync(archive) ? readdirSync(archive).map((d) => join(archive, d)) : [];
  return dirs
    .filter((d) => existsSync(d) && statSync(d).isDirectory())
    .flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => join(d, f)));
}

/** Neuester Lauf nach Datum im Namen, bei Gleichstand nach Änderungszeit. */
function newest(files: readonly string[]): string | null {
  const key = (f: string) => `${f.split(/[\\/]/).pop()!.slice(0, 10)} ${String(statSync(f).mtimeMs).padStart(16, '0')}`;
  return [...files].sort((a, b) => key(b).localeCompare(key(a)))[0] ?? null;
}

/**
 * Löst ein Argument von `compare` auf: Datei (absolut, relativ zum Aufrufort oder zu simulations/), Versionsordner
 * (dessen Referenzlauf), `latest` oder `wip`.
 */
export function resolveRun(arg: string, root: string, cwd: string, referencePart: string): { file: string } | { error: string } {
  const archive = join(root, 'simulations');
  for (const candidate of [isAbsolute(arg) ? arg : resolve(cwd, arg), join(archive, arg)]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return { file: candidate };
  }
  if (arg === 'latest' || arg === WIP_DIR) {
    const file = newest(listRuns(archive, arg === WIP_DIR ? WIP_DIR : undefined));
    return file ? { file } : { error: `Kein archivierter Lauf für „${arg}“ gefunden.` };
  }
  if (/^v\d+\.\d+\.\d+$/.test(arg)) {
    const runs = listRuns(archive, arg);
    const file = newest(runs.filter((f) => f.endsWith(`_${referencePart}.json`)));
    if (file) return { file };
    const names = runs.map((f) => relative(archive, f)).join(', ') || 'keine';
    return { error: `Kein Referenzlauf (${referencePart}) in ${arg}. Vorhanden: ${names}` };
  }
  return { error: `Weder Datei noch Versionsordner: ${arg}` };
}

/** Zahlen der Zusammenfassung als flache Pfade (ohne `setup`; Zeitabschnitte nach ihrem Starttick). */
export function flattenSummary(summary: SimulationSummary): Map<string, number> {
  const out = new Map<string, number>();
  const walk = (value: unknown, path: string) => {
    if (typeof value === 'number') out.set(path, value);
    else if (Array.isArray(value)) {
      value.forEach((item, i) => {
        const from = (item as { from?: unknown } | null)?.from;
        walk(item, `${path}.${typeof from === 'number' ? from : i}`);
      });
    } else if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) if (!(path === '' && k === 'setup') && k !== 'from') walk(v, path ? `${path}.${k}` : k);
    }
  };
  walk(summary, '');
  return out;
}

const fmt = (n: number | undefined) => (n === undefined ? '–' : Number.isInteger(n) ? String(n) : n.toFixed(2));

/** Vergleich zweier Läufe als Textzeilen; nur Abweichungen ab `min` Prozent, mit `all` alle Werte. */
export function compareRuns(a: ArchivedSimulation, b: ArchivedSimulation, names: [string, string], opts: { min: number; all: boolean }): string[] {
  const out: string[] = [];
  const label = (m: SimulationMeta) => `${m.describe}${m.dirty ? ' (uncommittet)' : ''}, ${m.date.slice(0, 10)}, ${Math.round(m.runtimeMs / 1000)} s`;
  out.push(`a: ${names[0]}  [${label(a.meta)}]`);
  out.push(`b: ${names[1]}  [${label(b.meta)}]`);
  // Optionen, die ältere Läufe noch nicht kannten, gelten dort als Standardwert
  type OptionKey = keyof SimulationMeta['options'];
  const option = (m: SimulationMeta, k: OptionKey) => m.options[k] ?? DEFAULT_SIMULATION[k];
  const differing = (Object.keys({ ...a.meta.options, ...b.meta.options }) as OptionKey[]).filter((k) => option(a.meta, k) !== option(b.meta, k));
  if (differing.length > 0) {
    const show = (v: string | number) => (v === '' ? '–' : String(v));
    out.push('');
    out.push(`!!! WARNUNG: unterschiedliche Parameter, Werte nur bedingt vergleichbar: ${differing.map((k) => `${k} ${show(option(a.meta, k))} → ${show(option(b.meta, k))}`).join(', ')}`);
  }
  out.push('', ...compareSummaryLines(a.summary, b.summary, opts));
  return out;
}

/** Tabelle der Abweichungen zweier Zusammenfassungen (auch für den A/B-Vergleich von --set, Phase 132). */
export function compareSummaryLines(sa: SimulationSummary, sb: SimulationSummary, opts: { min: number; all: boolean }): string[] {
  const out: string[] = [];
  const fa = flattenSummary(sa);
  const fb = flattenSummary(sb);
  const keys = [...new Set([...fa.keys(), ...fb.keys()])];
  const rows: string[][] = [];
  // Werte nur in einem Lauf (z. B. neue Abschnitte gegenüber alten Archivläufen) ohne --all je Abschnitt zusammengefasst
  const oneSided = new Map<string, { only: 'a' | 'b'; count: number }>();
  for (const key of keys) {
    const va = fa.get(key);
    const vb = fb.get(key);
    if (!opts.all && (va === undefined) !== (vb === undefined)) {
      const only = va === undefined ? 'b' : 'a';
      const section = `${key.split('.')[0]!} (nur in ${only})`;
      oneSided.set(section, { only, count: (oneSided.get(section)?.count ?? 0) + 1 });
      continue;
    }
    const delta = va !== undefined && vb !== undefined ? vb - va : undefined;
    const rel = delta !== undefined && va !== 0 ? (delta / Math.abs(va!)) * 100 : undefined;
    const show = opts.all || va === undefined || vb === undefined || (rel === undefined ? delta !== 0 : Math.abs(rel) >= opts.min);
    if (!show) continue;
    const relText = rel !== undefined ? `${rel >= 0 ? '+' : ''}${rel.toFixed(1)} %` : delta !== undefined && delta !== 0 ? 'neu' : '–';
    rows.push([key, fmt(va), fmt(vb), delta === undefined ? '–' : `${delta >= 0 ? '+' : ''}${fmt(delta)}`, relText]);
  }
  const oneSidedLines = [...oneSided].map(([section, { count }]) => `${section}: ${count} Werte, im anderen Lauf nicht vorhanden (einzeln mit --all)`);
  if (rows.length === 0) {
    out.push(...oneSidedLines, opts.all ? 'Keine Werte.' : `Keine Abweichung ab ${opts.min} %.`);
    return out;
  }
  const header = ['Wert', 'a', 'b', 'Δ', 'Δ %'];
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  const line = (r: readonly string[]) => r.map((c, i) => (i === 0 ? c.padEnd(widths[i]!) : c.padStart(widths[i]!))).join('  ');
  out.push(line(header));
  for (const r of rows) out.push(line(r));
  if (oneSidedLines.length > 0) out.push('', ...oneSidedLines);
  out.push('', `${rows.length} von ${keys.length} Werten${opts.all ? '' : ` (Abweichung ab ${opts.min} %; alle mit --all)`}`);
  return out;
}

const COMPARE_USAGE = 'Aufruf: npm run simulate:compare -- <a> <b> [--min 5 | --all]   (<a>/<b>: Datei, v<version>, latest oder wip)';

export function runCompareCommand(
  args: readonly string[],
  out: (line: string) => void,
  err: (line: string) => void,
  deps: { root: string; cwd: string; referencePart: string },
): number {
  const positional: string[] = [];
  let min = 5;
  let all = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--all') all = true;
    else if (args[i] === '--min') {
      min = Number(args[++i]);
      if (!Number.isFinite(min) || min < 0) {
        err(COMPARE_USAGE);
        return 2;
      }
    } else positional.push(args[i]!);
  }
  if (positional.length !== 2) {
    err(COMPARE_USAGE);
    return 2;
  }
  const files: string[] = [];
  for (const arg of positional) {
    const found = resolveRun(arg, deps.root, deps.cwd, deps.referencePart);
    if ('error' in found) {
      err(found.error);
      return 1;
    }
    files.push(found.file);
  }
  const [a, b] = files.map((f) => JSON.parse(readFileSync(f, 'utf8')) as ArchivedSimulation);
  const archive = join(deps.root, 'simulations');
  for (const l of compareRuns(a!, b!, [relative(archive, files[0]!), relative(archive, files[1]!)], { min, all })) out(l);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = runCompareCommand(process.argv.slice(2), (l) => console.log(l), (l) => console.error(l), {
    root: repoRoot(),
    // npm run -w wechselt ins Workspace-Verzeichnis; relative Pfade gelten ab dem Aufrufort
    cwd: process.env.INIT_CWD ?? process.cwd(),
    referencePart: referenceParameterPart(),
  });
}
