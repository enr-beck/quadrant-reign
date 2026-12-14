import { describe, expect, it } from 'vitest';
import {
  getAnnexCost,
  getBuildingEffectCap,
  getBuildingsInProgress,
  getConstructionHallDiscount,
  getCreditsPerTick,
  getFreeQuadrants,
  getScoutStationBonus,
  getShipBuildTicks,
  getShipCapacity,
  getShipCost,
  getTitaniumPerTick,
  getUsedCapacity,
} from '../src/modifiers';
import { STARTING_BUILDINGS, SHIPS } from '../src/constants';
import { makeEmpire } from './helpers';

const buildings = (b: Partial<typeof STARTING_BUILDINGS>) => ({
  spaceport: 0, titaniumMine: 0, dock: 0, scoutStation: 0, constructionHall: 0, naniteFactory: 0, resourceBunker: 0, undergroundHangar: 0, intelligenceCenter: 0, refinery: 0, ...b,
});

describe('Produktion', () => {
  it('Credits: 200 pro Hafen (keine Rasse hat seit Phase 32 einen Produktionsbonus)', () => {
    expect(getCreditsPerTick(makeEmpire('drakonid', { buildings: buildings({ spaceport: 10 }) }))).toBe(2000);
    expect(getCreditsPerTick(makeEmpire('terran', { buildings: buildings({ spaceport: 10 }) }))).toBe(2000);
  });

  it('Credits: Wirtschaftsentwicklung +5 %/Level', () => {
    const e = makeEmpire('terran', { buildings: buildings({ spaceport: 10 }) });
    e.research = { ...e.research, economicDevelopment: 2 };
    expect(getCreditsPerTick(e)).toBe(2000 * 1.1);
  });

  it('Titanium: 50 pro Mine, Tiefenbohrer +5 %/Level', () => {
    const e = makeEmpire('nyxari', { buildings: buildings({ titaniumMine: 4 }) });
    expect(getTitaniumPerTick(e)).toBe(200);
    e.research = { ...e.research, deepDrilling: 4 };
    expect(getTitaniumPerTick(e)).toBe(240);
  });
});

describe('Gebäude-Boni', () => {
  it('Späher-Stationen: +1 % je % Anteil', () => {
    expect(getScoutStationBonus(makeEmpire('terran', { quadrants: 100, buildings: buildings({ scoutStation: 10 }) }))).toBeCloseTo(0.1);
  });

  it('Späher-Stationen: maximal +40 %', () => {
    expect(getScoutStationBonus(makeEmpire('terran', { quadrants: 100, buildings: buildings({ scoutStation: 80 }) }))).toBe(0.4);
  });

  it('Konstruktionshallen: −4 % je % Anteil, maximal −60 % (bei 15 % Anteil)', () => {
    expect(getConstructionHallDiscount(makeEmpire('terran', { quadrants: 100, buildings: buildings({ constructionHall: 10 }) }))).toBeCloseTo(0.4);
    expect(getConstructionHallDiscount(makeEmpire('terran', { quadrants: 100, buildings: buildings({ constructionHall: 15 }) }))).toBeCloseTo(0.6);
    expect(getConstructionHallDiscount(makeEmpire('terran', { quadrants: 100, buildings: buildings({ constructionHall: 30 }) }))).toBe(0.6);
  });

  it('Wirkungsgrenze: ab so vielen Prozent-Einrichtungen ist der Bonus voll, eine weniger reicht nicht', () => {
    for (const quadrants of [50, 54, 100, 137]) {
      const halls = getBuildingEffectCap(makeEmpire('terran', { quadrants }), 'constructionHall')!;
      const at = (n: number) => getConstructionHallDiscount(makeEmpire('terran', { quadrants, buildings: buildings({ constructionHall: n }) }));
      expect(at(halls)).toBe(0.6);
      expect(at(halls - 1)).toBeLessThan(0.6);

      const scouts = getBuildingEffectCap(makeEmpire('terran', { quadrants }), 'scoutStation')!;
      const scoutAt = (n: number) => getScoutStationBonus(makeEmpire('terran', { quadrants, buildings: buildings({ scoutStation: n }) }));
      expect(scoutAt(scouts)).toBe(0.4);
      expect(scoutAt(scouts - 1)).toBeLessThan(0.4);
    }
    // 50 Quadranten: 15 % Hallen = 7,5 → 8, 40 % Stationen = 20
    expect(getBuildingEffectCap(makeEmpire('terran', { quadrants: 50 }), 'constructionHall')).toBe(8);
    expect(getBuildingEffectCap(makeEmpire('terran', { quadrants: 50 }), 'scoutStation')).toBe(20);
  });

  it('Wirkungsgrenze gibt es nur für Prozent-Einrichtungen', () => {
    for (const b of ['spaceport', 'titaniumMine', 'dock'] as const) {
      expect(getBuildingEffectCap(makeEmpire('terran', { quadrants: 50 }), b)).toBeNull();
    }
  });

  it('keine Division durch 0 bei 0 Quadranten', () => {
    expect(getScoutStationBonus(makeEmpire('terran', { quadrants: 0, buildings: buildings({}) }))).toBe(0);
  });
});

