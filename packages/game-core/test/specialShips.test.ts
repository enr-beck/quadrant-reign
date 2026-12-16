import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { aiBuildSpecialShips, chooseAttackFleet } from '../src/ai';
import { getFleetAttackPower, getDefensePower } from '../src/combat';
import {
  AI_PROFILES,
  DEEP_DRILLER_NEXIUM_PER_TICK,
  DEEP_DRILLER_TITANIUM_PER_TICK,
  GUIDING_STAR_BONUS,
  RACE_IDS,
  RESEARCH,
  SHADOW_COURIER_THEFT_BONUS_MAX,
  SHADOW_COURIER_THEFT_BONUS_PER_SHIP,
  SHIPS,
  SPECIAL_SHIP_CAPACITY,
  SPECIAL_SHIP_COST_NEXIUM,
  STATE_VERSION,
} from '../src/constants';
import { getTheftAmount } from '../src/espionage';
import { getFleetTravelTicks, getResourceDeltaPerTick, getShipCost, getUsedCapacity } from '../src/modifiers';
import { REASONS } from '../src/reasons';
import { checkCanResearch } from '../src/research';
import {
  countSpecialShips,
  getTheftBonus,
  getCommandBonus,
  getJumpTravelFactor,
  getNestBrood,
  getSpecialShipLimit,
  getSpecialShipType,
} from '../src/specialShips';
import { migrateState } from '../src/state';
import { advanceTick, getShipBrood } from '../src/tick';
import type { Empire, RaceId } from '../src/types';
import { makeEmpire, reasonOf, testGame } from './helpers';

const A = 'empire-01';

/** Imperium mit Sonderprojekte, viel Vorrat und Platz. */
function unlocked(race: RaceId, overrides: Partial<Empire> = {}): Empire {
  const e = makeEmpire(race);
  return {
    ...e,
    quadrants: 200,
    resources: { credits: 1_000_000, titanium: 1_000_000, nexium: 10_000 },
    research: { ...e.research, nexiumSynthesis: 2, specialProjects: 1 },
    ...overrides,
  };
}

describe('Forschung Sonderprojekte (Phase 92)', () => {
  it('Ebene 3, eine Stufe, braucht Nexium-Synthese 2', () => {
    expect(RESEARCH.specialProjects).toMatchObject({ tier: 3, maxLevel: 1 });
    expect(RESEARCH.specialProjects.requires).toEqual([{ research: 'nexiumSynthesis', level: 2 }]);
    const e = makeEmpire('nyxari', { resources: { credits: 1_000_000, titanium: 0, nexium: 0 } });
    expect(checkCanResearch(e, 'specialProjects')).toEqual({ ok: false, reason: REASONS.RESEARCH_LOCKED });
    expect(checkCanResearch({ ...e, research: { ...e.research, nexiumSynthesis: 2 } }, 'specialProjects').ok).toBe(true);
  });

  it('seit Phase 93 hat jede Rasse ein Spezialschiff und kann Sonderprojekte erforschen', () => {
    for (const race of RACE_IDS) {
      expect(getSpecialShipType(race), race).toBeDefined();
      const e = makeEmpire(race, { resources: { credits: 1_000_000, titanium: 0, nexium: 0 } });
      expect(checkCanResearch({ ...e, research: { ...e.research, nexiumSynthesis: 2 } }, 'specialProjects'), race).not.toEqual({
        ok: false,
        reason: REASONS.RESEARCH_NOT_FOR_RACE,
      });
    }
  });
});

