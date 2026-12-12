import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/actions';
import { applyCombatLosses, combatReportFor, getShipsValue, resolveBattle, shelterLosses } from '../src/combat';
import { BUILDINGS, STANDARD_BUILD_TICKS, STATE_VERSION } from '../src/constants';
import { getTheftAmount, resolveSpyMission } from '../src/espionage';
import {
  getBuildingCost,
  getBuildingEffectCap,
  getBuildingTicks,
  getBunkerProtection,
  getExposedResources,
  getHangarShelter,
  getNaniteFactoryDiscount,
  getNaniteFactoryTicks,
} from '../src/modifiers';
import { migrateState, updateEmpire } from '../src/state';
import type { BuildingId, GameState, RaceId } from '../src/types';
import { toViewEvent } from '../src/view';
import { makeEmpire, testGame } from './helpers';

const buildings = (b: Partial<Record<BuildingId, number>> = {}) => ({
  spaceport: 0, titaniumMine: 0, dock: 0, scoutStation: 0, constructionHall: 0,
  naniteFactory: 0, resourceBunker: 0, undergroundHangar: 0, intelligenceCenter: 0, refinery: 0, ...b,
});

const A = 'empire-01';
const B = 'empire-02';

function game(attacker: RaceId = 'drakonid', defender: RaceId = 'drakonid'): GameState {
  return testGame({ players: [attacker, `${defender}:ai`] });
}

describe('Nanitenfabrik', () => {
  it('senkt die Kosten für Einrichtungen um 1 % je Prozent bebauter Quadranten, höchstens 20 %', () => {
    const at = (n: number) => getNaniteFactoryDiscount(makeEmpire('drakonid', { quadrants: 100, buildings: buildings({ naniteFactory: n }) }));
    expect(at(0)).toBe(0);
    expect(at(10)).toBeCloseTo(0.1);
    expect(at(20)).toBeCloseTo(0.2);
    expect(at(40)).toBeCloseTo(0.2);
  });

  it('verkürzt die Bauzeit um 1 Tick je volle 5 %, höchstens 4 Ticks', () => {
    const at = (n: number) => getNaniteFactoryTicks(makeEmpire('drakonid', { quadrants: 100, buildings: buildings({ naniteFactory: n }) }));
    expect(at(4)).toBe(0);
    expect(at(5)).toBe(1);
    expect(at(14)).toBe(2);
    expect(at(20)).toBe(4);
    expect(at(50)).toBe(4);
  });

  it('wirkt auf Kosten und Bauzeit, zusätzlich zum Rassenbonus', () => {
    const plain = makeEmpire('drakonid', { quadrants: 100 });
    const nanite = makeEmpire('drakonid', { quadrants: 100, buildings: buildings({ naniteFactory: 10 }) });
    const hall = BUILDINGS.constructionHall;
    expect(getBuildingCost(plain, 'constructionHall', 2)).toEqual({ credits: hall.costCredits * 2, titanium: hall.costTitanium * 2, nexium: 0 });
    expect(getBuildingCost(nanite, 'constructionHall', 2)).toEqual({ credits: 4_500 * 2, titanium: 0, nexium: 0 });
    expect(getBuildingTicks(nanite, 'spaceport')).toBe(STANDARD_BUILD_TICKS - 2);
    // Lumen −50 % Kosten × Naniten −10 % = 45 % des Preises
    const lumen = makeEmpire('lumen', { quadrants: 100, buildings: buildings({ naniteFactory: 10 }) });
    expect(getBuildingCost(lumen, 'constructionHall', 1).credits).toBe(2_250);
    // Sylph −10 Ticks, Naniten −4 Ticks
    const sylph = makeEmpire('sylph', { quadrants: 100, buildings: buildings({ naniteFactory: 20 }) });
    expect(getBuildingTicks(sylph, 'dock')).toBe(STANDARD_BUILD_TICKS - 14);
  });

  it('der Bauauftrag nutzt Rabatt und kürzere Bauzeit', () => {
    let s = updateEmpire(game(), A, (e) => ({ ...e, buildings: { ...e.buildings, naniteFactory: 10 } }));
    const before = s.empires[A]!.resources.credits;
    s = applyAction(s, { type: 'BUILD', empireId: A, building: 'spaceport', count: 1 });
    const e = s.empires[A]!;
    // 50 Quadranten, 10 Fabriken = 20 % → −20 % Kosten, −4 Ticks
    expect(before - e.resources.credits).toBe(BUILDINGS.spaceport.costCredits * 0.8);
    expect(e.buildQueue.at(-1)!.ticksLeft).toBe(STANDARD_BUILD_TICKS - 4);
  });

  it('hat eine Wirkungsgrenze von 20 % der Quadranten', () => {
    expect(getBuildingEffectCap(makeEmpire('drakonid', { quadrants: 50 }), 'naniteFactory')).toBe(10);
    expect(getBuildingEffectCap(makeEmpire('drakonid', { quadrants: 50 }), 'resourceBunker')).toBeNull();
    expect(getBuildingEffectCap(makeEmpire('drakonid', { quadrants: 50 }), 'undergroundHangar')).toBeNull();
  });
});

