import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AI_PROFILES, AI_STRATEGY_IDS, getEmpireScore, NEWBIE_PROTECTION_TICKS, RACE_IDS, SHIPS } from '@quadrant-reign/game-core';
import { aiRaceList, aiStrategyFor, DEFAULT_SIMULATION, parseSimulationArgs, playerRace, runSimulateCommand, runSimulation, simulationJobs } from '../src/simulateCli';
import { formatSummary, summarizeSimulation } from '../src/simulateReport';
import { parseSetList, SET_ROOTS, settablePaths, withSettings } from '../src/simulateSet';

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
    // zwei volle Läufe: auf langsamen CI-Runnern über 5 s (Pages-Build v0.106.0)
  }, 20_000);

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

  it('zählt Markthandel und Ausführung der KI-Angebote je Ware (Phase 142)', () => {
    const options = { ...DEFAULT_SIMULATION, ticks: 300, seeds: 1, ai: 6, players: 0 };
    const run = runSimulation(1, options);
    const ti = run.market.titanium;
    expect(ti.traded).toBeGreaterThan(0);
    expect(ti.aiImmediate).toBeLessThanOrEqual(ti.traded);
    for (const side of ['buy', 'sell'] as const) {
      expect(ti.ai[side].filled).toBeLessThanOrEqual(ti.ai[side].placed);
      expect(ti.ai[side].cancelled + ti.ai[side].expired).toBeLessThanOrEqual(ti.ai[side].orders);
    }
    expect(ti.ai.buy.orders + ti.ai.sell.orders).toBeGreaterThan(0);
    expect(ti.endPrice).toBe(run.final.markets.titanium.referencePrice);
    const summary = summarizeSimulation([run], options);
    expect(summary.market?.titanium.traded).toBe(ti.traded);
    expect(formatSummary(summary).join('\n')).toContain('Markt (Durchschnitt je Seed)');
  });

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
    // Phase 143: Quadranten Ø je Gruppe
    const ki = Object.entries(run.groupOf).filter(([, g]) => g === 'KI').map(([id]) => run.final.empires[id]!.quadrants);
    expect(end.groups.KI!.quadrants).toBeCloseTo(ki.reduce((a, b) => a + b, 0) / ki.length);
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

  it('legt Rassen der KI und Spieler fest (Phase 131)', () => {
    // mit Anzahl genau so viele, der Rest von --ai reihum; einheitliche Schreibweise
    const mixed = parseSimulationArgs(['--ai', '5', '--ai-races', ' collective:2, nyxari,lumen'])!;
    expect(mixed.aiRaces).toBe('collective:2,nyxari,lumen');
    expect(aiRaceList(mixed)).toEqual(['collective', 'collective', 'nyxari', 'lumen', 'nyxari']);
    // nur Anzahlen und kein --ai: deren Summe
    const fixed = parseSimulationArgs(['--ai-races', 'collective:5,nyxari:5'])!;
    expect(fixed.ai).toBe(10);
    expect(aiRaceList(fixed).filter((r) => r === 'nyxari')).toHaveLength(5);
    // nur Rassen: --ai reihum über diese
    expect(aiRaceList(parseSimulationArgs(['--ai', '3', '--ai-races', 'korund,umbrite'])!)).toEqual(['korund', 'umbrite', 'korund']);
    // ohne Angabe wie bisher reihum über alle Rassen
    expect(aiRaceList(DEFAULT_SIMULATION)).toEqual(Array.from({ length: 20 }, (_, i) => RACE_IDS[i % RACE_IDS.length]));
    // Fehler: unbekannte oder doppelte Rasse, Summe passt nicht zu --ai, Anzahl bei Spielern
    expect(parseSimulationArgs(['--ai-races', 'elves:2'])).toBeNull();
    expect(parseSimulationArgs(['--ai-races', 'korund,korund'])).toBeNull();
    expect(parseSimulationArgs(['--ai', '4', '--ai-races', 'collective:5,nyxari'])).toBeNull();
    expect(parseSimulationArgs(['--ai', '4', '--ai-races', 'collective:3'])).toBeNull();
    expect(parseSimulationArgs(['--passive-races', 'terran:2'])).toBeNull();
    const err: string[] = [];
    expect(runSimulateCommand(['--ai-races', 'elves'], () => {}, (l) => err.push(l))).toBe(2);
    expect(err[0]).toMatch(/Unbekannte Rasse „elves“, gültig: terran/);
    // Spieler je Verhalten reihum aus ihrer Liste, sonst je Seed reihum
    const players = parseSimulationArgs(['--passive-races', 'korund,lumen', '--active-races', 'sylph'])!;
    expect([0, 1, 2].map((i) => playerRace(players, 'passiv', 7, i))).toEqual(['korund', 'lumen', 'korund']);
    expect(playerRace(players, 'aktiv', 7, 1)).toBe('sylph');
    expect(playerRace(DEFAULT_SIMULATION, 'aktiv', 2, 1)).toBe(RACE_IDS[3]);
    const run = runSimulation(1, { ...players, ticks: 3, ai: 2, players: 2 });
    expect(Object.values(run.final.empires).filter((e) => run.groupOf[e.id] === 'passiv').map((e) => e.race)).toEqual(['korund', 'lumen']);
  });

  it('lässt Späteinsteiger wie live beitreten und wertet sie ab dem Beitritt aus (Phase 131)', () => {
    expect(parseSimulationArgs(['--ticks', '100', '--late', '100'])).toBeNull();
    expect(parseSimulationArgs(['--late', '50', '--late-players', '0'])).toBeNull();
    const options = parseSimulationArgs(['--ticks', '160', '--ai', '4', '--players', '1', '--late', '100', '--late-players', '2', '--passive-races', 'korund'])!;
    const run = runSimulation(1, options);
    const late = Object.values(run.final.empires).filter((e) => run.groupOf[e.id]?.startsWith('spät-'));
    expect(late).toHaveLength(4);
    expect(late.filter((e) => run.groupOf[e.id] === 'spät-passiv').every((e) => e.race === 'korund')).toBe(true);
    // Beitritt bei Tick 100 mit Bonus-Quadranten und längerem Schutz (addEmpire)
    expect(run.late!.tick).toBe(run.samples[0]!.from + 100);
    for (const at of Object.values(run.late!.empires)) expect(at.protectedUntilTick).toBeGreaterThan(run.late!.tick + NEWBIE_PROTECTION_TICKS);
    // erst ab Beitritt in den Momentaufnahmen
    expect(Object.keys(run.samples[0]!.empires)).toHaveLength(4 + 2);
    expect(Object.keys(run.samples[1]!.empires)).toHaveLength(4 + 2 + 4);

    const summary = summarizeSimulation([run], options);
    expect(Object.keys(summary.final)).toEqual(['KI', 'passiv', 'aktiv', 'spät-passiv', 'spät-aktiv']);
    const l = summary.late!['spät-aktiv']!;
    expect(l).toMatchObject({ joinTick: run.late!.tick, empires: 2, attackedRate: 0, firstAttackAfter: null, defensesLost: 0 });
    expect(l.atEnd.score).toBeGreaterThan(l.atJoin.score);
    // gleich behandelt: abwechselnder Beitritt, Bonus-Quadranten nahezu gleich
    expect(Math.abs(summary.late!['spät-passiv']!.atJoin.quadrants - l.atJoin.quadrants)).toBeLessThanOrEqual(1);
    const text = formatSummary(summary);
    expect(text.find((l) => l.startsWith('  spät-aktiv  Beitritt Tick'))).toMatch(/Quadr\. [\d.]+ → [\d.]+/);
    expect(text.find((l) => l.startsWith('Verlauf je'))).toContain('spät-passiv | spät-aktiv');
    // ohne --late keine Späteinsteiger-Gruppen
    const plain = { ...DEFAULT_SIMULATION, ticks: 10, ai: 2, players: 1 };
    const s0 = summarizeSimulation([runSimulation(1, plain)], plain);
    expect(Object.keys(s0.final)).toEqual(['KI', 'passiv', 'aktiv']);
    expect(s0.late).toBeUndefined();
  });

  it('prüft --set-Pfade und schlägt bei Tippfehlern gültige vor (Phase 132)', () => {
    expect(parseSetList('ai.collective.annexBudgetShare=0.5, ships.terranPatrolFighter.attack=12')).toEqual([
      { path: 'ai.collective.annexBudgetShare', value: 0.5 },
      { path: 'ships.terranPatrolFighter.attack', value: 12 },
    ]);
    expect(parseSetList('ai.collective.annexBudgetShar=0.5')).toMatch(/gültig unter ai\.collective: .*meintest du: ai\.collective\.annexBudgetShare,/);
    expect(parseSetList('foo.bar=1')).toMatch(/gültig als Wurzel: ai, /);
    expect(parseSetList('ai.collective.annexBudgetShare=viel')).toMatch(/ist eine Zahl/);
    expect(parseSetList('ai.collective=1')).toMatch(/kein einzelner Wert/);
    expect(parseSetList('ai.collective.annexBudgetShare=1,ai.collective.annexBudgetShare=2')).toMatch(/doppelt/);
    expect(parseSetList('ai.collective.annexBudgetShare')).toMatch(/pfad=wert/);
    // Wahrheitswerte nur als true/false, sofern es solche Werte gibt
    const flag = settablePaths().find((p) => typeof parseSetList(`${p}=true`) !== 'string' && typeof parseSetList(`${p}=1`) === 'string');
    if (flag) expect(parseSetList(`${flag}=1`)).toMatch(/true\/false/);
    // mehrfach --set, einheitliche Schreibweise; --ab nur mit --set
    expect(parseSimulationArgs(['--set', 'ai.collective.annexBudgetShare=0.5', '--set', 'aiSpy.theft=0.9'])!.set).toBe('ai.collective.annexBudgetShare=0.5,aiSpy.theft=0.9');
    expect(parseSimulationArgs(['--ab', '1'])).toBeNull();
    const err: string[] = [];
    expect(runSimulateCommand(['--set', 'ships.fighter=3'], () => {}, (l) => err.push(l))).toBe(2);
    expect(err[0]).toMatch(/^--set: Unbekannter Pfad „ships\.fighter“; gültig unter ships: /);
  });

  it('setzt Werte nur für den Lauf, ohne geteilte Unterobjekte zu ändern, und stellt sie wieder her (Phase 132)', () => {
    const profiles = structuredClone(AI_PROFILES);
    const ships = structuredClone(SHIPS);
    const first = AI_PROFILES.collective.researchPlan[0]!;
    const entries = parseSetList(`ai.collective.researchPlan.0.1=${first[1] + 5},ships.terranPatrolFighter.attack=999`);
    if (typeof entries === 'string') throw new Error(entries);
    const seen = withSettings(entries, () => ({ level: AI_PROFILES.collective.researchPlan[0]![1], attack: SHIPS.terranPatrolFighter.attack, other: AI_PROFILES.nyxari.researchPlan }));
    expect(seen.level).toBe(first[1] + 5);
    expect(seen.attack).toBe(999);
    expect(seen.other).toEqual(profiles.nyxari.researchPlan);
    expect(AI_PROFILES).toEqual(profiles);
    expect(SHIPS).toEqual(ships);
    // auch nach einem Fehler im Lauf wiederhergestellt
    expect(() => withSettings(entries, () => { throw new Error('x'); })).toThrow('x');
    expect(SHIPS).toEqual(ships);
  });

  it('vergleicht mit --ab dieselben Seeds ohne und mit --set (Phase 132)', () => {
    const profiles = structuredClone(AI_PROFILES);
    const out: string[] = [];
    let saved: import('../src/simulateArchive').SaveInput | undefined;
    const args = ['--ticks', '150', '--seeds', '1', '--ai', '4', '--players', '1', '--set', 'ai.collective.attackChancePerTick=1', '--ab', '1', '--save'];
    expect(runSimulateCommand(args, (l) => out.push(l), () => {}, (input) => ((saved = input), '/archiv/lauf.json'))).toBe(0);
    expect(out[1]).toBe('Geändert nur für diesen Lauf (--set): ai.collective.attackChancePerTick=1');
    const ab = out.findIndex((l) => l.startsWith('A/B auf denselben Seeds'));
    expect(ab).toBeGreaterThan(0);
    // Basis ist der gewöhnliche Lauf ohne --set
    const plain = summarizeSimulation([runSimulation(1, { ...DEFAULT_SIMULATION, ticks: 150, seeds: 1, ai: 4, players: 1 })], { ...DEFAULT_SIMULATION, ticks: 150, seeds: 1, ai: 4, players: 1 });
    expect(saved!.summary.ab!.final).toEqual(plain.final);
    expect(saved!.summary.setup.set).toBe('ai.collective.attackChancePerTick=1');
    expect(AI_PROFILES).toEqual(profiles);
  }, 60_000);

  it('verteilt KI-Strategien je Rasse und wertet sie je Rasse × Strategie aus (Phase 133)', () => {
    // fest je Rasse hat Vorrang, sonst reihum mit --strategies
    const o = parseSimulationArgs(['--strategies', '1', '--strategy', 'nyxari:espionage'])!;
    expect(aiStrategyFor(o, 'nyxari', 3)).toBe('espionage');
    expect([0, 1, 6].map((k) => aiStrategyFor(o, 'terran', k))).toEqual([AI_STRATEGY_IDS[0], AI_STRATEGY_IDS[1], AI_STRATEGY_IDS[0]]);
    expect(aiStrategyFor(DEFAULT_SIMULATION, 'terran', 1)).toBeUndefined();
    expect(parseSimulationArgs(['--strategy', 'nyxari:wild'])).toBeNull();
    expect(parseSimulationArgs(['--strategy', 'nyxari:attack,nyxari:rush'])).toBeNull();
    expect(parseSimulationArgs(['--active-strategy', 'attack'])).toMatchObject({ activeStrategy: 'attack' });
    expect(parseSimulationArgs(['--active-strategy', 'wild'])).toBeNull();
    const err: string[] = [];
    runSimulateCommand(['--strategy', 'terran:wild'], () => {}, (l) => err.push(l));
    expect(err[0]).toMatch(/Unbekannte Strategie „wild“, gültig: standard, economy/);

    const options = parseSimulationArgs(['--ticks', '120', '--ai', '12', '--players', '1', '--ai-races', 'collective,terran', '--strategies', '1', '--active-strategy', 'economy'])!;
    const run = runSimulation(1, options);
    const ai = Object.values(run.final.empires).filter((e) => run.groupOf[e.id] === 'KI');
    // je Rasse jede Strategie einmal; standard ohne Feld
    for (const race of ['collective', 'terran']) {
      expect(ai.filter((e) => e.race === race).map((e) => run.strategyOf[e.id]).sort()).toEqual([...AI_STRATEGY_IDS].sort());
    }
    expect(ai.filter((e) => run.strategyOf[e.id] === 'standard').every((e) => e.aiStrategy === undefined)).toBe(true);
    expect(Object.values(run.final.empires).find((e) => run.groupOf[e.id] === 'aktiv')!.aiStrategy).toBe('economy');
    const summary = summarizeSimulation([run], options);
    const st = summary.strategies!;
    expect(Object.keys(st)).toEqual(['terran', 'collective']);
    const x = st.collective!.economy!;
    expect(x.empires).toBe(1);
    expect(x.rank).toBeGreaterThanOrEqual(1);
    expect(x.progress.map((p) => p.from)).toEqual([0, 100]);
    expect(x.progress.at(-1)!.quadrants).toBe(x.quadrants);
    const text = formatSummary(summary);
    expect(text.filter((l) => /^ {2}(terran|collective) +(standard|economy|defense|attack|espionage|rush) +1 /.test(l))).toHaveLength(12);
    // ohne Optionen keine Strategie-Auswertung
    const plain = { ...DEFAULT_SIMULATION, ticks: 5, ai: 2, players: 0 };
    expect(summarizeSimulation([runSimulation(1, plain)], plain).strategies).toBeUndefined();
  }, 60_000);
});

describe('Doku der Kommandozeile (docs/cli.md, 0.99.0)', () => {
  const doc = readFileSync(new URL('../../../docs/cli.md', import.meta.url), 'utf8');

  it('beschreibt jede Option von simulate, alle Rassen, Strategien und --set-Wurzeln', () => {
    const kebab = (key: string) => `--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
    for (const key of Object.keys(DEFAULT_SIMULATION)) expect(doc, kebab(key)).toContain(`\`${kebab(key)}`);
    expect(doc).toContain('`--save`');
    for (const race of RACE_IDS) expect(doc, race).toContain(`\`${race}\``);
    for (const strategy of AI_STRATEGY_IDS) expect(doc, strategy).toContain(`\`${strategy}\``);
    for (const root of Object.keys(SET_ROOTS)) expect(doc, root).toContain(`| \`${root}\` |`);
  });

  it('nennt jedes npm-Skript im Wurzelverzeichnis', () => {
    const pkg = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')) as { scripts: Record<string, string> };
    for (const name of Object.keys(pkg.scripts)) expect(doc, name).toMatch(new RegExp(`npm (run )?${name.replace(/[.:]/g, '\\$&')}\\b`));
  });
});