describe('Quadranten', () => {
  it('freie Quadranten = gesamt − bebaut − im Bau', () => {
    const e = makeEmpire('terran', {
      quadrants: 50,
      buildings: buildings({ spaceport: 10, titaniumMine: 5 }),
      buildQueue: [{ building: 'dock', count: 3, ticksLeft: 1 }],
    });
    expect(getFreeQuadrants(e)).toBe(32);
  });

  it('Einrichtungen im Bau je Art: laufende Aufträge summiert (0.97.1)', () => {
    const e = makeEmpire('terran', {
      buildQueue: [
        { building: 'dock', count: 3, ticksLeft: 4 },
        { building: 'spaceport', count: 1, ticksLeft: 2 },
        { building: 'dock', count: 2, ticksLeft: 1 },
      ],
    });
    expect(getBuildingsInProgress(e, 'dock')).toBe(5);
    expect(getBuildingsInProgress(e, 'spaceport')).toBe(1);
    expect(getBuildingsInProgress(e, 'refinery')).toBe(0);
  });

  it('Annex-Kosten steigen mit der Quadrantenzahl', () => {
    const e = makeEmpire('drakonid', { quadrants: 50 });
    expect(getAnnexCost(e, 1)).toBe(1000 + 20 * 50);
    expect(getAnnexCost(e, 2)).toBe(1000 + 20 * 50 + 1000 + 20 * 51);
  });

  it('Annex-Kosten: Terraner −15 %, Nyxari −20 %, Kollektiv −10 %', () => {
    expect(getAnnexCost(makeEmpire('terran', { quadrants: 50 }), 1)).toBe(1700);
    expect(getAnnexCost(makeEmpire('nyxari', { quadrants: 50 }), 1)).toBe(1600);
    expect(getAnnexCost(makeEmpire('collective', { quadrants: 50 }), 1)).toBe(1800);
  });
});

describe('Schiffe', () => {
  it('Kapazität: 10 pro Quadrant + 20 pro Dock', () => {
    const e = makeEmpire('drakonid', { quadrants: 50, buildings: buildings({ dock: 5 }) });
    expect(getShipCapacity(e)).toBe(600);
  });

  it('Kapazität: Terraner +15 %, Erweiterte Planetenkapazität +1/Quadrant/Level', () => {
    const e = makeEmpire('terran', { quadrants: 50, buildings: buildings({}) });
    expect(getShipCapacity(e)).toBe(575);
    e.research = { ...e.research, extendedCapacity: 2 };
    expect(getShipCapacity(e)).toBe(690);
  });

  it('belegte Kapazität zählt fertige Schiffe und Bauschleife', () => {
    const e = makeEmpire('terran', {
      ships: { terranEscortFrigate: 5, terranNightjar: 3 },
      shipQueue: [{ shipType: 'terranLineCruiser', count: 2, ticksLeft: 4 }],
    });
    expect(getUsedCapacity(e)).toBe(10);
  });

  it('Schiffskosten ohne Rabatte', () => {
    const e = makeEmpire('terran', { buildings: buildings({}) });
    expect(getShipCost(e, 'terranEscortFrigate', 3)).toEqual({ credits: 120, titanium: 420, nexium: 0 });
  });

  it('Kollektiv: −15 % Kampfschiffe, Spionageschiffe ohne Rabatt', () => {
    const e = makeEmpire('collective', { buildings: buildings({}) });
    // 2700 × 0,85 = 2295; 900 × 0,85 = 765
    expect(getShipCost(e, 'collectiveConstructColossus', 1)).toEqual({ credits: 2295, titanium: 765, nexium: 0 });
    expect(getShipCost(e, 'collectiveProbeNode', 1)).toEqual({ credits: 0, titanium: 200, nexium: 0 });
  });

  it('Konstruktionshallen und Rassenrabatt wirken multiplikativ', () => {
    const e = makeEmpire('collective', { quadrants: 100, buildings: buildings({ constructionHall: 10 }) });
    // 2700 × 0,6 × 0,85 = 1377
    expect(getShipCost(e, 'collectiveConstructColossus', 1).credits).toBe(1377);
  });

  it('Modulare Werften: −1 Tick je Level, minimal 1 Tick', () => {
    const e = makeEmpire('terran');
    const full = SHIPS.terranLineCruiser.buildTicks;
    expect(getShipBuildTicks(e, 'terranLineCruiser')).toBe(full);
    e.research = { ...e.research, modularShipyards: 2 };
    expect(getShipBuildTicks(e, 'terranLineCruiser')).toBe(full - 2);
    e.research = { ...e.research, modularShipyards: full + 5 };
    expect(getShipBuildTicks(e, 'terranLineCruiser')).toBe(1);
  });
});