describe('Ressourcenbunker', () => {
  it('schützt je Bunker 5.000 Credits und 1.500 Titanium, höchstens den Vorrat', () => {
    const e = makeEmpire('terran', { resources: { credits: 100_000, titanium: 2_000, nexium: 0 }, buildings: buildings({ resourceBunker: 2 }) });
    expect(getBunkerProtection(e)).toEqual({ credits: 10_000, titanium: 2_000, nexium: 0 });
    expect(getExposedResources(e)).toEqual({ credits: 90_000, titanium: 0, nexium: 0 });
  });

  it('Raub nimmt nur aus dem ungeschützten Vorrat', () => {
    const thief = makeEmpire('terran');
    const open = makeEmpire('terran', { resources: { credits: 100_000, titanium: 10_000, nexium: 0 } });
    const bunkered = makeEmpire('terran', { resources: { credits: 100_000, titanium: 10_000, nexium: 0 }, buildings: buildings({ resourceBunker: 10 }) });
    expect(getTheftAmount(thief, open, 100)).toEqual({ credits: 5_000, titanium: 500, nexium: 0 });
    // 50.000 Cr und 0 kt ungeschützt
    expect(getTheftAmount(thief, bunkered, 100)).toEqual({ credits: 2_500, titanium: 0, nexium: 0 });
    const all = makeEmpire('terran', { resources: { credits: 20_000, titanium: 5_000, nexium: 0 }, buildings: buildings({ resourceBunker: 4 }) });
    expect(getTheftAmount(makeEmpire('nyxari'), all, 1_000)).toEqual({ credits: 0, titanium: 0, nexium: 0 });
  });

  it('die Sonde sieht den Vorrat in Bunkern nicht', () => {
    let s = updateEmpire(game('nyxari', 'terran'), A, (e) => ({ ...e, ships: { nyxariWhisperScout: 1_000 } }));
    s = updateEmpire(s, B, (e) => ({
      ...e,
      resources: { credits: 30_000, titanium: 4_000, nexium: 0 },
      buildings: { ...e.buildings, resourceBunker: 2 },
    }));
    // Erfolg finden: verschiedene Seeds probieren
    for (let rng = 1; rng < 50; rng++) {
      const next = resolveSpyMission({ ...s, rng }, A, B, 'recon', { nyxariWhisperScout: 1_000 });
      const report = next.events.map((ev) => ev.payload).find((p) => p.type === 'SPY_REPORT' && p.report.success);
      if (report?.type !== 'SPY_REPORT') continue;
      expect(report.report.intel!.resources).toEqual({ credits: 20_000, titanium: 1_000, nexium: 0 });
      expect(report.report.intel!.buildings.resourceBunker).toBe(2);
      return;
    }
    throw new Error('keine erfolgreiche Aufklärung');
  });
});