describe('Bau von Spezialschiffen', () => {
  it('erst mit Sonderprojekte', () => {
    const e = unlocked('lumen');
    const s = testGame({ empires: { [A]: { ...e, research: { ...e.research, specialProjects: 0 } } } });
    expect(reasonOf(s, { type: 'BUILD_SHIPS', empireId: A, shipType: 'lumenGuidingStar', count: 1 })).toBe(REASONS.SHIP_LOCKED);
  });

  it('kostet Nexium, belegt 5 Kapazität und dauert 40 Ticks', () => {
    const e = unlocked('lumen');
    expect(getShipCost(e, 'lumenGuidingStar', 2).nexium).toBe(2 * SPECIAL_SHIP_COST_NEXIUM);
    const s = testGame({ empires: { [A]: e } });
    const after = applyAction(s, { type: 'BUILD_SHIPS', empireId: A, shipType: 'lumenGuidingStar', count: 2 }).empires[A]!;
    expect(after.resources.nexium).toBe(e.resources.nexium - 2 * SPECIAL_SHIP_COST_NEXIUM);
    expect(getUsedCapacity(after) - getUsedCapacity(e)).toBe(2 * SPECIAL_SHIP_CAPACITY);
    expect(after.shipQueue.at(-1)).toMatchObject({ shipType: 'lumenGuidingStar', count: 2, ticksLeft: SHIPS.lumenGuidingStar.buildTicks });
    const poor = testGame({ empires: { [A]: { ...e, resources: { ...e.resources, nexium: 10 } } } });
    expect(reasonOf(poor, { type: 'BUILD_SHIPS', empireId: A, shipType: 'lumenGuidingStar', count: 1 })).toBe(REASONS.INSUFFICIENT_NEXIUM);
  });

  it('Grenze 1 je 50 Quadranten (mindestens 1); Bauschleife und Flotten zählen mit', () => {
    expect(getSpecialShipLimit({ quadrants: 10 })).toBe(1);
    expect(getSpecialShipLimit({ quadrants: 149 })).toBe(2);
    expect(getSpecialShipLimit({ quadrants: 200 })).toBe(4);
    const e = unlocked('sylph', { quadrants: 120 });
    let s = testGame({ empires: { [A]: e } });
    expect(reasonOf(s, { type: 'BUILD_SHIPS', empireId: A, shipType: 'sylphJumpCorvette', count: 3 })).toBe(REASONS.SPECIAL_SHIP_LIMIT);
    s = applyAction(s, { type: 'BUILD_SHIPS', empireId: A, shipType: 'sylphJumpCorvette', count: 1 });
    s = applyAction(s, { type: 'BUILD_SHIPS', empireId: A, shipType: 'sylphJumpCorvette', count: 1 });
    expect(countSpecialShips(s.empires[A]!)).toBe(2);
    expect(reasonOf(s, { type: 'BUILD_SHIPS', empireId: A, shipType: 'sylphJumpCorvette', count: 1 })).toBe(REASONS.SPECIAL_SHIP_LIMIT);
    const inFleet = { ...e, ships: {}, fleets: [{ id: 1, targetId: 'x', ships: { sylphJumpCorvette: 2 }, phase: 'outbound' as const, ticksLeft: 3 }] };
    expect(countSpecialShips(inFleet)).toBe(2);
  });

  it('über der Grenze (nach Quadrantverlust) bleiben vorhandene Schiffe, neue gehen nicht', () => {
    const e = unlocked('korund', { quadrants: 60, ships: { korundDeepDriller: 3 } });
    const s = testGame({ empires: { [A]: e } });
    expect(reasonOf(s, { type: 'BUILD_SHIPS', empireId: A, shipType: 'korundDeepDriller', count: 1 })).toBe(REASONS.SPECIAL_SHIP_LIMIT);
    expect(s.empires[A]!.ships.korundDeepDriller).toBe(3);
  });
});

