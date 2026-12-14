import { mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  archiveName,
  compareRuns,
  flattenSummary,
  parameterPart,
  referenceParameterPart,
  resolveRun,
  runCompareCommand,
  saveSimulation,
  type ArchivedSimulation,
  type SaveInput,
} from '../src/simulateArchive';
import { DEFAULT_SIMULATION, parseSimulationArgs, runSimulateCommand, splitFlags } from '../src/simulateCli';
import { formatSummary } from '../src/simulateReport';

const MINI = ['--ticks', '120', '--seeds', '1', '--ai', '3', '--players', '1'];
const NOW = new Date('2026-12-14T21:00:00Z');
const dirs: string[] = [];
const tempRoot = () => {
  const dir = mkdtempSync(join(tmpdir(), 'sim-archive-'));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** Mini-Lauf; das Speichern wird abgefangen statt ins Repo zu schreiben. */
function miniRun(args: readonly string[] = [...MINI, '--save']): { input: SaveInput; lines: string[] } {
  let captured: SaveInput | undefined;
  const lines: string[] = [];
  runSimulateCommand(args, (l) => lines.push(l), () => {}, (input) => {
    captured = input;
    return '/archiv/lauf.json';
  });
  return { input: captured!, lines };
}

describe('Archiv der Simulationsläufe (Phase 129)', () => {
  it('trennt die Schalter --save und --reference von den Optionen', () => {
    expect(splitFlags(['--ticks', '10', '--save'])).toEqual({ args: ['--ticks', '10'], save: true });
    expect(splitFlags(['--ticks', '10'])).toEqual({ args: ['--ticks', '10'], save: false });
    const ref = splitFlags(['--reference', '--jobs', '2']);
    expect(ref.save).toBe(true);
    expect(parseSimulationArgs(ref.args)).toMatchObject({ ticks: 1500, seeds: 3, special: 1, jobs: 2 });
  });

  it('benennt Läufe nach Datum, Commit und Parametern; Schalter nur, wenn gesetzt', () => {
    expect(parameterPart(DEFAULT_SIMULATION, DEFAULT_SIMULATION)).toBe('t600-s5-ai20-p2');
    const all = parseSimulationArgs(['--bucket', '50', '--theft', '40', '--diagnose', '100', '--special', '1', '--alliances', '1', '--ai-alliance-size', '4', '--ai-alliance-share', '0'])!;
    expect(parameterPart(all, DEFAULT_SIMULATION)).toBe('t600-s5-ai20-p2-b50-theft40-diag100-special-alliances-asize4-ashare0');
    // --jobs ändert das Ergebnis nicht und steht nicht im Namen
    expect(parameterPart({ ...DEFAULT_SIMULATION, jobs: 4 }, DEFAULT_SIMULATION)).toBe('t600-s5-ai20-p2');
    // --detail ändert nur den Text (Phase 130)
    expect(parameterPart({ ...DEFAULT_SIMULATION, detail: 1 }, DEFAULT_SIMULATION)).toBe('t600-s5-ai20-p2');
    // Zusammensetzung und Späteinsteiger (Phase 131)
    const composed = parseSimulationArgs(['--ai-races', 'collective:5,nyxari:5', '--passive-races', 'terran', '--active-races', 'korund,lumen', '--late', '400', '--late-players', '2'])!;
    expect(parameterPart(composed, DEFAULT_SIMULATION)).toBe('t600-s5-ai10-p2-air-collective5-nyxari5-pas-terran-act-korund-lumen-late400x2');
    // Was-wäre-wenn (Phase 132): letzter Pfadteil und Wert
    const whatIf = parseSimulationArgs(['--set', 'ai.collective.annexBudgetShare=0.5,aiSpy.theft=0.9', '--ab', '1'])!;
    expect(parameterPart(whatIf, DEFAULT_SIMULATION)).toBe('t600-s5-ai20-p2-set-annexBudgetShare0.5-theft0.9-ab');
    // Strategien (Phase 133)
    const strat = parseSimulationArgs(['--strategies', '1', '--strategy', 'collective:attack', '--active-strategy', 'economy'])!;
    expect(parameterPart(strat, DEFAULT_SIMULATION)).toBe('t600-s5-ai20-p2-strat-st-collective-attack-as-economy');
    expect(archiveName(DEFAULT_SIMULATION, DEFAULT_SIMULATION, NOW, 'abc1234')).toBe('2026-12-14_abc1234_t600-s5-ai20-p2');
    expect(referenceParameterPart()).toBe('t1500-s3-ai20-p2-special');
  });

  it('speichert dieselben Zahlen, aus denen der Text entsteht', () => {
    const { input, lines } = miniRun();
    expect(lines.at(-1)).toBe('Gespeichert: /archiv/lauf.json (+ .txt)');
    expect(input.lines).toEqual(lines.slice(0, input.lines.length));
    const s = input.summary;
    expect(s.setup).toMatchObject({ seeds: 1, ticks: 120, ai: 3, players: 1 });
    expect(Object.keys(s.actions)).toEqual(['attack', 'recon', 'theft', 'sabotage']);
    expect(Object.keys(s.races.KI)).toHaveLength(3);
    expect(s.races.aktiv).toBeDefined();
    expect(s.diagnose).toBeUndefined();
    // als JSON verlustfrei (keine NaN/undefined), und der Text lässt sich aus dem Archiv neu erzeugen
    const restored = JSON.parse(JSON.stringify(s)) as typeof s;
    expect(restored).toEqual(s);
    expect(formatSummary(restored)).toEqual(input.lines);
    // ohne --save wird nichts gespeichert
    let saved = false;
    runSimulateCommand(MINI, () => {}, () => {}, () => {
      saved = true;
      return '';
    });
    expect(saved).toBe(false);
  });

  it('legt saubere Läufe im Versionsordner ab, Läufe mit Änderungen in wip/', () => {
    const root = tempRoot();
    const { input } = miniRun();
    const git = { commit: 'abc1234', describe: 'v0.97.1-2-gabc1234', dirty: false };
    const file = saveSimulation({ ...input, options: { ...input.options, jobs: 3 }, runtimeMs: 1234.4 }, { root, git, now: NOW, version: '0.97.1', node: 'v24.0.0' });
    expect(file).toBe(join(root, 'simulations', 'v0.97.1', '2026-12-14_abc1234_t120-s1-ai3-p1.json'));
    const archived = JSON.parse(readFileSync(file, 'utf8')) as ArchivedSimulation;
    expect(archived.meta).toEqual({
      version: '0.97.1',
      describe: 'v0.97.1-2-gabc1234',
      commit: 'abc1234',
      dirty: false,
      date: NOW.toISOString(),
      options: { ...DEFAULT_SIMULATION, ticks: 120, seeds: 1, ai: 3, players: 1, jobs: undefined, detail: undefined },
      seeds: [1],
      runtimeMs: 1234,
      node: 'v24.0.0',
    });
    expect(archived.meta.options).not.toHaveProperty('jobs');
    expect(archived.meta.options).not.toHaveProperty('detail');
    expect(archived.summary).toEqual(input.summary);
    expect(readFileSync(file.replace(/\.json$/, '.txt'), 'utf8')).toBe(`${input.lines.join('\n')}\n`);

    const wip = saveSimulation(input, { root, git: { ...git, dirty: true }, now: NOW, version: '0.97.1' });
    expect(wip).toBe(join(root, 'simulations', 'wip', '2026-12-14_abc1234_t120-s1-ai3-p1.json'));
    expect(readdirSync(join(root, 'simulations')).sort()).toEqual(['v0.97.1', 'wip']);
  });

  it('vergleicht zwei Läufe: Abweichungen ab der Schwelle, Warnung bei anderen Parametern', () => {
    const { input } = miniRun();
    const meta = { version: '0.97.1', describe: 'v0.97.1', commit: 'a', dirty: false, date: NOW.toISOString(), options: { ...input.options }, seeds: [1], runtimeMs: 1000, node: 'v24' };
    const a: ArchivedSimulation = { meta, summary: input.summary };
    const changed = structuredClone(input.summary);
    changed.final.KI.score = input.summary.final.KI.score * 1.2;
    changed.final.KI.quadrants = input.summary.final.KI.quadrants * 1.01;
    const b: ArchivedSimulation = { meta: { ...meta, commit: 'b', dirty: true }, summary: changed };

    const lines = compareRuns(a, b, ['a.json', 'b.json'], { min: 5, all: false });
    expect(lines[1]).toContain('(uncommittet)');
    expect(lines.some((l) => l.includes('WARNUNG'))).toBe(false);
    const rows = lines.filter((l) => l.startsWith('final.'));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatch(/^final\.KI\.score .*\+20\.0 %$/);
    // setup und Starttick der Zeitabschnitte sind keine Messwerte
    const flat = flattenSummary(input.summary);
    expect([...flat.keys()].some((k) => k.startsWith('setup.') || k.endsWith('.from'))).toBe(false);
    expect(flat.has('timeline.100.attacks.KI')).toBe(true);
    // --all zeigt alles, andere Parameter geben eine Warnung
    expect(compareRuns(a, b, ['a', 'b'], { min: 5, all: true }).filter((l) => l.startsWith('final.'))).toHaveLength(6);
    const other = compareRuns(a, { ...b, meta: { ...b.meta, options: { ...meta.options, ticks: 200 } } }, ['a', 'b'], { min: 5, all: false });
    expect(other.find((l) => l.includes('WARNUNG'))).toContain('ticks 120 → 200');
    // Optionen, die alte Läufe nicht kennen, zählen dort als Standard (Phase 131): keine Warnung …
    const { aiRaces: _a, late: _l, latePlayers: _p, ...oldOptions } = meta.options;
    const old = { ...a, meta: { ...meta, options: oldOptions as typeof meta.options } };
    expect(compareRuns(old, b, ['a', 'b'], { min: 5, all: false }).some((l) => l.includes('WARNUNG'))).toBe(false);
    // … außer sie weichen vom Standard ab
    const withLate = { ...b, meta: { ...b.meta, options: { ...meta.options, late: 60, aiRaces: 'korund:3' } } };
    expect(compareRuns(old, withLate, ['a', 'b'], { min: 5, all: false }).find((l) => l.includes('WARNUNG'))).toMatch(/aiRaces – → korund:3.*late 0 → 60/);
    expect(compareRuns(a, a, ['a', 'a'], { min: 5, all: false }).at(-1)).toBe('Keine Abweichung ab 5 %.');
  });

  it('fasst Werte, die nur ein Lauf hat, je Abschnitt zusammen (alte Archivläufe ohne progress, Phase 130)', () => {
    const { input } = miniRun();
    const meta = { version: '0.97.1', describe: 'v0.97.1', commit: 'a', dirty: false, date: NOW.toISOString(), options: { ...input.options }, seeds: [1], runtimeMs: 1000, node: 'v24' };
    const { progress: _progress, ...old } = input.summary;
    const before: ArchivedSimulation = { meta, summary: old };
    const after: ArchivedSimulation = { meta, summary: input.summary };
    expect(flattenSummary(input.summary).has('progress.100.groups.KI.score.ships')).toBe(true);
    const lines = compareRuns(before, after, ['alt', 'neu'], { min: 5, all: false });
    expect(lines.some((l) => l.startsWith('progress.'))).toBe(false);
    expect(lines.find((l) => l.startsWith('progress (nur in b)'))).toMatch(/: \d+ Werte, im anderen Lauf nicht vorhanden/);
    expect(lines.at(-1)).toMatch(/nicht vorhanden|Keine Abweichung/);
    // mit --all einzeln, mit „–“ für den alten Lauf
    expect(compareRuns(before, after, ['alt', 'neu'], { min: 5, all: true }).some((l) => /^progress\.100\.groups\.KI\.score\.ships +– /.test(l))).toBe(true);
  });

  it('findet Läufe per Datei, Versionsordner (Referenzlauf), latest und wip', () => {
    const root = tempRoot();
    const { input } = miniRun();
    const git = { commit: 'abc1234', describe: 'v0.97.1', dirty: false };
    const ref = parseSimulationArgs(['--ticks', '1500', '--seeds', '3', '--special', '1'])!;
    const refFile = saveSimulation({ ...input, options: ref }, { root, git, now: NOW, version: '0.97.1' });
    const other = saveSimulation(input, { root, git, now: NOW, version: '0.97.1' });
    const wip = saveSimulation(input, { root, git: { ...git, dirty: true }, now: new Date('2026-12-15T08:00:00Z'), version: '0.97.1' });
    utimesSync(other, NOW, new Date(NOW.getTime() + 5000));
    const part = referenceParameterPart();

    expect(resolveRun('v0.97.1', root, root, part)).toEqual({ file: refFile });
    expect(resolveRun('latest', root, root, part)).toEqual({ file: wip });
    expect(resolveRun('wip', root, root, part)).toEqual({ file: wip });
    expect(resolveRun(other, root, '/', part)).toEqual({ file: other });
    expect(resolveRun('v0.97.1/2026-12-14_abc1234_t120-s1-ai3-p1.json', root, '/', part)).toEqual({ file: other });
    expect(resolveRun('v0.96.0', root, root, part)).toMatchObject({ error: expect.stringContaining('Kein Referenzlauf') });
    expect(resolveRun('quatsch', root, root, part)).toMatchObject({ error: expect.stringContaining('Weder Datei') });

    const out: string[] = [];
    const err: string[] = [];
    expect(runCompareCommand(['v0.97.1', 'wip', '--min', '0'], (l) => out.push(l), (l) => err.push(l), { root, cwd: root, referencePart: part })).toBe(0);
    expect(out[0]).toContain('t1500-s3-ai20-p2-special');
    expect(out.some((l) => l.includes('WARNUNG'))).toBe(true);
    expect(runCompareCommand(['v0.97.1'], () => {}, (l) => err.push(l), { root, cwd: root, referencePart: part })).toBe(2);
    expect(err.at(-1)).toMatch(/Aufruf/);
    expect(runCompareCommand(['v0.96.0', 'wip'], () => {}, (l) => err.push(l), { root, cwd: root, referencePart: part })).toBe(1);
  });
});