describe('Untergrundhangar', () => {
  it('rettet je Hangar 4 Kampfschiffe, die wertvollsten zuerst', () => {
    expect(getHangarShelter(makeEmpire('terran', { buildings: buildings({ undergroundHangar: 3 }) }))).toBe(12);
    const raw = applyCombatLosses({ terranPatrolFighter: 10, terranBattlecruiser: 10 }, 0.5);
    expect(raw.losses).toEqual({ terranPatrolFighter: 5, terranBattlecruiser: 5 });
    const out = shelterLosses(raw, 7);
    expect(out.sheltered).toBe(7);
    expect(out.losses).toEqual({ terranPatrolFighter: 3 });
    expect(out.survivors).toEqual({ terranPatrolFighter: 7, terranBattlecruiser: 10 });
    expect(getShipsValue({ terranBattlecruiser: 1 })).toBeGreaterThan(getShipsValue({ terranPatrolFighter: 1 }));
  });

  it('rettet nie mehr, als verloren ging', () => {
    const raw = applyCombatLosses({ terranPatrolFighter: 10 }, 0.3);
    const out = shelterLosses(raw, 100);
    expect(out.sheltered).toBe(3);
    expect(out.losses).toEqual({});
    expect(out.survivors).toEqual({ terranPatrolFighter: 10 });
  });

  it('senkt im Kampf nur die Verluste des Verteidigers und steht im Bericht', () => {
    const base = updateEmpire(game(), B, (e) => ({ ...e, ships: { drakonidFlameCruiser: 100 } }));
    const fleet = { drakonidWyrmDreadnought: 300 };
    const without = resolveBattle(base, A, B, fleet);
    const lost = without.report.defenderLosses.drakonidFlameCruiser ?? 0;
    expect(lost).toBeGreaterThan(8);
    expect(without.report).not.toHaveProperty('defenderSheltered');

    const withHangars = updateEmpire(base, B, (e) => ({ ...e, buildings: { ...e.buildings, undergroundHangar: 2 } }));
    const out = resolveBattle(withHangars, A, B, fleet);
    expect(out.report.defenderLosses.drakonidFlameCruiser).toBe(lost - 8);
    expect(out.report.defenderSheltered).toBe(8);
    expect(out.state.empires[B]!.ships.drakonidFlameCruiser).toBe(100 - lost + 8);
    expect(out.report.attackerLosses).toEqual(without.report.attackerLosses);
    // Phase 110: nur der Verteidiger erfährt von den Hangars
    expect(combatReportFor('defender', out.report).defenderSheltered).toBe(8);
    expect(combatReportFor('attacker', out.report)).not.toHaveProperty('defenderSheltered');
    const { defensePower: _power, ...withoutPower } = out.report;
    const stored = toViewEvent({ id: 1, empireId: A, type: 'COMBAT', tick: 1, role: 'attacker', report: withoutPower });
    expect(stored.type === 'COMBAT' && stored.report).not.toHaveProperty('defenderSheltered');

    // Hangars des Angreifers schützen die angreifende Flotte nicht
    const attackerHangars = updateEmpire(base, A, (e) => ({ ...e, buildings: { ...e.buildings, undergroundHangar: 50 } }));
    expect(resolveBattle(attackerHangars, A, B, fleet).report.attackerLosses).toEqual(without.report.attackerLosses);
  });
});

describe('Spielstand-Migration 13 → 14', () => {
  it('ergänzt die neuen Einrichtungen mit Bestand 0', () => {
    const s = game();
    const old = JSON.parse(JSON.stringify(s)) as { version: number; empires: Record<string, { buildings: Record<string, number> }> };
    old.version = 13;
    for (const e of Object.values(old.empires)) {
      delete e.buildings.naniteFactory;
      delete e.buildings.resourceBunker;
      delete e.buildings.undergroundHangar;
    }
    const migrated = migrateState(old)!;
    expect(migrated.version).toBe(STATE_VERSION);
    expect(migrated.empires[A]!.buildings).toEqual(s.empires[A]!.buildings);
    expect(migrated.empires[A]!.buildings.undergroundHangar).toBe(0);
  });
});
