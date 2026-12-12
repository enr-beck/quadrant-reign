import { describe, expect, it } from 'vitest';
import { RACE_IDS, RESEARCH, RESEARCH_TIERS, SHIP_TYPE_IDS, SHIPS, SPY_TRAVEL_TICKS, STANDARD_BUILD_TICKS } from '../src/constants';
import { getDefensePower, getFleetAttackPower } from '../src/combat';
import { getSpyAttackPower, getSpyDefensePower } from '../src/espionage';
import { getDurationOverview, getShipStatsBreakdown } from '../src/explain';
import { getAnnexTicks, getFleetTravelTicks, getShipBuildTicks, getShipCost } from '../src/modifiers';
import { makeEmpire } from './helpers';

const researched = (race: (typeof RACE_IDS)[number]) => {
  const e = makeEmpire(race, { quadrants: 200 });
  e.research = { ...e.research, weaponTech: 3, defenseBelt: 2, cloakingFields: 4, defenseGrid: 1, modularShipyards: 2 };
  e.buildings = { ...e.buildings, scoutStation: 20, constructionHall: 10 };
  return e;
};

describe('Aufschlüsselung der Schiffswerte (Phase 57)', () => {
  it('stimmt für jede Rasse und jedes eigene Schiff mit den Regelfunktionen überein', () => {
    for (const race of RACE_IDS) {
      const e = researched(race);
      // Spezialschiffe ohne Leitstern-Bonus des einzelnen Schiffs (eigener Test in specialShips.test.ts)
      for (const id of SHIP_TYPE_IDS.filter((s) => SHIPS[s].race === race && !SHIPS[s].ability)) {
        const b = getShipStatsBreakdown(e, id);
        expect(b.attack.value).toBeCloseTo(getFleetAttackPower(e, { [id]: 1 }), 9);
        // Verteidigung eines Schiffs = Verteidigungskraft mit diesem Schiff minus ohne (Grundverteidigung fällt weg)
        const withShip = getDefensePower({ ...e, ships: { [id]: 1 } });
        const without = getDefensePower({ ...e, ships: {} });
        expect(b.defense.value).toBeCloseTo(withShip - without, 9);
        expect(b.spyAttack.value).toBeCloseTo(getSpyAttackPower(e, { [id]: 1 }, 'recon'), 9);
        expect(b.spyDefense.value).toBeCloseTo(getSpyDefensePower({ ...e, ships: { [id]: 1 } }) - getSpyDefensePower({ ...e, ships: {} }), 9);
        expect(b.cost.value).toEqual(getShipCost(e, id, 1));
        expect(b.buildTicks.value).toBe(getShipBuildTicks(e, id));
      }
    }
  });

  it('nennt Grundwert und Boni einzeln', () => {
    const e = researched('drakonid');
    const id = SHIP_TYPE_IDS.find((s) => SHIPS[s].race === 'drakonid' && SHIPS[s].kind === 'combat' && SHIPS[s].attack > 0)!;
    const b = getShipStatsBreakdown(e, id);
    expect(b.attack.base).toBe(SHIPS[id].attack);
    expect(b.attack.research).toBeCloseTo(RESEARCH.weaponTech.effectPerLevel * 3, 9);
    expect(b.attack.buildings).toBeGreaterThan(0);
    expect(b.cost.base).toEqual({ credits: SHIPS[id].costCredits, titanium: SHIPS[id].costTitanium, nexium: 0 });
    expect(b.cost.buildings).toBeGreaterThan(0);
    expect(b.buildTicks.research).toBe(-RESEARCH.modularShipyards.effectPerLevel * 2);
    // Spionagewerte haben keinen Gebäudebonus
    expect(b.spyAttack.buildings).toBe(0);
  });

  it('ohne Boni ist der effektive Wert der Grundwert', () => {
    const e = makeEmpire('terran');
    for (const id of SHIP_TYPE_IDS.filter((s) => SHIPS[s].race === 'terran')) {
      const b = getShipStatsBreakdown(e, id);
      expect(b.spyAttack.value).toBeCloseTo(SHIPS[id].spyAttack, 9);
      expect(b.attack.value).toBeCloseTo(SHIPS[id].attack, 9);
      expect(b.defense.value).toBeCloseTo(SHIPS[id].defense, 9);
    }
  });
});

describe('Kosten der Spezialschiffe in der Aufschlüsselung (0.87.1)', () => {
  it('Grundwert enthält die Nexium-Kosten', () => {
    const b = getShipStatsBreakdown(makeEmpire('korund'), 'korundDeepDriller');
    expect(b.cost.base.nexium).toBe(SHIPS.korundDeepDriller.costNexium);
    expect(b.cost.base.nexium).toBeGreaterThan(0);
  });
});

describe('Übersicht der Dauern (Phase 57)', () => {
  it('nutzt die Regelfunktionen des Imperiums', () => {
    for (const race of RACE_IDS) {
      const e = researched(race);
      const d = getDurationOverview(e);
      expect(d.annex).toBe(getAnnexTicks(e));
      expect(d.fleetTravel).toBe(getFleetTravelTicks(e));
      expect(d.spyTravel).toBe(SPY_TRAVEL_TICKS);
      const own = SHIP_TYPE_IDS.filter((s) => SHIPS[s].race === race).map((s) => getShipBuildTicks(e, s));
      expect(d.shipsMin).toBe(Math.min(...own));
      expect(d.shipsMax).toBe(Math.max(...own));
      expect(d.building).toBeLessThanOrEqual(STANDARD_BUILD_TICKS + 10);
    }
  });

  it('Forschungsdauer je Ebene ohne Rassenbonus entspricht der Ebene', () => {
    const e = makeEmpire('terran');
    const d = getDurationOverview(e);
    for (const tier of [1, 2, 3] as const) expect(d.research[tier]).toBe(RESEARCH_TIERS[tier].durationTicks);
  });
});
