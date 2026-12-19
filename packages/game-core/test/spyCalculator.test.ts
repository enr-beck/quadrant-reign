import { describe, expect, it } from 'vitest';
import { getAttackArrivalTick, getIntelFleetHomeTick, getReturningShips, withExtraShips } from '../src/calculator';
import { RECON_FULL_RATIO, SHADOW_COURIER_THEFT_BONUS_MAX, SHADOW_COURIER_THEFT_BONUS_PER_SHIP, SPY_MAX_SUCCESS_CHANCE, SPY_MIN_SUCCESS_CHANCE, SPY_TRAVEL_TICKS } from '../src/constants';
import { getReconLevel, getSabotageDamage, getSpyAttackPower, getSpyDefensePower, getSpyLosses, getSpyLossFactor, getSpySuccessChance, getTheftAmount } from '../src/espionage';
import { getFleetTravelTicks, getExposedResources } from '../src/modifiers';
import { getInterceptChance } from '../src/specialShips';
import { getSpiesNeeded, simulateSpyMission } from '../src/spyCalculator';
import type { IntelFleet } from '../src/types';
import { makeEmpire } from './helpers';

const attacker = makeEmpire('nyxari', { research: { ...makeEmpire('nyxari').research, cloakingFields: 3 } });
const target = makeEmpire('terran', {
  quadrants: 400,
  ships: { terranSignalWarden: 50, terranNightjar: 20, terranEscortFrigate: 300 },
  research: { ...makeEmpire('terran').research, defenseGrid: 2, operationsReserve: 3 },
  resources: { credits: 2_000_000, titanium: 500_000, nexium: 4_000 },
});

describe('Phase 135: Spionagerechner', () => {
  it('rechnet Chance, Stufe und Verluste wie die Mission', () => {
    const sent = { nyxariWhisperScout: 40 };
    const sim = simulateSpyMission(attacker, target, sent, 'recon');
    const a = getSpyAttackPower(attacker, sent, 'recon');
    const d = getSpyDefensePower(target);
    expect(sim.attackPower).toBe(a);
    expect(sim.defensePower).toBe(d);
    expect(sim.successChance).toBe(getSpySuccessChance(a, d));
    expect(sim.reconLevel).toBe(getReconLevel(a, d));
    const factor = getSpyLossFactor(a, d, 'recon');
    expect(factor).toBeLessThan(1);
    expect(sim.lossesOnSuccess).toBe(getSpyLosses(attacker, 40, true, target, factor));
    expect(sim.lossesOnFailure).toBe(getSpyLosses(attacker, 40, false, target, factor));
    expect(sim.expectedLosses).toBeCloseTo(sim.successChance * sim.lossesOnSuccess + (1 - sim.successChance) * sim.lossesOnFailure);
    expect(sim.theft).toBeNull();
    expect(sim.sabotage).toBeNull();
  });

  it('Abfangnetze senken die Erfolgschance', () => {
    const netted = { ...target, race: 'umbrite' as const, ships: { umbriteInterceptorNet: 10 } };
    const sim = simulateSpyMission(attacker, netted, { nyxariWhisperScout: 40 }, 'recon');
    expect(sim.interceptChance).toBe(getInterceptChance(netted));
    expect(sim.interceptChance).toBeGreaterThan(0);
    expect(sim.successChance).toBeCloseTo(sim.rawChance * (1 - sim.interceptChance));
  });

  it('Diebstahl aus den Vorräten des Berichts wie aus dem Spielstand; Sabotage wie die Mission', () => {
    const exposed = getExposedResources(target);
    const theft = simulateSpyMission(attacker, target, { nyxariWhisperScout: 100 }, 'theft', exposed);
    expect(theft.theft).toEqual(getTheftAmount(attacker, target, 100));
    expect(theft.theftBonus).toBe(0);
    expect(simulateSpyMission(attacker, target, { nyxariShadowCourier: 4, nyxariWhisperScout: 5 }, 'theft', exposed).theftBonus).toBeCloseTo(Math.min(SHADOW_COURIER_THEFT_BONUS_MAX, 4 * SHADOW_COURIER_THEFT_BONUS_PER_SHIP));
    expect(simulateSpyMission(attacker, target, { nyxariWhisperScout: 100 }, 'theft').theft).toBeNull();
    expect(simulateSpyMission(attacker, target, { nyxariWhisperScout: 100 }, 'sabotage').sabotage).toEqual(getSabotageDamage(target, 100));
  });

  it('ohne Spione keine Chance', () => {
    const sim = simulateSpyMission(attacker, target, {}, 'recon');
    expect(sim.successChance).toBe(0);
    expect(sim.reconLevel).toBeNull();
    expect(sim.expectedLosses).toBe(0);
  });

  it('nötige Spione: kleinste Zahl für erweiterte/vollständige Aufklärung und die höchste Chance', () => {
    const needed = getSpiesNeeded(attacker, target, 'nyxariWhisperScout', 'theft');
    const d = getSpyDefensePower(target);
    const recon = (n: number) => getReconLevel(getSpyAttackPower(attacker, { nyxariWhisperScout: n }, 'recon'), d);
    expect(recon(needed.full)).toBe('full');
    expect(recon(needed.full - 1)).not.toBe('full');
    expect(recon(needed.extended)).not.toBe('basic');
    expect(recon(needed.extended - 1)).toBe('basic');
    expect(needed.full * getSpyAttackPower(attacker, { nyxariWhisperScout: 1 }, 'recon')).toBeGreaterThanOrEqual(d * RECON_FULL_RATIO);
    const chance = (n: number) => getSpySuccessChance(getSpyAttackPower(attacker, { nyxariWhisperScout: n }, 'theft'), d);
    expect(chance(needed.maxChance)).toBe(SPY_MAX_SUCCESS_CHANCE);
    expect(chance(needed.maxChance - 1)).toBeLessThan(SPY_MAX_SUCCESS_CHANCE);
    // Ohne Abwehr reicht ein Spion; Schiffe ohne Spionageangriff kommen nie ans Ziel
    const bare = { ...target, quadrants: 0, ships: {} };
    expect(getSpiesNeeded(attacker, bare, 'nyxariWhisperScout', 'recon')).toEqual({ extended: 1, full: 1, maxChance: 1 });
    expect(getSpiesNeeded(attacker, target, 'terranEscortFrigate', 'recon')).toEqual({ extended: 0, full: 0, maxChance: 0 });
    expect(SPY_MIN_SUCCESS_CHANCE).toBeGreaterThan(0);
  });
});

