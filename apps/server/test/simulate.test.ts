import { describe, expect, it } from 'vitest';
import { AI_PROFILES, getEmpireScore, NEWBIE_PROTECTION_TICKS, RACE_IDS, SHIPS } from '@quadrant-reign/game-core';
import { DEFAULT_SIMULATION, parseSimulationArgs, runSimulateCommand, runSimulation, simulationJobs } from '../src/simulateCli';
import { formatSummary, summarizeSimulation } from '../src/simulateReport';

describe('Simulation der KI-Aggressivität', () => {
  it('liest die Optionen und lehnt Unsinn ab', () => {
    expect(parseSimulationArgs([])).toEqual(DEFAULT_SIMULATION);
    expect(parseSimulationArgs(['--ticks', '50', '--ai', '4'])).toMatchObject({ ticks: 50, ai: 4 });
    expect(parseSimulationArgs(['--ticks', '0'])).toBeNull();
    expect(parseSimulationArgs(['--foo', '1'])).toBeNull();
    expect(parseSimulationArgs(['--ai-alliance-size', '5'])).toMatchObject({ aiAllianceSize: 5 });
    expect(parseSimulationArgs(['--ai-alliance-size', '1'])).toBeNull();
    expect(parseSimulationArgs(['--ai-alliance-size', '6'])).toBeNull();
    expect(parseSimulationArgs(['--ai-alliance-share', '0'])).toMatchObject({ aiAllianceShare: 0 });
    expect(parseSimulationArgs(['--ai-alliance-share', '101'])).toBeNull();
    expect(parseSimulationArgs(['--ticks', 'x'])).toBeNull();
  });

  it('verteilt die Seeds auf Worker: höchstens je Seed einer, automatisch Kerne − 1', () => {
    const options = { ...DEFAULT_SIMULATION, seeds: 10 };
    expect(simulationJobs(options, 16)).toBe(10);
    expect(simulationJobs({ ...options, seeds: 3 }, 16)).toBe(3);
    expect(simulationJobs(options, 4)).toBe(3);
    expect(simulationJobs(options, 1)).toBe(1);
    expect(simulationJobs({ ...options, jobs: 1 }, 16)).toBe(1);
    expect(simulationJobs({ ...options, jobs: 4 }, 16)).toBe(4);
    expect(parseSimulationArgs(['--jobs', '2'])).toMatchObject({ jobs: 2 });
  });

  it('ist reproduzierbar und hält den Anfängerschutz ein', () => {
    const options = { ...DEFAULT_SIMULATION, ticks: NEWBIE_PROTECTION_TICKS + 40, ai: 6, players: 1 };
    const a = runSimulation(1, options);
    const b = runSimulation(1, options);
    expect(a.actions).toEqual(b.actions);
    expect(a.actions.length).toBeGreaterThan(0);
    // Anfängerschutz: vorher weder Angriffe noch Spionage
    expect(a.actions.every((x) => x.tick >= NEWBIE_PROTECTION_TICKS)).toBe(true);
    // aktive Spieler greifen nie an und spionieren nicht
    expect(a.actions.some((x) => a.groupOf[x.actorId] !== 'KI')).toBe(false);
  });

  it('gibt eine Auswertung aus bzw. den Aufruf bei falschen Optionen', () => {
    const out: string[] = [];
    const err: string[] = [];
    expect(runSimulateCommand(['--ticks', '60', '--seeds', '1', '--ai', '3', '--players', '1'], (l) => out.push(l), (l) => err.push(l))).toBe(0);
    expect(out.join('\n')).toContain('Aktionen je Art');
    // Je KI-Rasse eine Zeile mit Wirtschaft und Forschungsstufen (Phase 50), Kopfzeile mit Kurznamen
    const raceHeader = out.findIndex((l) => l.startsWith('Je KI-Rasse am Ende'));
    expect(raceHeader).toBeGreaterThan(0);
    expect(out[raceHeader + 1]).toMatch(/eD +dD +wT/);
    const aiRows = out.slice(raceHeader + 2, out.indexOf('', raceHeader));
    expect(aiRows.filter((l) => /^ {2}(terran|drakonid|nyxari) /.test(l))).toHaveLength(3);
    // Aktive Spieler je Rasse (gleiches Verhalten für alle Rassen): ein aktiver Spieler, also eine Zeile
    const activeHeader = out.findIndex((l) => l.startsWith('Je Rasse der aktiven Spieler am Ende'));
    expect(activeHeader).toBeGreaterThan(raceHeader);
    expect(out.slice(activeHeader + 2).filter((l) => /^ {2}[a-z]+ +\d/.test(l))).toHaveLength(1);
    expect(out.join('\n')).not.toContain('Raub-Auswertung');
    expect(runSimulateCommand(['--seeds', '0'], (l) => out.push(l), (l) => err.push(l))).toBe(2);
    expect(err[0]).toMatch(/Aufruf/);
  });

  it('vergleicht auf Wunsch wirksame und wirkungslose Spezialschiffe und stellt Profile und Schiffe wieder her (Phase 115)', () => {
    const profiles = structuredClone(AI_PROFILES);
    const ships = structuredClone(SHIPS);
    expect(parseSimulationArgs(['--special', '1'])).toMatchObject({ special: 1 });
    const out: string[] = [];
    expect(runSimulateCommand(['--ticks', '300', '--seeds', '1', '--ai', '10', '--players', '0', '--special', '1'], (l) => out.push(l), () => {})).toBe(0);
    const header = out.findIndex((l) => l.startsWith('Spezialschiffe'));
    expect(header).toBeGreaterThan(0);
    // je Rasse eine Zeile im Vergleich und eine in der Wirkung
    for (const race of RACE_IDS) expect(out.slice(header).filter((l) => l.startsWith(`  ${race} `))).toHaveLength(2);
    expect(out.slice(header).some((l) => l.includes('Wirkung'))).toBe(true);
    // bewertet nach Quadranten und Punkten
    expect(out[header + 1]).toMatch(/Q wirksam.*P wirksam/);
    expect(AI_PROFILES).toEqual(profiles);
    expect(SHIPS).toEqual(ships);
    // ohne Option keine Vergleichsausgabe und keine Summen
    expect(runSimulation(1, { ...DEFAULT_SIMULATION, ticks: 5, ai: 2, players: 0 }).special).toBeUndefined();
  }, 60_000); // zwei Varianten mit je 10 KI über 300 Ticks, auf CI-Runnern deutlich über 5 s

  it('wertet auf Wunsch Vorrat und Raubbeute je Zielgruppe aus (Phase 68)', () => {
    const options = { ...DEFAULT_SIMULATION, ticks: 120, ai: 3, players: 1, theft: 40 };
    const run = runSimulation(1, options);
    // Stichproben bei Tick 40 und 80: je Ziel ein Vorrat, je KI-Dieb und fremdem Ziel eine Beute
    expect(run.theft.stock.KI).toHaveLength(2 * 3);
    expect(run.theft.gain.passiv).toHaveLength(2 * 3);
    expect(run.theft.gain.KI).toHaveLength(2 * 3 * 2);
    expect(run.theft.stock.passiv.every((v) => v > 0)).toBe(true);
    const out: string[] = [];
    runSimulateCommand(['--ticks', '120', '--seeds', '1', '--ai', '3', '--players', '1', '--theft', '40'], (l) => out.push(l), () => {});
    expect(out.join('\n')).toMatch(/Raub-Auswertung[\s\S]*passiv +Vorrat/);
  });

  it('diagnostiziert auf Wunsch Verteidigung und Aufklärungslage je KI-Rasse als Ziel (Phase 80)', () => {
    const options = { ...DEFAULT_SIMULATION, ticks: 120, ai: 3, players: 0, diagnose: 40 };
    const run = runSimulation(1, options);
    // Stichproben bei Tick 40 und 80: je KI-Ziel eine Verteidigung je Quadrant
    const defense = Object.values(run.diagnose.defensePerQuadrant).flat();
    expect(defense).toHaveLength(2 * 3);
    expect(defense.every((v) => v >= 0)).toBe(true);
    for (const race of Object.keys(run.diagnose.pairs)) {
      expect(run.diagnose.withIntel[race] ?? 0).toBeLessThanOrEqual(run.diagnose.pairs[race]!);
      expect(run.diagnose.ratioReal[race]).toHaveLength(run.diagnose.pairs[race]!);
    }
    expect(runSimulation(1, { ...options, diagnose: 0 }).diagnose.pairs).toEqual({});
    const out: string[] = [];
    runSimulateCommand(['--ticks', '120', '--seeds', '1', '--ai', '3', '--players', '0', '--diagnose', '40'], (l) => out.push(l), () => {});
    expect(out.join('\n')).toMatch(/Diagnose je KI-Rasse als Ziel[\s\S]*terran +\d/);
  });

  it('vergleicht auf Wunsch mit und ohne KI-Allianzen (Phase 127)', () => {
    const options = { ...DEFAULT_SIMULATION, ticks: 200, ai: 10, players: 1, alliances: 1 };
    const without = runSimulation(1, options, 'real', false).alliances!;
    expect(without.alliances).toBe(0);
    expect(without.founded).toBe(0);
    const out: string[] = [];
    runSimulateCommand(['--ticks', '200', '--seeds', '1', '--ai', '10', '--players', '1', '--alliances', '1'], (l) => out.push(l), () => {});
    expect(out.join('\n')).toMatch(/KI-Allianzen \(Phase 127\)[\s\S]*Punkte KI gesamt +mit +[\d.]+ +ohne +[\d.]+/);
    expect(runSimulation(1, { ...options, alliances: 0 }).alliances).toBeUndefined();
  }, 60_000);

  it('schlüsselt die Punkte auf und verfolgt die Vorräte je Zeitabschnitt (Phase 130)', () => {
    const options = { ...DEFAULT_SIMULATION, ticks: 250, ai: 3, players: 1, bucket: 100 };
    const run = runSimulation(1, options);
    // Stand nach Tick 100, 200 und am Ende (250); je Imperium ein Eintrag
    expect(run.samples.map((x) => x.from)).toEqual([0, 100, 200]);
    const last = run.samples.at(-1)!;
    for (const e of Object.values(run.final.empires)) {
      const x = last.empires[e.id]!;
      expect(x.score.quadrants + x.score.buildings + x.score.ships + x.score.research).toBeCloseTo(getEmpireScore(e));
      expect(x.stock).toEqual(e.resources);
    }
    const summary = summarizeSimulation([run], options);
    const progress = summary.progress!;
    expect(progress.map((p) => p.from)).toEqual([0, 100, 200]);
    const end = progress.at(-1)!;
    expect(Object.keys(end.groups)).toEqual(['KI', 'passiv', 'aktiv']);
    expect(end.groups.KI!.score.total).toBeCloseTo(summary.final.KI.score);
    expect(Object.keys(end.races)).toEqual(RACE_IDS.slice(0, 3));
    // 5 Imperien, also alle in den Top 10; Vorrat absolut und in Ticks Einkommen
    expect(end.top10.empires).toBe(5);
    expect(end.groups.passiv!.stock.credits.median).toBeGreaterThan(0);
    expect(end.groups.passiv!.stockTicks.credits.median).toBeGreaterThan(0);

    // Text: Gruppen je Abschnitt, Rassen und Top 10 nur am Ende; mit --detail je Abschnitt
    const text = formatSummary(summary);
    const start = text.findIndex((l) => l.startsWith('Verlauf Punkte & Vorräte'));
    expect(start).toBeGreaterThan(0);
    const section = text.slice(start, text.indexOf('', start));
    expect(section.filter((l) => /^ {4}KI +\d+ +Q +\d+ %/.test(l))).toHaveLength(3);
    expect(section.filter((l) => l.startsWith(`    ${RACE_IDS[0]} `))).toHaveLength(1);
    const detailed = formatSummary(summarizeSimulation([run], { ...options, detail: 1 }));
    expect(detailed.filter((l) => l.startsWith(`    ${RACE_IDS[0]} `))).toHaveLength(3);
    expect(detailed.filter((l) => l.startsWith('    Top 10 '))).toHaveLength(3);
    expect(parseSimulationArgs(['--detail', '1'])).toMatchObject({ detail: 1 });

    // ohne Spieler nur die Gruppe KI
    const aiOnly = { ...options, ticks: 20, players: 0 };
    expect(Object.keys(summarizeSimulation([runSimulation(1, aiOnly)], aiOnly).progress![0]!.groups)).toEqual(['KI']);
  });
});
