import { describe, expect, it } from 'vitest';
import {
  applyCombatLosses,
  combatBreakdownFor,
  getAttackMultiplier,
  getForceRatio,
  getBaseLossRates,
  getConquestCount,
  getDefenseMultiplier,
  getDefensePower,
  getFleetAttackPower,
  getLossModifier,
  getRecycledCredits,
  getShipsValue,
  removeQuadrants,
  resolveBattle,
} from '../src/combat';
import { CONQUEST_MAX_SHARE_OF_OWN, CONQUEST_RATE, MARKET_BASE_PRICE, MIN_EMPIRE_QUADRANTS, QUADRANT_BASE_DEFENSE, REPORT_LUCK_DECIMALS } from '../src/constants';
import { updateEmpire } from '../src/state';
import type { BuildingId, GameState, RaceId, ShipCounts } from '../src/types';
import { createRng } from '../src/rng';
import { makeEmpire, testGame } from './helpers';

const noBuildings = (b: Partial<Record<BuildingId, number>> = {}) => ({
  spaceport: 0, titaniumMine: 0, dock: 0, scoutStation: 0, constructionHall: 0, naniteFactory: 0, resourceBunker: 0, undergroundHangar: 0, intelligenceCenter: 0, refinery: 0, ...b,
});

describe('Kampfkraft-Multiplikatoren', () => {
  it('kein Rassenfaktor mehr: die Rassenstärke steckt in den Schiffswerten (Phase 75)', () => {
    for (const race of ['drakonid', 'terran', 'korund', 'pyrarch'] as RaceId[]) {
      expect(getAttackMultiplier(makeEmpire(race, { buildings: noBuildings() }))).toBe(1);
      expect(getDefenseMultiplier(makeEmpire(race, { buildings: noBuildings() }))).toBe(1);
    }
  });

  it('Forschung und Späher-Stationen wirken multiplikativ', () => {
    const e = makeEmpire('drakonid', { quadrants: 100, buildings: noBuildings({ scoutStation: 10 }) });
    e.research = { ...e.research, weaponTech: 5 };
    // 1,2 × 1,1
    expect(getAttackMultiplier(e)).toBeCloseTo(1.32);
  });

  it('Angriffskraft summiert Angriffswerte der gewählten Schiffe', () => {
    const e = makeEmpire('nyxari', { buildings: noBuildings() });
    expect(getFleetAttackPower(e, { nyxariLightGlider: 10, nyxariSpectralCruiser: 2 })).toBe(280);
  });

  it('Verteidigung = Heimatschiffe + Grundverteidigung je Quadrant', () => {
    const e = makeEmpire('nyxari', { quadrants: 50, buildings: noBuildings(), ships: { nyxariPrismFrigate: 10 } });
    expect(getDefensePower(e)).toBe(50 * QUADRANT_BASE_DEFENSE + 300);
  });

  it('Spionageschiffe tragen nicht zur Verteidigung bei', () => {
    const a = makeEmpire('nyxari', { buildings: noBuildings() });
    const b = makeEmpire('nyxari', { buildings: noBuildings(), ships: { nyxariWhisperScout: 100 } });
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
    const r = applyCombatLosses({ terranEscortFrigate: 10, terranPatrolFighter: 3, terranNightjar: 5 }, 0.25);
    expect(r.losses).toEqual({ terranEscortFrigate: 3, terranPatrolFighter: 1 });
    expect(r.survivors).toEqual({ terranEscortFrigate: 7, terranPatrolFighter: 2, terranNightjar: 5 });
  });

  it('ohne PRNG (Kampfrechner) kaufmännisch gerundet, ohne PRNG-Feld im Ergebnis', () => {
    expect(applyCombatLosses({ terranEscortFrigate: 1 }, 0.3)).toEqual({ survivors: { terranEscortFrigate: 1 }, losses: {} });
    expect(applyCombatLosses({ terranEscortFrigate: 2 }, 0.3).losses).toEqual({ terranEscortFrigate: 1 });
  });

  describe('Zufallsrundung mit PRNG (Phase 74)', () => {
    const lossesOver = (ships: ShipCounts, rate: number, runs: number) => {
      let rng = createRng(7);
      const totals: number[] = [];
      for (let i = 0; i < runs; i++) {
        const r = applyCombatLosses(ships, rate, rng);
        rng = r.rng!;
        totals.push(Object.values(r.losses).reduce((sum, n) => sum + (n ?? 0), 0));
      }
      return totals;
    };

    it('ganzzahliger Anteil geht immer verloren, der Bruchteil mit seiner Wahrscheinlichkeit (höchstens 1 mehr)', () => {
      // 10 × 0,25 = 2,5 → 2 oder 3
      const totals = lossesOver({ terranEscortFrigate: 10 }, 0.25, 400);
      expect(new Set(totals)).toEqual(new Set([2, 3]));
      const mean = totals.reduce((a, b) => a + b, 0) / totals.length;
      expect(mean).toBeGreaterThan(2.4);
      expect(mean).toBeLessThan(2.6);
    });

    it('Kleinstflotten: ein Schiff geht mit der Rate als Wahrscheinlichkeit verloren, nicht immer und nicht nie', () => {
      const totals = lossesOver({ terranEscortFrigate: 1 }, 0.3, 400);
      const share = totals.filter((n) => n === 1).length / totals.length;
      expect(share).toBeGreaterThan(0.24);
      expect(share).toBeLessThan(0.36);
    });

    it('ganzzahlige Verluste verbrauchen keinen Zufall; Spionageschiffe bleiben unberührt', () => {
      const rng = createRng(3);
      const r = applyCombatLosses({ terranEscortFrigate: 10, terranNightjar: 5 }, 0.3, rng);
      expect(r.losses).toEqual({ terranEscortFrigate: 3 });
      expect(r.survivors).toEqual({ terranEscortFrigate: 7, terranNightjar: 5 });
      expect(r.rng).toBe(rng);
    });

    it('deterministisch bei gleichem PRNG-Stand', () => {
      const ships = { terranEscortFrigate: 7, terranPatrolFighter: 3, terranLineCruiser: 1 };
      expect(applyCombatLosses(ships, 0.45, createRng(11))).toEqual(applyCombatLosses(ships, 0.45, createRng(11)));
    });
  });

  it('Rate wird auf [0, 1] begrenzt', () => {
    expect(applyCombatLosses({ terranEscortFrigate: 4 }, 1.7).survivors).toEqual({});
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

  it('höchstens CONQUEST_MAX_SHARE_OF_OWN der eigenen Quadranten (Phase 47)', () => {
    const attacker = makeEmpire('terran', { quadrants: 200 });
    const cap = Math.floor(200 * CONQUEST_MAX_SHARE_OF_OWN);
    // 10 % von 10.000 = 1.000 → gekappt
    expect(getConquestCount(attacker, makeEmpire('terran', { quadrants: 10_000 }))).toBe(cap);
    // Unterhalb der Grenze unverändert
    const below = Math.floor((cap / CONQUEST_RATE) * 0.5);
    expect(getConquestCount(attacker, makeEmpire('terran', { quadrants: below }))).toBe(Math.floor(below * CONQUEST_RATE));
    // Auch mit Eroberungsbonus nie darüber
    expect(getConquestCount(makeEmpire('chitari', { quadrants: 200 }), makeEmpire('terran', { quadrants: 10_000 }))).toBe(cap);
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
    return testGame({ seed, players: ['drakonid', 'terran:ai'] });
  }

  it('übermächtiger Angreifer siegt, erobert Quadranten und verliert wenig', () => {
    const s = updateEmpire(game(), B, (e) => ({ ...e, ships: { terranEscortFrigate: 10 } }));
    const out = resolveBattle(s, A, B, { drakonidWyrmDreadnought: 50 });
    expect(out.report.attackerWon).toBe(true);
    expect(out.report.quadrantsConquered).toBe(6); // 50 × 0,1 × 1,2
    expect(out.state.empires[A]!.quadrants).toBe(56);
    expect(out.state.empires[B]!.quadrants).toBe(44);
    expect(out.report.defenderLosses.terranEscortFrigate).toBeGreaterThan(0);
    expect(out.survivors.drakonidWyrmDreadnought).toBeGreaterThanOrEqual(49);
  });

  it('zu schwacher Angreifer verliert ohne Eroberung', () => {
    const s = updateEmpire(game(), B, (e) => ({ ...e, ships: { terranEscortFrigate: 30 } }));
    const out = resolveBattle(s, A, B, { drakonidClawFighter: 5 });
    expect(out.report.attackerWon).toBe(false);
    expect(out.report.quadrantsConquered).toBe(0);
    expect(out.state.empires[B]!.quadrants).toBe(50);
    expect(out.report.attackerLosses.drakonidClawFighter).toBeGreaterThan(0);
  });

  it('Aufschlüsselung ergibt die Kräfte des Berichts (Phase 49)', () => {
    let s = updateEmpire(game(3), B, (e) => ({
      ...e,
      ships: { terranEscortFrigate: 40 },
      buildings: { ...e.buildings, scoutStation: 5 },
      research: { ...e.research, defenseBelt: 2 },
    }));
    s = updateEmpire(s, A, (e) => ({ ...e, research: { ...e.research, weaponTech: 3 } }));
    const out = resolveBattle(s, A, B, { drakonidFlameCruiser: 12 });
    const { attack, defense } = out.breakdown;
    expect(attack.ships).toBe(12 * 81);
    expect(attack.base).toBe(0);
    expect(defense.ships).toBe(40 * 35);
    expect(defense.base).toBe(50 * QUADRANT_BASE_DEFENSE);
    const power = (p: typeof attack) => (p.ships + p.base) * (1 + p.bonus) * p.luck;
    // Phase 167: Der Bericht nennt den Glücksfaktor gerundet
    const tolerance = 0.5 / 10 ** REPORT_LUCK_DECIMALS;
    for (const [side, total] of [[attack, out.report.attackPower!], [defense, out.report.defensePower!]] as const) {
      expect(side.luck).toBe(Number(side.luck.toFixed(REPORT_LUCK_DECIMALS)));
      expect(Math.abs(power(side) - total)).toBeLessThanOrEqual((power(side) / side.luck) * tolerance + 0.5);
    }
    // Boni einzeln: Forschung, Späher-Stationen (kein Rassenanteil mehr, Phase 75)
    expect(attack.parts).toMatchObject({ scouts: 0 });
    expect(attack.parts).not.toHaveProperty('race');
    expect(attack.parts!.research).toBeCloseTo(0.12);
    expect(defense.parts!.research).toBeGreaterThan(0);
    expect(defense.parts!.scouts).toBeGreaterThan(0);
    expect(1 + defense.bonus).toBeCloseTo(getDefenseMultiplier(s.empires[B]!));
    expect(attack.lossRate).toBeGreaterThanOrEqual(0);
    expect(defense.lossRate).toBeGreaterThanOrEqual(0);
  });

  it('jede Seite sieht nur ihre eigenen Boni und Verlustquote, der Angreifer nichts von der Verteidigung', () => {
    const out = resolveBattle(game(), A, B, { drakonidFlameCruiser: 12 });
    const forAttacker = combatBreakdownFor('attacker', out.breakdown);
    expect(forAttacker.attack).toEqual(out.breakdown.attack);
    expect(forAttacker).not.toHaveProperty('defense');
    const forDefender = combatBreakdownFor('defender', out.breakdown);
    expect(forDefender.defense).toEqual(out.breakdown.defense);
    expect(forDefender.attack).not.toHaveProperty('parts');
    expect(forDefender.attack).not.toHaveProperty('lossRate');
  });

  it('Kräfteverhältnis: stärkere durch schwächere Kraft', () => {
    expect(getForceRatio(300, 100)).toBe(3);
    expect(getForceRatio(100, 400)).toBe(4);
    expect(getForceRatio(100, 0)).toBe(Infinity);
    expect(getForceRatio(0, 0)).toBe(1);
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

describe('Recycling und gegnerische Verluste (Rassenboni seit Phase 32)', () => {
  const A = 'empire-01';
  const B = 'empire-02';

  /** Angreifer der Rasse, Verteidiger Terraner mit 100 Geleitfregatten. */
  function game(attackerRace: RaceId): GameState {
    const s = testGame({ players: [attackerRace, 'terran:ai'] });
    return updateEmpire(s, B, (e) => ({ ...e, ships: { terranEscortFrigate: 100 } }));
  }

  it('Schiffswert = Credits + Titanium zum Grundkurs; Terraner recyceln 15 %', () => {
    const value = getShipsValue({ terranEscortFrigate: 2, terranNightjar: 1 });
    expect(value).toBe(2 * (40 + 140 * MARKET_BASE_PRICE) + getShipsValue({ terranNightjar: 1 }));
    expect(getRecycledCredits(makeEmpire('terran'), 1000)).toBe(150);
    expect(getRecycledCredits(makeEmpire('drakonid'), 1000)).toBe(0);
  });

  it('der terranische Verteidiger bekommt Credits aus allen zerstörten Schiffen, der Angreifer ohne Bonus nicht', () => {
    const s = game('drakonid');
    const out = resolveBattle(s, A, B, { drakonidWyrmDreadnought: 500 });
    const destroyed = getShipsValue(out.report.attackerLosses) + getShipsValue(out.report.defenderLosses);
    expect(destroyed).toBeGreaterThan(0);
    const recycled = Math.floor(destroyed * 0.15);
    expect(out.report.defenderRecycled).toBe(recycled);
    expect(out.report).not.toHaveProperty('attackerRecycled');
    expect(out.state.empires[B]!.resources.credits).toBe(s.empires[B]!.resources.credits + recycled);
    expect(out.state.empires[A]!.resources.credits).toBe(s.empires[A]!.resources.credits);
  });

  it('Pyrarchen fügen dem Gegner 30 % mehr Verluste zu', () => {
    // Bei großer Übermacht ist die Verlustrate des Verlierers gedeckelt (60 %), unabhängig von der Angriffskraft
    const normal = resolveBattle(game('drakonid'), A, B, { drakonidWyrmDreadnought: 500 });
    const fire = resolveBattle(game('pyrarch'), A, B, { pyrarchFireColossus: 500 });
    expect(normal.report.defenderLosses.terranEscortFrigate).toBe(60);
    expect(fire.report.defenderLosses.terranEscortFrigate).toBe(78); // 60 % × 1,3
  });
});
