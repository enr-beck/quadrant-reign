import { describe, expect, it } from 'vitest';
import { ANNEX_BASE_COST, ANNEX_COST_PER_QUADRANT, MIN_EMPIRE_QUADRANTS, RESEARCH_COST_GROWTH_PER_LEVEL, RESEARCH_IDS, RESEARCH_NEXIUM_FROM_LEVEL, RESEARCH_NEXIUM_TIER, RACE_IDS, RACES, SIEGE_LOSS_FACTOR, SIZE_PROTECTION_EXPONENT, REFINERY_CREDITS_PER_TICK, RESEARCH, RESEARCH_TIERS, SHIP_TYPE_IDS, SHIPS, SPACEPORT_CREDITS_PER_TICK, SPY_TRAVEL_TICKS, STANDARD_BUILD_TICKS } from '../src/constants';
import { getConquestCount, getConquestRate, getDefensePower, getFleetAttackPower } from '../src/combat';
import { getSpyAttackPower, getSpyDefensePower } from '../src/espionage';
import { getAnnexBreakdown, getConquestPreview, getResearchCostBreakdown, getDurationOverview, getProductionBreakdown, getShipStatsBreakdown } from '../src/explain';
import { getResearchCost, getResearchDuration, getResearchNexiumCost } from '../src/research';
import { getSizeProtectionFactor } from '../src/protection';
import { getShipProduction } from '../src/specialShips';
import { getAnnexCost, getAnnexTicks, getCreditsPerTick, getFleetTravelTicks, getResourceDeltaPerTick, getShipBuildTicks, getShipCost } from '../src/modifiers';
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

describe('Aufschlüsselung der Produktion (0.90.0)', () => {
  it('ergibt für jede Rasse dieselbe Änderung je Tick wie die Statusleiste', () => {
    for (const race of RACE_IDS) {
      const e = makeEmpire(race, { quadrants: 200 });
      e.buildings = { ...e.buildings, spaceport: 12, titaniumMine: 9, refinery: 3 };
      e.research = { ...e.research, economicDevelopment: 2, deepDrilling: 3, nexiumSynthesis: 1 };
      e.resources = { credits: 100_000, titanium: 100_000, nexium: 0 };
      const b = getProductionBreakdown(e);
      const delta = getResourceDeltaPerTick(e);
      for (const r of ['credits', 'titanium', 'nexium'] as const) {
        expect(b[r].total).toBe(delta[r]);
        // Produktion + Schiffe + Verbrauch der Raffinerien = Änderung
        expect(b[r].produced + b[r].ships + b[r].refinery).toBe(b[r].total);
      }
      expect(b.credits.produced).toBe(getCreditsPerTick(e));
      expect(b.credits.base).toBe(12 * SPACEPORT_CREDITS_PER_TICK);
      expect(b.credits.race).toBe(RACES[race].modifiers.creditsProduction);
      expect(b.titanium.research).toEqual({ id: 'deepDrilling', level: 3, bonus: RESEARCH.deepDrilling.effectPerLevel * 3 });
      expect(b.credits.refinery).toBe(-3 * REFINERY_CREDITS_PER_TICK);
      expect(b.nexium.count).toBe(3);
    }
  });

  it('zeigt Förderschiffe getrennt und pausierte Raffinerien ohne Verbrauch', () => {
    const e = makeEmpire('korund', { quadrants: 200 });
    e.buildings = { ...e.buildings, titaniumMine: 5, refinery: 2 };
    e.ships = { korundDeepDriller: 2 };
    e.refineriesPaused = true;
    const b = getProductionBreakdown(e);
    expect(b.titanium.ships).toBe(getShipProduction(e).titanium);
    expect(b.titanium.ships).toBeGreaterThan(0);
    expect(b.titanium.refinery).toBe(0);
    expect(b.nexium.produced).toBe(0);
    expect(b.nexium.total).toBe(getShipProduction(e).nexium);
  });
});

describe('Vorschau der Eroberung (0.90.0)', () => {
  const SIEGES = ['white', 'yellow', 'red'] as const;
  it('ergibt dieselbe Zahl wie die Eroberung im Kampf, für jede Rasse, Größe und jeden Angriffs-Status', () => {
    for (const race of RACE_IDS) {
      for (const [own, target] of [[340, 260], [100, 300], [50, 50], [500, 30], [40, 400]] as const) {
        for (const siege of SIEGES) {
          const attacker = makeEmpire(race, { quadrants: own });
          attacker.research = { ...attacker.research, invasionDoctrine: 2 };
          const p = getConquestPreview(attacker, { quadrants: target, siege });
          const factor = SIEGE_LOSS_FACTOR[siege] * getSizeProtectionFactor(own, target);
          expect(p.count).toBe(getConquestCount(attacker, { quadrants: target }, factor));
          expect(p.defenderLossFactor).toBeCloseTo(factor, 12);
          expect(p.rate).toBe(getConquestRate(attacker));
        }
      }
    }
  });

  it('nennt Größenschutz, Obergrenze und Mindestgröße', () => {
    const big = makeEmpire('terran', { quadrants: 340 });
    const p = getConquestPreview(big, { quadrants: 260, siege: 'white' });
    expect(p.sizeFactor).toBeCloseTo((260 / 340) ** SIZE_PROTECTION_EXPONENT, 12);
    expect(p.limitedBy).toBeNull();
    // Kleiner Angreifer: kein Größenschutz, Obergrenze nach eigenen Quadranten
    const small = makeEmpire('terran', { quadrants: 20 });
    const capped = getConquestPreview(small, { quadrants: 2000, siege: 'white' });
    expect(capped.sizeFactor).toBe(1);
    expect(capped.limitedBy).toBe('cap');
    expect(capped.count).toBe(capped.cap);
    // Ziel an der Mindestgröße: nichts zu erobern
    const tiny = getConquestPreview(big, { quadrants: MIN_EMPIRE_QUADRANTS, siege: 'white' });
    expect(tiny.count).toBe(0);
    expect(tiny.limitedBy).toBe('minimum');
  });
});