describe('Fähigkeiten', () => {
  it('Schattenkurier: Beute je Kurier höher, mit Obergrenze (Phase 140)', () => {
    const per = SHADOW_COURIER_THEFT_BONUS_PER_SHIP;
    const max = SHADOW_COURIER_THEFT_BONUS_MAX;
    const thief = makeEmpire('nyxari');
    const target = makeEmpire('terran', { resources: { credits: 10_000_000, titanium: 2_000_000, nexium: 50_000 } });
    expect(getTheftBonus({ nyxariWhisperScout: 10 })).toBe(0);
    expect(getTheftBonus({ nyxariWhisperScout: 10, nyxariShadowCourier: 1 })).toBeCloseTo(per);
    expect(getTheftBonus({ nyxariWhisperScout: 10, nyxariShadowCourier: 4 })).toBeCloseTo(Math.min(max, 4 * per));
    expect(getTheftBonus({ nyxariShadowCourier: Math.ceil(max / per) })).toBeCloseTo(max);
    expect(getTheftBonus({ nyxariShadowCourier: 3 * Math.ceil(max / per) })).toBeCloseTo(max);
    // Anteil und Obergrenzen je Spion wachsen gleich: doppelter Zuschlag = doppelte Beute (bis aufs Abrunden)
    const plain = getTheftAmount(thief, target, 1_000, 0);
    const doubled = getTheftAmount(thief, target, 1_000, 1);
    expect(doubled.credits).toBeGreaterThanOrEqual(2 * plain.credits - 1);
    expect(doubled.titanium).toBeGreaterThanOrEqual(2 * plain.titanium - 1);
    expect(doubled.nexium).toBeGreaterThanOrEqual(2 * plain.nexium - 1);
  });

  it('Schattenkurier: darf bei einer Raubmission mitfliegen', () => {
    const base = testGame({ players: ['nyxari', 'terran'], protectionOver: true });
    const B = 'empire-02';
    const rich = (s: typeof base) => ({
      ...s,
      empires: {
        ...s.empires,
        [A]: { ...s.empires[A]!, ships: { nyxariWhisperScout: 500, nyxariShadowCourier: 1 } },
        [B]: { ...s.empires[B]!, resources: { credits: 200_000, titanium: 50_000, nexium: 0 }, buildings: { ...s.empires[B]!.buildings, resourceBunker: 10 } },
      },
    });
    const s = rich(base);
    expect(validateAction(s, { type: 'SPY', empireId: A, targetId: B, mission: 'theft', spies: { nyxariWhisperScout: 500, nyxariShadowCourier: 1 } }).ok).toBe(true);
  });

  it('Tiefenbohrschiff: fördert zu Hause Titanium und Nexium, unterwegs nicht', () => {
    const e = unlocked('korund', { ships: {} });
    const drilled = { ...e, ships: { korundDeepDriller: 2 } };
    const before = getResourceDeltaPerTick(e);
    const after = getResourceDeltaPerTick(drilled);
    expect(after.titanium - before.titanium).toBe(2 * DEEP_DRILLER_TITANIUM_PER_TICK);
    expect(after.nexium - before.nexium).toBe(2 * DEEP_DRILLER_NEXIUM_PER_TICK);
    const away = { ...e, fleets: [{ id: 1, targetId: 'x', ships: { korundDeepDriller: 2 }, phase: 'outbound' as const, ticksLeft: 3 }] };
    expect(getResourceDeltaPerTick(away)).toEqual(before);
  });

  it('Leitstern: +2 % je Stern, höchstens 1 je angefangene 100 Schiffe der Gruppe', () => {
    expect(getCommandBonus({ lumenLightSeeker: 99, lumenGuidingStar: 1 })).toBeCloseTo(GUIDING_STAR_BONUS);
    // 150 Schiffe → höchstens 2 Sterne zählen
    expect(getCommandBonus({ lumenLightSeeker: 147, lumenGuidingStar: 3 })).toBeCloseTo(2 * GUIDING_STAR_BONUS);
    const e = makeEmpire('lumen');
    const fleet = { lumenLightSeeker: 99 };
    expect(getFleetAttackPower(e, { ...fleet, lumenGuidingStar: 1 })).toBeCloseTo(
      (getFleetAttackPower(e, fleet) + SHIPS.lumenGuidingStar.attack) * (1 + GUIDING_STAR_BONUS),
    );
    // daheim stärkt er die Verteidigung
    const home = getDefensePower({ ...e, ships: { lumenRefractorCruiser: 50, lumenGuidingStar: 1 } });
    const without = getDefensePower({ ...e, ships: { lumenRefractorCruiser: 50 } });
    expect(home).toBeGreaterThan(without + SHIPS.lumenGuidingStar.defense);
  });

  it('Sprungkorvette: halbe Flugzeit mit mindestens 1 Korvette je 250 Schiffe', () => {
    const e = makeEmpire('sylph');
    const base = getFleetTravelTicks(e, { sylphGustFighter: 249 });
    expect(getJumpTravelFactor({ sylphGustFighter: 249, sylphJumpCorvette: 1 })).toBe(0.5);
    expect(getFleetTravelTicks(e, { sylphGustFighter: 249, sylphJumpCorvette: 1 })).toBe(Math.ceil(base * 0.5));
    // 501 Schiffe brauchen 3 Korvetten
    expect(getJumpTravelFactor({ sylphGustFighter: 499, sylphJumpCorvette: 2 })).toBe(1);
    expect(getFleetTravelTicks(e, { sylphGustFighter: 499, sylphJumpCorvette: 2 })).toBe(base);
  });

  it('Sprungkorvette: die Flotte kommt schneller an', () => {
    const s = testGame({ players: ['sylph', 'terran'], protectionOver: true });
    const B = 'empire-02';
    const ready = { ...s, empires: { ...s.empires, [A]: { ...s.empires[A]!, ships: { sylphGustFighter: 100, sylphJumpCorvette: 1 } } } };
    const slow = applyAction(ready, { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: { sylphGustFighter: 100 } });
    const fast = applyAction(ready, { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: { sylphGustFighter: 100, sylphJumpCorvette: 1 } });
    expect(fast.empires[A]!.fleets[0]!.ticksLeft).toBe(Math.ceil(slow.empires[A]!.fleets[0]!.ticksLeft / 2));
  });

  it('Nestschiff: jeden 10. Tick 1 Panzerling je Nestschiff, bis zur freien Kapazität', () => {
    const home = { ships: { chitariNestShip: 3 } };
    expect(getNestBrood(home, 20, 100)).toEqual({ chitariCarapaceDrone: 3 });
    expect(getNestBrood(home, 21, 100)).toEqual({});
    expect(getNestBrood(home, 30, 2)).toEqual({ chitariCarapaceDrone: 2 });
    expect(getNestBrood(home, 40, 0)).toEqual({});
  });

  it('Nestschiff: im Tick entstehen Panzerlinge im Heimatsektor', () => {
    let s = testGame({ players: ['chitari'], empires: { [A]: unlocked('chitari', { ships: { chitariNestShip: 2 } }) } });
    s = { ...s, tick: 9 };
    const after = advanceTick(s).empires[A]!;
    expect(after.ships.chitariCarapaceDrone ?? 0).toBe(2);
  });

  it('Schiffsbrut des Kollektivs vermehrt keine Spezialschiffe', () => {
    const e = makeEmpire('collective', { quadrants: 100, ships: { collectiveBlastDrone: 10, lumenGuidingStar: 10 } });
    const brood = getShipBrood(e)!;
    expect(brood.bred.lumenGuidingStar ?? 0).toBe(0);
    expect(brood.progress.lumenGuidingStar ?? 0).toBe(0);
  });
});

