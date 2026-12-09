import { describe, expect, it } from 'vitest';
import { NEWBIE_PROTECTION_TICKS } from '@quadrant-reign/game-core';
import { DEFAULT_SIMULATION, parseSimulationArgs, runSimulateCommand, runSimulation } from '../src/simulateCli';

describe('Simulation der KI-Aggressivität', () => {
  it('liest die Optionen und lehnt Unsinn ab', () => {
    expect(parseSimulationArgs([])).toEqual(DEFAULT_SIMULATION);
    expect(parseSimulationArgs(['--ticks', '50', '--ai', '4'])).toMatchObject({ ticks: 50, ai: 4 });
    expect(parseSimulationArgs(['--ticks', '0'])).toBeNull();
    expect(parseSimulationArgs(['--foo', '1'])).toBeNull();
    expect(parseSimulationArgs(['--ticks', 'x'])).toBeNull();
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
    expect(out.slice(raceHeader + 2).filter((l) => /^ {2}(terran|drakonid|nyxari) /.test(l))).toHaveLength(3);
    expect(runSimulateCommand(['--seeds', '0'], (l) => out.push(l), (l) => err.push(l))).toBe(2);
    expect(err[0]).toMatch(/Aufruf/);
  });
});
