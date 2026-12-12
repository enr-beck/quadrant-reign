import { describe, expect, it } from 'vitest';
import { chooseAttackFleet } from '../src/ai';
import { resolveBattle } from '../src/combat';
import {
  ASSIMILATOR_MAX_SHARE,
  EMBER_BOMBER_MAX_PER_BATTLE,
  HOARD_RAIDER_CARGO_PER_SHIP,
  INTERCEPTOR_NET_MAX_CHANCE,
  MARKET_BASE_PRICE,
  SALVAGE_CARRIER_SHIPS_PER_CARRIER,
  SHIPS,
} from '../src/constants';
import { resolveSpyMission } from '../src/espionage';
import { countShips } from '../src/ships';
import {
  burnBuildings,
  getAssimilatedShips,
  getInterceptChance,
  getPlunder,
  getRecoveredShips,
  getScorchCount,
  getSpecialShipType,
} from '../src/specialShips';
import { updateEmpire } from '../src/state';
import type { BuildingId, GameState, RaceId, ShipCounts } from '../src/types';
import { makeEmpire, testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';

/** Angreifer `race` gegen einen KI-Verteidiger `defenderRace`, PRNG je Seed. */
function duel(race: RaceId, defenderRace: RaceId, seed = 1): GameState {
  return testGame({ seed, players: [race, `${defenderRace}:ai`], protectionOver: true });
}

const total = (r: Partial<Record<BuildingId, number>> | undefined) => Object.values(r ?? {}).reduce((s, n) => s + (n ?? 0), 0);

describe('Spezialschiffe Teil 2 (Phase 93): Definitionen', () => {
  it('jede der fünf Rassen hat jetzt ihr Schiff mit Fähigkeit', () => {
    const expected: Record<string, string> = {
      terran: 'salvage',
      drakonid: 'plunder',
      collective: 'assimilate',
      pyrarch: 'scorch',
      umbrite: 'interceptSpy',
    };
    for (const [race, kind] of Object.entries(expected)) {
      const id = getSpecialShipType(race as RaceId)!;
      expect(SHIPS[id].ability?.kind, race).toBe(kind);
    }
    expect(SHIPS.umbriteInterceptorNet.kind).toBe('spy');
  });
});

describe('Bergungsträger', () => {
  it('je Träger bis zu 5 Schiffe, höchstens SALVAGE_CARRIER_MAX_SHARE der Verluste, ohne Spezialschiffe', () => {
    expect(getRecoveredShips({ terranSalvageCarrier: 2 }, { terranPatrolFighter: 100, terranSalvageCarrier: 1 })).toEqual({
      terranPatrolFighter: 2 * SALVAGE_CARRIER_SHIPS_PER_CARRIER,
    });
    expect(getRecoveredShips({ terranSalvageCarrier: 1 }, { terranPatrolFighter: 10 })).toEqual({ terranPatrolFighter: 3 });
    expect(getRecoveredShips({}, { terranPatrolFighter: 100 })).toEqual({});
    // anteilig auf die Typen verteilt
    const mixed = getRecoveredShips({ terranSalvageCarrier: 4 }, { terranPatrolFighter: 60, terranLineCruiser: 40 });
    expect(mixed).toEqual({ terranPatrolFighter: 12, terranLineCruiser: 8 });
  });

  it('gewonnener Angriff: zurückgeholte Schiffe fliegen mit der Rückflotte heim', () => {
    const s = updateEmpire(duel('terran', 'terran'), B, (e) => ({ ...e, ships: { terranEscortFrigate: 3_000 } }));
    const out = resolveBattle(s, A, B, { terranBattlecruiser: 2_000, terranSalvageCarrier: 2 });
    expect(out.report.attackerWon).toBe(true);
    const lost = out.report.attackerLosses.terranBattlecruiser ?? 0;
    expect(lost).toBeGreaterThan(0);
    const recovered = out.report.attackerRecovered?.terranBattlecruiser ?? 0;
    expect(recovered).toBe(Math.min(10, Math.floor(lost * 0.15)));
    expect(out.survivors.terranBattlecruiser).toBe(2_000 - lost + recovered);
  });

  it('verlorener Angriff: keine Bergung', () => {
    const s = updateEmpire(duel('terran', 'terran'), B, (e) => ({ ...e, ships: { terranEscortFrigate: 50_000 } }));
    const out = resolveBattle(s, A, B, { terranPatrolFighter: 100, terranSalvageCarrier: 2 });
    expect(out.report.attackerWon).toBe(false);
    expect(out.report.attackerRecovered).toBeUndefined();
  });

  it('gewonnene Verteidigung: Träger daheim holen Schiffe sofort zurück', () => {
    const s = updateEmpire(duel('terran', 'terran'), B, (e) => ({ ...e, ships: { terranEscortFrigate: 5_000, terranSalvageCarrier: 2 } }));
    const out = resolveBattle(s, A, B, { terranBattlecruiser: 300 });
    expect(out.report.attackerWon).toBe(false);
    const lost = out.report.defenderLosses.terranEscortFrigate ?? 0;
    const recovered = out.report.defenderRecovered?.terranEscortFrigate ?? 0;
    expect(recovered).toBe(Math.min(10, Math.floor(lost * 0.15)));
    expect(out.state.empires[B]!.ships.terranEscortFrigate).toBe(5_000 - lost + recovered);
  });
});

describe('Hortplünderer', () => {
  it('15 % der ungeschützten Vorräte; Credits und Titanium im Laderaum, Nexium ohne Grenze', () => {
    const exposed = { credits: 100_000, titanium: 10_000, nexium: 2_000 };
    const small = getPlunder({ drakonidHoardRaider: 1 }, exposed, MARKET_BASE_PRICE)!;
    expect(small.nexium).toBe(300);
    expect(small.credits + small.titanium * MARKET_BASE_PRICE).toBeLessThanOrEqual(HOARD_RAIDER_CARGO_PER_SHIP);
    expect(small.credits).toBeGreaterThan(0);
    const big = getPlunder({ drakonidHoardRaider: 10 }, exposed, MARKET_BASE_PRICE);
    expect(big).toEqual({ credits: 15_000, titanium: 1_500, nexium: 300 });
    expect(getPlunder({}, exposed, MARKET_BASE_PRICE)).toBeUndefined();
  });

  it('gewonnener Angriff überträgt die Beute', () => {
    const s0 = updateEmpire(duel('drakonid', 'terran'), B, (e) => ({
      ...e,
      ships: { terranEscortFrigate: 1_000 },
      resources: { credits: 500_000, titanium: 100_000, nexium: 5_000 },
    }));
    const s = updateEmpire(s0, A, (e) => ({ ...e, resources: { ...e.resources, nexium: 0 } }));
    const out = resolveBattle(s, A, B, { drakonidWyrmDreadnought: 1_000, drakonidHoardRaider: 2 });
    expect(out.report.attackerWon).toBe(true);
    const loot = out.report.plundered!;
    expect(loot.nexium).toBeGreaterThan(0);
    expect(out.state.empires[A]!.resources.nexium).toBe(loot.nexium);
    expect(out.state.empires[B]!.resources.nexium).toBe(5_000 - loot.nexium);
  });
});

describe('Assimilator', () => {
  it('2,5 % je Schiff, höchstens ASSIMILATOR_MAX_SHARE, bis zur freien Kapazität', () => {
    const losses: ShipCounts = { terranPatrolFighter: 400, terranSalvageCarrier: 1 };
    expect(getAssimilatedShips({ collectiveAssimilator: 1 }, losses, 1_000)).toEqual({ collectiveBlastDrone: 10 });
    expect(getAssimilatedShips({ collectiveAssimilator: 3 }, losses, 1_000)).toEqual({ collectiveBlastDrone: 30 });
    expect(getAssimilatedShips({ collectiveAssimilator: 20 }, losses, 1_000)).toEqual({ collectiveBlastDrone: 400 * ASSIMILATOR_MAX_SHARE });
    expect(getAssimilatedShips({ collectiveAssimilator: 3 }, losses, 5)).toEqual({ collectiveBlastDrone: 5 });
    expect(getAssimilatedShips({ collectiveAssimilator: 3 }, losses, 0)).toEqual({});
  });

  it('gewonnener Angriff: Drohnen fliegen mit heim', () => {
    const s = updateEmpire(duel('collective', 'terran'), B, (e) => ({ ...e, ships: { terranEscortFrigate: 2_000 } }));
    const out = resolveBattle(s, A, B, { collectiveConstructColossus: 2_000, collectiveAssimilator: 2 });
    expect(out.report.attackerWon).toBe(true);
    const drones = out.report.attackerAssimilated?.collectiveBlastDrone ?? 0;
    expect(drones).toBeGreaterThan(0);
    expect(out.survivors.collectiveBlastDrone).toBe(drones);
  });
});

describe('Glutbomber', () => {
  it('2 Einrichtungen je Bomber, höchstens EMBER_BOMBER_MAX_PER_BATTLE, nicht gegen viel kleinere Ziele', () => {
    expect(getScorchCount({ pyrarchEmberBomber: 2 }, 1_000, 1_000)).toBe(4);
    expect(getScorchCount({ pyrarchEmberBomber: 5 }, 1_000, 1_000)).toBe(10);
    expect(getScorchCount({ pyrarchEmberBomber: 50 }, 1_000, 1_000)).toBe(EMBER_BOMBER_MAX_PER_BATTLE);
    expect(getScorchCount({ pyrarchEmberBomber: 5 }, 1_000, 499)).toBe(0);
    expect(getScorchCount({}, 1_000, 1_000)).toBe(0);
  });

  it('zerstört die Einrichtung mit dem größten Bestand zuerst', () => {
    const buildings = { ...makeEmpire().buildings, spaceport: 3, titaniumMine: 2 };
    const { buildings: after, burned } = burnBuildings(buildings, 3);
    expect(total(burned)).toBe(3);
    expect(after.spaceport + after.titaniumMine).toBe(buildings.spaceport + buildings.titaniumMine - 3);
  });

  it('gewonnener Angriff brennt Einrichtungen nieder', () => {
    const s = updateEmpire(duel('pyrarch', 'terran'), B, (e) => ({
      ...e,
      ships: { terranEscortFrigate: 500 },
      buildings: { ...e.buildings, spaceport: 20, titaniumMine: 10 },
    }));
    const before = s.empires[B]!;
    const out = resolveBattle(s, A, B, { pyrarchFireColossus: 1_000, pyrarchEmberBomber: 2 });
    expect(out.report.attackerWon).toBe(true);
    expect(total(out.report.buildingsBurned)).toBe(4);
    const after = out.state.empires[B]!;
    const sum = (e: typeof before) => Object.values(e.buildings).reduce((a, n) => a + n, 0);
    expect(sum(before) - sum(after)).toBeGreaterThanOrEqual(4);
  });
});

describe('Abfangnetz', () => {
  it('3 % je Netz, höchstens INTERCEPTOR_NET_MAX_CHANCE', () => {
    expect(getInterceptChance({ ships: { umbriteInterceptorNet: 3 } })).toBeCloseTo(0.09);
    expect(getInterceptChance({ ships: { umbriteInterceptorNet: 10 } })).toBe(INTERCEPTOR_NET_MAX_CHANCE);
    expect(getInterceptChance({ ships: {} })).toBe(0);
  });

  it('fängt etwa jede fünfte Mission ab; sie gilt als gescheitert und beide erfahren es', () => {
    let intercepted = 0;
    const n = 300;
    for (let seed = 1; seed <= n; seed++) {
      const s = updateEmpire(duel('terran', 'umbrite', seed), B, (e) => ({ ...e, ships: { umbriteInterceptorNet: 10 } }));
      const out = resolveSpyMission(s, A, B, 'recon', { terranNightjar: 1_000 });
      const report = out.events.find((ev) => ev.payload.type === 'SPY_REPORT')!.payload as { type: 'SPY_REPORT'; report: { success: boolean; intercepted?: boolean } };
      if (report.report.intercepted) {
        intercepted++;
        expect(report.report.success).toBe(false);
        const incident = out.events.find((ev) => ev.payload.type === 'SPY_INCIDENT')?.payload as { intercepted?: boolean } | undefined;
        expect(incident?.intercepted).toBe(true);
      }
    }
    expect(intercepted / n).toBeGreaterThan(0.13);
    expect(intercepted / n).toBeLessThan(0.27);
  });

  it('ohne Netze wird nicht zusätzlich gewürfelt', () => {
    const s = duel('terran', 'umbrite', 7);
    const out = resolveSpyMission(s, A, B, 'recon', { terranNightjar: 1_000 });
    const report = out.events[0]!.payload as { report: { intercepted?: boolean } };
    expect(report.report.intercepted).toBeUndefined();
  });
});

describe('KI', () => {
  it('schickt Spezialschiffe mit Flottenwirkung alle mit, das Abfangnetz bleibt daheim', () => {
    const fleet = chooseAttackFleet(makeEmpire('terran', { ships: { terranBattlecruiser: 100, terranSalvageCarrier: 2 } }));
    expect(fleet.terranSalvageCarrier).toBe(2);
    const raid = chooseAttackFleet(makeEmpire('drakonid', { ships: { drakonidClawFighter: 100, drakonidHoardRaider: 1 } }));
    expect(raid.drakonidHoardRaider).toBe(1);
    const umbrite = chooseAttackFleet(makeEmpire('umbrite', { ships: { umbriteDuskBlade: 100, umbriteInterceptorNet: 3 } }));
    expect(umbrite.umbriteInterceptorNet).toBeUndefined();
    expect(countShips(umbrite)).toBeGreaterThan(0);
  });
});
