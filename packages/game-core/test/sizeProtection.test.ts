import { describe, expect, it } from 'vitest';
import { simulateCombat } from '../src/calculator';
import { getConquestCount, resolveBattle, settleBattle, getDefensePower, getFleetAttackPower } from '../src/combat';
import { NEWBIE_PROTECTION_TICKS, QUADRANT_BASE_DEFENSE, SIEGE_LOSS_FACTOR, SIZE_PROTECTION_EXPONENT } from '../src/constants';
import { getEmpireScore, getSizeProtectionFactor } from '../src/protection';
import { createInitialState, updateEmpire } from '../src/state';
import type { GameState } from '../src/types';

describe('getSizeProtectionFactor (Phase 46)', () => {
  it('kein Schutz, wenn der Angreifer nicht größer ist', () => {
    expect(getSizeProtectionFactor(1_000, 1_000)).toBe(1);
    expect(getSizeProtectionFactor(500, 1_000)).toBe(1);
    expect(getSizeProtectionFactor(0, 0)).toBe(1);
  });

  it('(Verteidiger / Angreifer) hoch Exponent: doppelt so groß → 25 %', () => {
    expect(SIZE_PROTECTION_EXPONENT).toBe(2);
    expect(getSizeProtectionFactor(2_000, 1_000)).toBeCloseTo(0.25);
    expect(getSizeProtectionFactor(1_500, 1_000)).toBeCloseTo((1 / 1.5) ** 2);
    expect(getSizeProtectionFactor(1_000, 0)).toBe(0);
  });
});

describe('Kampf mit Größenschutz', () => {
  const A = 'empire-01';
  const B = 'empire-02';
  const fleet = { drakonidWyrmDreadnought: 200 };

  /** Angreifer A (Drakoniden) mit `attackerQuadrants`, Verteidiger B (Terraner) mit 200 Quadranten und 100 Fregatten. */
  function game(attackerQuadrants: number, lostDefenseTicks: number[] = []): GameState {
    let s = createInitialState({
      seed: 3,
      players: [
        { name: 'A', race: 'drakonid', isAI: false },
        { name: 'B', race: 'terran', isAI: true },
      ],
    });
    s = { ...s, tick: 200 };
    s = updateEmpire(s, A, (e) => ({ ...e, quadrants: attackerQuadrants }));
    s = updateEmpire(s, B, (e) => ({ ...e, quadrants: 200, ships: { terranEscortFrigate: 100 }, lostDefenseTicks }));
    return s;
  }

  it('gleich große Gegner: kein Größenschutz, kein Feld im Bericht', () => {
    const s = game(200);
    expect(getEmpireScore(s.empires[A]!)).toBeLessThanOrEqual(getEmpireScore(s.empires[B]!));
    const out = resolveBattle(s, A, B, fleet);
    expect(out.report.attackerWon).toBe(true);
    expect(out.report.defenderSizeFactor).toBeUndefined();
    expect(out.report.quadrantsConquered).toBe(getConquestCount(s.empires[A]!, s.empires[B]!));
  });

  it('größerer Angreifer: Verteidiger verliert weniger Quadranten und Schiffe', () => {
    const equal = resolveBattle(game(200), A, B, fleet);
    const s = game(2_000);
    const factor = getSizeProtectionFactor(getEmpireScore(s.empires[A]!), getEmpireScore(s.empires[B]!));
    expect(factor).toBeLessThan(0.5);
    const out = resolveBattle(s, A, B, fleet);
    expect(out.report.attackerWon).toBe(true);
    expect(out.report.defenderSizeFactor).toBeCloseTo(factor);
    expect(out.report.quadrantsConquered).toBe(getConquestCount(s.empires[A]!, s.empires[B]!, factor));
    expect(out.report.quadrantsConquered).toBeLessThan(equal.report.quadrantsConquered);
    expect(out.report.defenderLosses.terranEscortFrigate ?? 0).toBeLessThan(equal.report.defenderLosses.terranEscortFrigate ?? 0);
    // Die Verluste des Angreifers ändern sich nicht
    expect(out.report.attackerLosses).toEqual(equal.report.attackerLosses);
  });

  it('wirkt zusammen mit dem Angriffs-Status (Faktoren multiplizieren sich)', () => {
    const s = game(2_000, [195]); // gelb
    const factor = getSizeProtectionFactor(getEmpireScore(s.empires[A]!), getEmpireScore(s.empires[B]!));
    const out = resolveBattle(s, A, B, fleet);
    expect(out.report.defenderSiege).toBe('yellow');
    expect(out.report.quadrantsConquered).toBe(getConquestCount(s.empires[A]!, s.empires[B]!, factor * SIEGE_LOSS_FACTOR.yellow));
  });

  it('settleBattle ohne Größenfaktor bleibt wie bisher', () => {
    const s = game(2_000);
    const a = s.empires[A]!;
    const d = s.empires[B]!;
    const args = [a, d, fleet, getFleetAttackPower(a, fleet), getDefensePower(d), 1] as const;
    expect(settleBattle(...args)).toEqual(settleBattle(...args, 1));
  });

  it('der Kampfrechner rechnet mit denselben Punkten wie der Kampf', () => {
    const s = game(2_000);
    const a = s.empires[A]!;
    const d = s.empires[B]!;
    const sim = simulateCombat(a, d, fleet, { attackerScore: getEmpireScore(a), defenderScore: getEmpireScore(d) });
    expect(sim.sizeFactor).toBeCloseTo(getSizeProtectionFactor(getEmpireScore(a), getEmpireScore(d)));
    expect(sim.expected.quadrantsConquered).toBe(resolveBattle(s, A, B, fleet).report.quadrantsConquered);
    expect(simulateCombat(a, d, fleet).sizeFactor).toBe(1);
  });
});

describe('Balancing Phase 46', () => {
  it('keine Grundverteidigung je Quadrant (Phase 65), Anfängerschutz 96 Ticks', () => {
    expect(QUADRANT_BASE_DEFENSE).toBe(0);
    expect(NEWBIE_PROTECTION_TICKS).toBe(96);
  });
});