describe('Aufschlüsselung der Annexion (0.90.0)', () => {
  it('stimmt für jede Rasse mit getAnnexCost und getAnnexTicks überein', () => {
    for (const race of RACE_IDS) {
      for (const levels of [{ colonialAdministration: 0, settlementLogistics: 0 }, { colonialAdministration: 4, settlementLogistics: 10 }]) {
        const e = makeEmpire(race, { quadrants: 120 });
        e.research = { ...e.research, ...levels };
        e.annexQueue = [{ count: 5, ticksLeft: 3 }];
        for (const count of [1, 7]) {
          const b = getAnnexBreakdown(e, count);
          expect(b.next).toBe(getAnnexCost(e, 1));
          expect(b.total).toBe(getAnnexCost(e, count));
          expect(b.ticks.value).toBe(getAnnexTicks(e));
          // Die Teile ergeben den Preis des nächsten Quadranten
          expect(Math.ceil(b.base * (1 + b.race) * (1 - b.research.discount) - 1e-9)).toBe(b.next);
          expect(Math.max(b.ticks.min, b.ticks.base + b.ticks.race + b.ticks.research)).toBe(b.ticks.value);
        }
      }
    }
  });

  it('zählt laufende Käufe mit und nennt Grundpreis und Aufschlag je Quadrant', () => {
    const e = makeEmpire('terran', { quadrants: 50 });
    e.annexQueue = [{ count: 3, ticksLeft: 2 }];
    const b = getAnnexBreakdown(e, 1);
    expect(b.quadrants).toBe(53);
    expect(b.base).toBe(ANNEX_BASE_COST + ANNEX_COST_PER_QUADRANT * 53);
    expect(b.research).toEqual({ level: 0, discount: 0 });
  });
});

describe('Aufschlüsselung der Forschungskosten (0.90.0)', () => {
  it('stimmt für jede Rasse und Forschung mit getResearchCost, getResearchNexiumCost und getResearchDuration überein', () => {
    for (const race of RACE_IDS) {
      for (const level of [0, RESEARCH_NEXIUM_FROM_LEVEL - 1, 8]) {
        const e = makeEmpire(race);
        e.research = Object.fromEntries(RESEARCH_IDS.map((id) => [id, level])) as typeof e.research;
        for (const id of RESEARCH_IDS) {
          const b = getResearchCostBreakdown(e, id);
          expect(b.credits).toBe(getResearchCost(e, id));
          expect(b.nexium?.value ?? 0).toBe(getResearchNexiumCost(e, id));
          expect(b.duration.value).toBe(getResearchDuration(e, id));
          expect(Math.ceil(b.tierCost * (1 + b.growth) * (1 + b.race) - 1e-9)).toBe(b.credits);
          expect(b.tierCost).toBe(RESEARCH_TIERS[RESEARCH[id].tier].baseCost);
        }
      }
    }
  });

  it('nennt Nexium nur für die Nexium-Ebene, ab der Schwellenstufe', () => {
    const e = makeEmpire('terran');
    const tier3 = RESEARCH_IDS.find((id) => RESEARCH[id].tier === RESEARCH_NEXIUM_TIER)!;
    const tier1 = RESEARCH_IDS.find((id) => RESEARCH[id].tier === 1)!;
    expect(getResearchCostBreakdown(e, tier1).nexium).toBeNull();
    expect(getResearchCostBreakdown(e, tier3).nexium).toMatchObject({ fromLevel: RESEARCH_NEXIUM_FROM_LEVEL, value: 0 });
    e.research = { ...e.research, [tier3]: RESEARCH_NEXIUM_FROM_LEVEL - 1 };
    expect(getResearchCostBreakdown(e, tier3).nexium!.value).toBeGreaterThan(0);
    e.research = { ...e.research, [tier3]: 3 };
    expect(getResearchCostBreakdown(e, tier3).growth).toBeCloseTo(3 * RESEARCH_COST_GROWTH_PER_LEVEL, 9);
  });
});
