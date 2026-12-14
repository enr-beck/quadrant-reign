import { describe, expect, it } from 'vitest';
import { getDefensePower, getFleetAttackPower } from '../src/combat';
import { applyAction } from '../src/actions';
import { getCommandBonus } from '../src/specialShips';
import { BUILDINGS, FLEET_TRAVEL_TICKS, RACE_IDS, RACES, SHIPS, SHIP_TYPE_IDS, STANDARD_BUILD_TICKS } from '../src/constants';
import { getSpyAttackPower, getSpyDefensePower, getSpyShipType } from '../src/espionage';
import {
  getAnnexTicks,
  getBuildingCost,
  getBuildingTicks,
  getFleetTravelTicks,
  getShipBuildTicks,
  getShipCapacity,
  getShipCost,
} from '../src/modifiers';
import { getRaceShipStats, getRaceShipTypes } from '../src/races';
import { makeEmpire, testGame } from './helpers';

describe('Schiffe je Rasse', () => {
  it('jede Rasse hat vier Kampfschiffe und zuletzt ihre Spionageschiffe', () => {
    for (const race of RACE_IDS) {
      const ids = getRaceShipTypes(race);
      const kinds = ids.map((id) => SHIPS[id].kind);
      const plain = ids.filter((id) => !SHIPS[id].ability);
      expect(plain.slice(0, 4).map((id) => SHIPS[id].kind)).toEqual(['combat', 'combat', 'combat', 'combat']);
      expect(plain.slice(4).every((id) => SHIPS[id].kind === 'spy')).toBe(true);
      // Spezialschiff (Phase 92) zuletzt
      expect(ids.slice(plain.length).every((id) => SHIPS[id].ability)).toBe(true);
      void kinds;
      expect(ids.every((id) => SHIPS[id].race === race)).toBe(true);
    }
    expect(RACE_IDS.flatMap(getRaceShipTypes).sort()).toEqual([...SHIP_TYPE_IDS].sort());
  });

  it('Werte mit Rassenbonus: Drakoniden-Angriff (seit Phase 75 im Schiffswert), Tech-Kollektiv-Kosten', () => {
    expect(getRaceShipStats('drakonidFlameCruiser')).toMatchObject({ attack: 81, defense: 44, costCredits: 2_000 });
    // Kollektiv: −15 % Kampfschiffe (aufgerundet), Spionageschiffe ohne Rabatt
    expect(getRaceShipStats('collectiveBlastDrone')).toMatchObject({ attack: 30, costCredits: 850, costTitanium: 26 });
    expect(getRaceShipStats('collectiveProbeNode')).toMatchObject({ costCredits: 0, costTitanium: 200 });
    // Sylphen: Schiffe 9 Ticks schneller
    expect(getRaceShipStats('sylphGustFighter').buildTicks).toBe(STANDARD_BUILD_TICKS - 9);
  });

  it('stimmt mit Kampf, Spionage und Werft überein (ohne Forschung und Einrichtungen)', () => {
    for (const id of SHIP_TYPE_IDS) {
      const def = SHIPS[id];
      const e = makeEmpire(def.race, { quadrants: 0, buildings: { spaceport: 0, titaniumMine: 0, dock: 0, scoutStation: 0, constructionHall: 0, naniteFactory: 0, resourceBunker: 0, undergroundHangar: 0, intelligenceCenter: 0, refinery: 0 } });
      const stats = getRaceShipStats(id);
      expect(getShipCost(e, id, 1)).toEqual({ credits: stats.costCredits, titanium: stats.costTitanium, nexium: stats.costNexium });
      expect(getShipBuildTicks(e, id)).toBe(stats.buildTicks);
      // Leitstern: sein eigener Bonus (+2 %) kommt dazu (Phase 92)
      const command = 1 + getCommandBonus({ [id]: 1 });
      expect(getFleetAttackPower(e, { [id]: 1 })).toBeCloseTo(stats.attack * command);
      expect(getDefensePower({ ...e, ships: { [id]: 1 } })).toBeCloseTo(stats.defense * command);
      expect(getSpyDefensePower({ ...e, ships: { [id]: 1 } })).toBeCloseTo(stats.spyDefense);
      if (def.kind === 'spy') expect(getSpyAttackPower(e, { [id]: 1 }, 'recon')).toBeCloseTo(stats.spyAttack);
    }
  });

  it('keine Rassenmodifikatoren für Angriff, Verteidigung und Spionage (seit Phase 75 im Schiffswert)', () => {
    for (const race of RACE_IDS) {
      for (const key of ['attack', 'defense', 'spyAttack', 'spyDefense'] as const) {
        expect(RACES[race].modifiers, `${race}.${key}`).not.toHaveProperty(key);
      }
    }
  });
});