describe('KI und Spielstand', () => {
  it('Forschungsplan: Sonderprojekte vor dem ersten Ebene-3-Schritt, nur bei Rassen mit Spezialschiff', () => {
    for (const race of ['nyxari', 'korund', 'lumen', 'sylph', 'chitari'] as RaceId[]) {
      const plan = AI_PROFILES[race].researchPlan;
      const special = plan.findIndex(([r]) => r === 'specialProjects');
      const firstOtherTier3 = plan.findIndex(([r]) => RESEARCH[r].tier === 3 && r !== 'specialProjects');
      expect(special, race).toBeGreaterThanOrEqual(0);
      expect(special, race).toBeLessThan(firstOtherTier3);
      const synth = plan.findIndex(([r, l]) => r === 'nexiumSynthesis' && l >= 2);
      expect(synth, race).toBeLessThan(special);
    }
  });

  it('KI baut ein Spezialschiff, sobald sie darf; Leitsterne fliegen alle mit', () => {
    const s = testGame({ empires: { [A]: { ...unlocked('lumen'), isAI: true } } });
    const after = aiBuildSpecialShips(s, A).empires[A]!;
    expect(after.shipQueue.some((o) => o.shipType === 'lumenGuidingStar')).toBe(true);
    const fleet = chooseAttackFleet(makeEmpire('lumen', { ships: { lumenLightSeeker: 100, lumenGuidingStar: 2 } }));
    expect(fleet.lumenGuidingStar).toBe(2);
  });

  it('Migration 24 → 25: Sonderprojekte Stufe 0', () => {
    const s = testGame({ players: ['terran', 'lumen'] });
    const old = JSON.parse(JSON.stringify(s)) as Record<string, unknown> & { empires: Record<string, { research: Record<string, number> }> };
    old.version = 24;
    for (const e of Object.values(old.empires)) delete e.research.specialProjects;
    const m = migrateState(old)!;
    expect(m.version).toBe(STATE_VERSION);
    for (const e of Object.values(m.empires)) expect(e.research.specialProjects).toBe(0);
  });
});

