import { describe, expect, it } from 'vitest';
import { getDefensePower, getFleetAttackPower } from '../src/combat';
import { RACE_IDS, SHIPS, SHIP_TYPE_IDS } from '../src/constants';
import { getSpyAttackPower, getSpyDefensePower } from '../src/espionage';
import { getShipBuildTicks, getShipCost } from '../src/modifiers';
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