describe('Phase 135: heimkehrende Flotten im Kampfrechner', () => {
  const owner = makeEmpire('terran');
  const fleet = (phase: IntelFleet['phase'], arrivalTick: number, ships: IntelFleet['ships'], mission?: IntelFleet['mission']): IntelFleet => ({
    targetId: 'empire-09',
    ships,
    phase,
    arrivalTick,
    ...(mission ? { mission } : {}),
  });

  it('Ankunft des eigenen Angriffs = jetzt + Flugzeit der Flotte', () => {
    expect(getAttackArrivalTick(attacker, { nyxariWhisperScout: 1 }, 100)).toBe(100 + getFleetTravelTicks(attacker, { nyxariWhisperScout: 1 }));
  });

  it('Heimweg zählt bis zur Ankunft (einschließlich), Hinflug mit Rückflug, Spione mit ihrer Flugzeit', () => {
    const back = getFleetTravelTicks(owner, { terranEscortFrigate: 1 });
    expect(getIntelFleetHomeTick(owner, fleet('returning', 50, {}))).toBe(50);
    expect(getIntelFleetHomeTick(owner, fleet('outbound', 50, { terranEscortFrigate: 1 }))).toBe(50 + back);
    expect(getIntelFleetHomeTick(owner, fleet('outbound', 50, { terranNightjar: 5 }, 'recon'))).toBe(50 + SPY_TRAVEL_TICKS);

    const fleets = [
      fleet('returning', 60, { terranEscortFrigate: 100 }),
      fleet('returning', 61, { terranEscortFrigate: 7 }),
      fleet('outbound', 60 - back, { terranEscortFrigate: 10 }),
      fleet('outbound', 59, { terranNightjar: 4 }, 'recon'),
    ];
    const result = getReturningShips(owner, fleets, 60);
    expect(result).toEqual({ ships: { terranEscortFrigate: 110 }, fleets: 2, later: 2 });
    expect(getReturningShips(owner, [], 60)).toEqual({ ships: {}, fleets: 0, later: 0 });
    expect(withExtraShips(target, result.ships).ships.terranEscortFrigate).toBe(410);
  });
});
