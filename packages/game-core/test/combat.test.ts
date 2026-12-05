import { describe, expect, it } from 'vitest';
import {
  applyCombatLosses,
  getAttackMultiplier,
  getBaseLossRates,
  getConquestCount,
  getDefenseMultiplier,
  getDefensePower,
  getFleetAttackPower,
  getLossModifier,
  removeQuadrants,
  resolveBattle,
} from '../src/combat';
import { MIN_EMPIRE_QUADRANTS, QUADRANT_BASE_DEFENSE } from '../src/constants';
import { createInitialState, updateEmpire } from '../src/state';
import type { BuildingId, GameState } from '../src/types';
import { makeEmpire } from './helpers';

const noBuildings = (b: Partial<Record<BuildingId, number>> = {}) => ({
  spaceport: 0, titaniumMine: 0, dock: 0, scoutStation: 0, constructionHall: 0, ...b,
});

describe('Kampfkraft-Multiplikatoren', () => {
  it('Drakoniden +40 % Angriff, Terraner +25 % Verteidigung', () => {
    expect(getAttackMultiplier(makeEmpire('drakonid', { buildings: noBuildings() }))).toBeCloseTo(1.4);
    expect(getDefenseMultiplier(makeEmpire('terran', { buildings: noBuildings() }))).toBeCloseTo(1.25);
  });

  it('Rasse, Forschung und Späher-Stationen wirken multiplikativ', () => {
    const e = makeEmpire('drakonid', { quadrants: 100, buildings: noBuildings({ scoutStation: 10 }) });
    e.research = { ...e.research, weaponTech: 5 };
    // 1,4 × 1,2 × 1,1
    expect(getAttackMultiplier(e)).toBeCloseTo(1.848);
  });

  it('Angriffskraft summiert Angriffswerte der gewählten Schiffe', () => {
    const e = makeEmpire('elonid', { buildings: noBuildings() });
    expect(getFleetAttackPower(e, { elonidLightGlider: 10, elonidPrismFrigate: 2 })).toBe(46);
  });

  it('Verteidigung = Heimatschiffe + Grundverteidigung je Quadrant', () => {
    const e = makeEmpire('elonid', { quadrants: 50, buildings: noBuildings(), ships: { elonidPrismFrigate: 10 } });
    expect(getDefensePower(e)).toBe(50 * QUADRANT_BASE_DEFENSE + 90);
  });

  it('Spionageschiffe tragen nicht zur Verteidigung bei', () => {
    const a = makeEmpire('elonid', { buildings: noBuildings() });
    const b = makeEmpire('elonid', { buildings: noBuildings(), ships: { elonidWhisperScout: 100 } });
    expect(getDefensePower(b)).toBe(getDefensePower(a));
  });
});

describe('Verluste', () => {
  it('Drakoniden −30 %, Verstärkte Schilde −4 %/Level', () => {
    expect(getLossModifier(makeEmpire('drakonid'))).toBeCloseTo(0.7);
    const t = makeEmpire('terran');
    t.research = { ...t.research, reinforcedShields: 5 };
    expect(getLossModifier(t)).toBeCloseTo(0.8);
  });

  it('Basisraten: Sieger weniger bei Überlegenheit, Verlierer mehr (gedeckelt)', () => {
    expect(getBaseLossRates(100, 100)).toEqual({ winner: 0.1, loser: 0.3 });
    expect(getBaseLossRates(200, 100)).toEqual({ winner: 0.05, loser: 0.6 });
    expect(getBaseLossRates(1000, 100).loser).toBe(0.6);
  });

  it('applyCombatLosses rundet je Typ und lässt Spionageschiffe unberührt', () => {
    const r = applyCombatLosses({ terranFrigate: 10, terranPatrolFighter: 3, terranShadowRunner: 5 }, 0.25);
    expect(r.losses).toEqual({ terranFrigate: 3, terranPatrolFighter: 1 });
    expect(r.survivors).toEqual({ terranFrigate: 7, terranPatrolFighter: 2, terranShadowRunner: 5 });
  });

  it('Rundung "ceil" (Verlierer) kostet auch Kleinstflotten mindestens ein Schiff', () => {
    expect(applyCombatLosses({ terranFrigate: 1 }, 0.3).losses).toEqual({});
    expect(applyCombatLosses({ terranFrigate: 1 }, 0.3, 'ceil').losses).toEqual({ terranFrigate: 1 });
  });

  it('Rate wird auf [0, 1] begrenzt', () => {
    expect(applyCombatLosses({ terranFrigate: 4 }, 1.7).survivors).toEqual({});
  });
});

