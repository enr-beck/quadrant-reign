import { describe, expect, it } from 'vitest';
import { getDefensePower, getFleetAttackPower } from '../src/combat';
import { applyAction } from '../src/actions';
import { BUILDINGS, MINE_TITANIUM_PER_TICK, RACE_IDS, SHIPS, SHIP_TYPE_IDS } from '../src/constants';
import { getSpyAttackPower, getSpyDefensePower } from '../src/espionage';
import { getBuildingCost, getShipBuildTicks, getShipCapacity, getShipCost, getTitaniumPerTick } from '../src/modifiers';
import { createInitialState } from '../src/state';
import { getRaceShipStats, getRaceShipTypes } from '../src/races';
import { makeEmpire } from './helpers';

describe('Schiffe je Rasse', () => {
  it('jede Rasse hat vier Kampfschiffe und zuletzt ein Spionageschiff', () => {
    for (const race of RACE_IDS) {
      const ids = getRaceShipTypes(race);
      expect(ids.map((id) => SHIPS[id].kind)).toEqual(['combat', 'combat', 'combat', 'combat', 'spy']);
      expect(ids.every((id) => SHIPS[id].race === race)).toBe(true);
    }
    expect(RACE_IDS.flatMap(getRaceShipTypes).sort()).toEqual([...SHIP_TYPE_IDS].sort());
  });

  it('Werte mit Rassenbonus: Drakoniden-Angriff, Tech-Kollektiv-Kosten', () => {
    expect(getRaceShipStats('drakonidClawFighter')).toMatchObject({ attack: 6 * 1.4, defense: 3 * 1.2, costCredits: 1_600 });
    expect(getRaceShipStats('collectiveDrone')).toMatchObject({ attack: 3, costCredits: 975, costTitanium: 65 });
    expect(getRaceShipStats('collectiveProbeNode')).toMatchObject({ costCredits: 1_500, costTitanium: 120 });
  });

  it('stimmt mit Kampf, Spionage und Werft überein (ohne Forschung und Einrichtungen)', () => {
    for (const id of SHIP_TYPE_IDS) {
      const def = SHIPS[id];
      const e = makeEmpire(def.race, { quadrants: 0, buildings: { spaceport: 0, titaniumMine: 0, dock: 0, scoutStation: 0, constructionHall: 0 } });
      const stats = getRaceShipStats(id);
      expect(getShipCost(e, id, 1)).toEqual({ credits: stats.costCredits, titanium: stats.costTitanium });
      expect(getShipBuildTicks(e, id)).toBe(stats.buildTicks);
      expect(getFleetAttackPower(e, { [id]: 1 })).toBeCloseTo(stats.attack);
      expect(getDefensePower({ ...e, ships: { [id]: 1 } })).toBeCloseTo(stats.defense);
      expect(getSpyDefensePower({ ...e, ships: { [id]: 1 } })).toBeCloseTo(stats.spyDefense);
      if (def.kind === 'spy') expect(getSpyAttackPower(e, 1, 'recon')).toBeCloseTo(stats.spyAttack);
    }
  });
});

describe('Korund-Clans und Lumen-Orden (Phase 27)', () => {
  it('Korund: +30 % Titanium, −20 % Einrichtungskosten, auch in der Bauaktion', () => {
    const korund = makeEmpire('korund');
    const terran = makeEmpire('terran');
    expect(getTitaniumPerTick(korund)).toBe(Math.floor(getTitaniumPerTick(terran) * 1.3));
    // Tiefenbohrer addieren sich zum Rassenbonus
    const drilled = { ...korund, research: { ...korund.research, deepDrilling: 2 } };
    expect(getTitaniumPerTick(drilled)).toBe(Math.floor(korund.buildings.titaniumMine * MINE_TITANIUM_PER_TICK * 1.4));
    expect(getBuildingCost(korund, 'dock', 3)).toEqual({
      credits: Math.ceil(BUILDINGS.dock.costCredits * 0.8) * 3,
      titanium: Math.ceil(BUILDINGS.dock.costTitanium * 0.8) * 3,
    });
    expect(getBuildingCost(terran, 'dock', 3)).toEqual({ credits: BUILDINGS.dock.costCredits * 3, titanium: BUILDINGS.dock.costTitanium * 3 });

    let s = createInitialState({ seed: 1, players: [{ name: 'Clan', race: 'korund', isAI: false }] });
    const before = s.empires['empire-01']!.resources;
    s = applyAction(s, { type: 'BUILD', empireId: 'empire-01', building: 'spaceport', count: 2 });
    expect(s.empires['empire-01']!.resources).toEqual({
      credits: before.credits - BUILDINGS.spaceport.costCredits * 0.8 * 2,
      titanium: before.titanium - BUILDINGS.spaceport.costTitanium * 0.8 * 2,
    });
  });

  it('Korund: Nachteil im Angriff, Vorteil in der Verteidigung', () => {
    const stats = getRaceShipStats('korundBastionFrigate');
    expect(stats.attack).toBeCloseTo(7 * 0.85);
    expect(stats.defense).toBeCloseTo(12 * 1.15);
    const e = makeEmpire('korund', { ships: { korundBastionFrigate: 10 } });
    expect(getFleetAttackPower(e, { korundBastionFrigate: 10 })).toBeCloseTo(10 * 7 * 0.85);
  });

  it('Lumen: −10 % Schiffskapazität, +10 % Spionageabwehr', () => {
    const lumen = makeEmpire('lumen');
    const terran = makeEmpire('terran');
    // Terraner haben selbst +10 % Kapazität: Grundwert über eine Rasse ohne Kapazitätsbonus
    const base = getShipCapacity(makeEmpire('drakonid'));
    expect(getShipCapacity(lumen)).toBe(Math.floor(base * 0.9));
    expect(getShipCapacity(terran)).toBe(Math.floor(base * 1.1));
    expect(getRaceShipStats('lumenGlimmerProbe').spyDefense).toBeCloseTo(6 * 1.1);
  });
});