describe('Rassenboni seit Phase 32', () => {
  it('Bauzeit: Terraner −5 Ticks, Sylphen −10 Ticks für Einrichtungen und Quadrantenkäufe', () => {
    expect(getBuildingTicks(makeEmpire('drakonid'), 'dock')).toBe(STANDARD_BUILD_TICKS);
    expect(getBuildingTicks(makeEmpire('terran'), 'dock')).toBe(STANDARD_BUILD_TICKS - 5);
    expect(getAnnexTicks(makeEmpire('terran'))).toBe(STANDARD_BUILD_TICKS - 5);
    expect(getBuildingTicks(makeEmpire('sylph'), 'spaceport')).toBe(STANDARD_BUILD_TICKS - 10);
    expect(getAnnexTicks(makeEmpire('sylph'))).toBe(STANDARD_BUILD_TICKS - 10);

    let s = testGame({ players: ['sylph'] });
    s = applyAction(s, { type: 'BUILD', empireId: 'empire-01', building: 'dock', count: 1 });
    s = applyAction(s, { type: 'ANNEX_QUADRANTS', empireId: 'empire-01', count: 1 });
    expect(s.empires['empire-01']!.buildQueue[0]!.ticksLeft).toBe(10);
    expect(s.empires['empire-01']!.annexQueue[0]!.ticksLeft).toBe(10);
  });

  it('Schiffsbauzeit: Korund −5, Sylphen −9 Ticks, Modulare Werften zusätzlich', () => {
    expect(getShipBuildTicks(makeEmpire('korund'), 'korundDrillCutter')).toBe(STANDARD_BUILD_TICKS - 5);
    const sylph = makeEmpire('sylph');
    expect(getShipBuildTicks(sylph, 'sylphGustFighter')).toBe(STANDARD_BUILD_TICKS - 9);
    const yards = { ...sylph, research: { ...sylph.research, modularShipyards: 5 } };
    expect(getShipBuildTicks(yards, 'sylphGustFighter')).toBe(STANDARD_BUILD_TICKS - 14);
  });

  it('Flugzeit: Drakoniden −10, Umbriten −8, Pyrarchen −5 Ticks; Hyperraumantrieb zusätzlich', () => {
    expect(getFleetTravelTicks(makeEmpire('terran'))).toBe(FLEET_TRAVEL_TICKS);
    expect(getFleetTravelTicks(makeEmpire('drakonid'))).toBe(FLEET_TRAVEL_TICKS - 10);
    expect(getFleetTravelTicks(makeEmpire('umbrite'))).toBe(FLEET_TRAVEL_TICKS - 8);
    expect(getFleetTravelTicks(makeEmpire('pyrarch'))).toBe(FLEET_TRAVEL_TICKS - 5);
    const d = makeEmpire('drakonid');
    expect(getFleetTravelTicks({ ...d, research: { ...d.research, hyperdrive: 2 } })).toBe(FLEET_TRAVEL_TICKS - 12);
  });

  it('Kapazität: Kollektiv +70 %, Terraner +15 %, Chitari und Pyrarchen +10 %', () => {
    const base = getShipCapacity(makeEmpire('drakonid'));
    expect(getShipCapacity(makeEmpire('collective'))).toBe(Math.floor(base * 1.7));
    expect(getShipCapacity(makeEmpire('terran'))).toBe(Math.floor(base * 1.15));
    expect(getShipCapacity(makeEmpire('chitari'))).toBe(Math.floor(base * 1.1));
    expect(getShipCapacity(makeEmpire('pyrarch'))).toBe(Math.floor(base * 1.1));
  });

  it('Einrichtungskosten: Lumen −50 %, Kollektiv −15 %', () => {
    expect(getBuildingCost(makeEmpire('lumen'), 'dock', 1)).toEqual({
      credits: Math.ceil(BUILDINGS.dock.costCredits * 0.5),
      titanium: Math.ceil(BUILDINGS.dock.costTitanium * 0.5),
      nexium: 0,
    });
    expect(getBuildingCost(makeEmpire('collective'), 'dock', 1)).toEqual({
      credits: Math.ceil(BUILDINGS.dock.costCredits * 0.85),
      titanium: Math.ceil(BUILDINGS.dock.costTitanium * 0.85),
      nexium: 0,
    });
  });
});