describe('Eroberung', () => {
  it('10 % der Quadranten, Drakoniden +20 %', () => {
    const def = makeEmpire('terran', { quadrants: 100 });
    expect(getConquestCount(makeEmpire('terran'), def)).toBe(10);
    expect(getConquestCount(makeEmpire('drakonid'), def)).toBe(12);
  });

  it('mindestens 1, aber Verteidiger behält MIN_EMPIRE_QUADRANTS', () => {
    expect(getConquestCount(makeEmpire('terran'), makeEmpire('terran', { quadrants: 12 }))).toBe(1);
    expect(getConquestCount(makeEmpire('terran'), makeEmpire('terran', { quadrants: MIN_EMPIRE_QUADRANTS }))).toBe(0);
  });

  it('removeQuadrants: zuerst freie, dann Bauaufträge, dann größter Gebäudebestand', () => {
    const e = makeEmpire('terran', {
      quadrants: 20,
      buildings: noBuildings({ spaceport: 8, titaniumMine: 6 }),
      buildQueue: [
        { building: 'dock', count: 2, ticksLeft: 1 },
        { building: 'scoutStation', count: 2, ticksLeft: 3 },
      ],
    });
    // frei: 20 − 14 − 4 = 2
    // 5: 2 frei + 2 scoutStation (neuester Auftrag) + 1 dock
    const r5 = removeQuadrants(e, 5);
    expect(r5.buildQueue).toEqual([{ building: 'dock', count: 1, ticksLeft: 1 }]);
    expect(r5.buildings).toEqual(e.buildings);
    // 8: zusätzlich alle Aufträge + 2 Gebäude vom größten Bestand
    const r8 = removeQuadrants(e, 8);
    expect(r8.quadrants).toBe(12);
    expect(r8.buildQueue).toEqual([]);
    expect(r8.buildings).toMatchObject({ spaceport: 6, titaniumMine: 6 });
  });
});

describe('resolveBattle', () => {
  const A = 'empire-01';
  const B = 'empire-02';

  function game(seed = 1): GameState {
    return createInitialState({
      seed,
      players: [
        { name: 'A', race: 'drakonid', isAI: false },
        { name: 'B', race: 'terran', isAI: true },
      ],
    });
  }

  it('übermächtiger Angreifer siegt, erobert Quadranten und verliert wenig', () => {
    const s = updateEmpire(game(), B, (e) => ({ ...e, ships: { terranFrigate: 10 } }));
    const out = resolveBattle(s, A, B, { drakonidWyrmDreadnought: 50 });
    expect(out.report.attackerWon).toBe(true);
    expect(out.report.quadrantsConquered).toBe(6); // 50 × 0,1 × 1,2
    expect(out.state.empires[A]!.quadrants).toBe(56);
    expect(out.state.empires[B]!.quadrants).toBe(44);
    expect(out.report.defenderLosses.terranFrigate).toBeGreaterThan(0);
    expect(out.survivors.drakonidWyrmDreadnought).toBeGreaterThanOrEqual(49);
  });

  it('zu schwacher Angreifer verliert ohne Eroberung', () => {
    const out = resolveBattle(game(), A, B, { drakonidClawFighter: 5 });
    expect(out.report.attackerWon).toBe(false);
    expect(out.report.quadrantsConquered).toBe(0);
    expect(out.state.empires[B]!.quadrants).toBe(50);
    expect(out.report.attackerLosses.drakonidClawFighter).toBeGreaterThan(0);
  });

  it('ist deterministisch und verbraucht den PRNG', () => {
    const s = game(5);
    const a = resolveBattle(s, A, B, { drakonidFlameCruiser: 12 });
    const b = resolveBattle(s, A, B, { drakonidFlameCruiser: 12 });
    expect(a).toEqual(b);
    expect(a.state.rng).not.toBe(s.rng);
  });

  it('Zufallsschwankung bleibt innerhalb ±10 %', () => {
    const s = game();
    const base = getFleetAttackPower(s.empires[A]!, { drakonidFlameCruiser: 12 });
    for (let seed = 0; seed < 50; seed++) {
      const out = resolveBattle({ ...s, rng: seed }, A, B, { drakonidFlameCruiser: 12 });
      expect(out.report.attackPower).toBeGreaterThanOrEqual(Math.floor(base * 0.9));
      expect(out.report.attackPower).toBeLessThanOrEqual(Math.ceil(base * 1.1));
    }
  });
});
