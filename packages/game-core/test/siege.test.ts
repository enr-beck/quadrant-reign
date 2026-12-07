import { describe, expect, it } from 'vitest';
import { resolveBattle } from '../src/combat';
import { SIEGE_LOSS_FACTOR, SIEGE_WINDOW_TICKS, STATE_VERSION } from '../src/constants';
import { getSiegeLossFactor, getSiegeStatus, recordLostDefense } from '../src/protection';
import { createInitialState, migrateState, updateEmpire } from '../src/state';
import type { GameState } from '../src/types';
import { makeEmpire } from './helpers';

const A = 'empire-01';
const B = 'empire-02';

describe('Angriffs-Status', () => {
  const at = (tick: number) => ({ tick });

  it('weiß ohne, gelb mit einer, rot mit mehr als einer verlorenen Verteidigung im Fenster', () => {
    expect(getSiegeStatus(at(100), makeEmpire('terran', { lostDefenseTicks: [] }))).toBe('white');
    expect(getSiegeStatus(at(100), makeEmpire('terran', { lostDefenseTicks: [90] }))).toBe('yellow');
    expect(getSiegeStatus(at(100), makeEmpire('terran', { lostDefenseTicks: [80, 95] }))).toBe('red');
    expect(getSiegeStatus(at(100), makeEmpire('terran', { lostDefenseTicks: [60, 80, 95] }))).toBe('red');
  });

  it('betrachtet genau die letzten SIEGE_WINDOW_TICKS', () => {
    const e = makeEmpire('terran', { lostDefenseTicks: [100] });
    expect(getSiegeStatus(at(100 + SIEGE_WINDOW_TICKS - 1), e)).toBe('yellow');
    expect(getSiegeStatus(at(100 + SIEGE_WINDOW_TICKS), e)).toBe('white');
  });

  it('Verlustfaktor je Status', () => {
    expect(getSiegeLossFactor(at(10), makeEmpire('terran', { lostDefenseTicks: [] }))).toBe(SIEGE_LOSS_FACTOR.white);
    expect(getSiegeLossFactor(at(10), makeEmpire('terran', { lostDefenseTicks: [5] }))).toBe(SIEGE_LOSS_FACTOR.yellow);
    expect(getSiegeLossFactor(at(10), makeEmpire('terran', { lostDefenseTicks: [4, 5] }))).toBe(SIEGE_LOSS_FACTOR.red);
    expect(SIEGE_LOSS_FACTOR.yellow).toBeLessThan(SIEGE_LOSS_FACTOR.white);
    expect(SIEGE_LOSS_FACTOR.red).toBeLessThan(SIEGE_LOSS_FACTOR.yellow);
  });

  it('recordLostDefense hängt an und vergisst Einträge außerhalb des Fensters', () => {
    const e = recordLostDefense(makeEmpire('terran', { lostDefenseTicks: [10, 70] }), 100);
    expect(e.lostDefenseTicks).toEqual([70, 100]);
  });
});

describe('Angriffs-Status im Kampf', () => {
  /** B (Terraner) mit 10 Fregatten und 100 Quadranten, A (Drakoniden) greift übermächtig an. */
  function game(lostDefenseTicks: number[] = []): GameState {
    const s = createInitialState({
      seed: 1,
      players: [
        { name: 'A', race: 'drakonid', isAI: false },
        { name: 'B', race: 'terran', isAI: true },
      ],
    });
    return updateEmpire({ ...s, tick: 200 }, B, (e) => ({ ...e, quadrants: 100, ships: { terranEscortFrigate: 100 }, lostDefenseTicks }));
  }
  const fleet = { drakonidWyrmDreadnought: 400 };

  it('weiß: volle Verluste, die verlorene Verteidigung wird gemerkt', () => {
    const out = resolveBattle(game(), A, B, fleet);
    expect(out.report.attackerWon).toBe(true);
    expect(out.report.quadrantsConquered).toBe(12); // 100 × 0,1 × 1,2
    expect(out.report.defenderSiege).toBeUndefined();
    expect(out.state.empires[B]!.lostDefenseTicks).toEqual([200]);
    expect(getSiegeStatus(out.state, out.state.empires[B]!)).toBe('yellow');
  });

  it('gelb halbiert, rot viertelt eroberte Quadranten und Schiffsverluste', () => {
    const white = resolveBattle(game(), A, B, fleet).report;
    const yellow = resolveBattle(game([190]), A, B, fleet).report;
    const red = resolveBattle(game([180, 190]), A, B, fleet).report;
    expect(yellow.quadrantsConquered).toBe(6);
    expect(red.quadrantsConquered).toBe(3);
    expect(yellow.defenderSiege).toBe('yellow');
    expect(red.defenderSiege).toBe('red');
    const lost = (r: typeof white) => r.defenderLosses.terranEscortFrigate ?? 0;
    expect(lost(white)).toBeGreaterThan(0);
    expect(lost(yellow)).toBeLessThan(lost(white));
    expect(lost(red)).toBeLessThan(lost(yellow));
    // Faktor auf die Verlustrate (Aufrunden der Stückzahl erlaubt höchstens 1 Schiff Abweichung)
    expect(lost(yellow)).toBeLessThanOrEqual(Math.ceil(lost(white) * SIEGE_LOSS_FACTOR.yellow) + 1);
    expect(lost(red)).toBeLessThanOrEqual(Math.ceil(lost(white) * SIEGE_LOSS_FACTOR.red) + 1);
  });

  it('mindestens ein Quadrant wird auch im roten Status erobert', () => {
    const s = updateEmpire(game([180, 190]), B, (e) => ({ ...e, quadrants: 20 }));
    expect(resolveBattle(s, A, B, fleet).report.quadrantsConquered).toBe(1);
  });

  it('abgewehrte Angriffe zählen nicht für den Status', () => {
    const out = resolveBattle(game(), A, B, { drakonidClawFighter: 5 });
    expect(out.report.attackerWon).toBe(false);
    expect(out.state.empires[B]!.lostDefenseTicks).toEqual([]);
  });

  it('der Angreifer behält seine vollen Verluste', () => {
    const white = resolveBattle(game(), A, B, fleet).report;
    const red = resolveBattle(game([180, 190]), A, B, fleet).report;
    expect(red.attackerLosses).toEqual(white.attackerLosses);
  });
});

describe('Spielstand-Version 13', () => {
  it('Version 12 und 11 werden angehoben: alle Imperien ohne verlorene Verteidigungen und Spionageziele', () => {
    const s = createInitialState({ seed: 1, players: [{ name: 'A', race: 'terran', isAI: false }, { name: 'B', race: 'terran', isAI: true }] });
    const strip = (version: number) => ({
      ...s,
      version,
      empires: Object.fromEntries(
        Object.entries(s.empires).map(([id, { lostDefenseTicks: _gone, lastSpyTickByTarget: _new, ...rest }]) => [id, rest]),
      ),
    });
    for (const version of [12, 11]) {
      const migrated = migrateState(JSON.parse(JSON.stringify(strip(version))))!;
      expect(migrated.version).toBe(STATE_VERSION);
      expect(migrated.empires).toEqual(s.empires);
    }
  });
});
