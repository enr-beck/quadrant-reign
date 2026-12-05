import { describe, expect, it } from 'vitest';
import {
  getAnnexCost,
  getConstructionHallDiscount,
  getCreditsPerTick,
  getFreeQuadrants,
  getResearchCost,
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
  spaceport: 0, titaniumMine: 0, dock: 0, scoutStation: 0, constructionHall: 0, ...b,
});

describe('Produktion', () => {
  it('Credits: 200 pro Hafen, Terraner +20 %', () => {
    expect(getCreditsPerTick(makeEmpire('drakonid', { buildings: buildings({ spaceport: 10 }) }))).toBe(2000);
    expect(getCreditsPerTick(makeEmpire('terran', { buildings: buildings({ spaceport: 10 }) }))).toBe(2400);
  });

  it('Credits: Wirtschaftsentwicklung +5 %/Level, additiv zum Rassenbonus', () => {
    const e = makeEmpire('terran', { buildings: buildings({ spaceport: 10 }) });
    e.research = { ...e.research, economicDevelopment: 2 };
    expect(getCreditsPerTick(e)).toBe(2000 * 1.3);
  });

  it('Titanium: 50 pro Mine, Tiefenbohrer +5 %/Level', () => {
    const e = makeEmpire('elonid', { buildings: buildings({ titaniumMine: 4 }) });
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

  it('Konstruktionshallen: −2,5 % je % Anteil, maximal −50 %', () => {
    expect(getConstructionHallDiscount(makeEmpire('terran', { quadrants: 100, buildings: buildings({ constructionHall: 10 }) }))).toBeCloseTo(0.25);
    expect(getConstructionHallDiscount(makeEmpire('terran', { quadrants: 100, buildings: buildings({ constructionHall: 30 }) }))).toBe(0.5);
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

  it('Annex-Kosten steigen mit der Quadrantenzahl', () => {
    const e = makeEmpire('drakonid', { quadrants: 50 });
    expect(getAnnexCost(e, 1)).toBe(1000 + 20 * 50);
    expect(getAnnexCost(e, 2)).toBe(1000 + 20 * 50 + 1000 + 20 * 51);
  });

  it('Annex-Kosten: Terraner −25 %, Kollektiv −40 %', () => {
    expect(getAnnexCost(makeEmpire('terran', { quadrants: 50 }), 1)).toBe(1500);
    expect(getAnnexCost(makeEmpire('collective', { quadrants: 50 }), 1)).toBe(1200);
  });
});

describe('Schiffe', () => {
  it('Kapazität: 10 pro Quadrant + 20 pro Dock', () => {
    const e = makeEmpire('drakonid', { quadrants: 50, buildings: buildings({ dock: 5 }) });
    expect(getShipCapacity(e)).toBe(600);
  });

  it('Kapazität: Terraner +10 %, Erweiterte Planetenkapazität +1/Quadrant/Level', () => {
    const e = makeEmpire('terran', { quadrants: 50, buildings: buildings({}) });
    expect(getShipCapacity(e)).toBe(550);
    e.research = { ...e.research, extendedCapacity: 2 };
    expect(getShipCapacity(e)).toBe(660);
  });

  it('belegte Kapazität zählt fertige Schiffe und Bauschleife', () => {
    const e = makeEmpire('terran', {
      ships: { terranFrigate: 5, terranShadowRunner: 3 },
      shipQueue: [{ shipType: 'terranDestroyer', count: 2, ticksLeft: 4 }],
    });
    expect(getUsedCapacity(e)).toBe(10);
  });

  it('Schiffskosten ohne Rabatte', () => {
    const e = makeEmpire('terran', { buildings: buildings({}) });
    expect(getShipCost(e, 'terranFrigate', 3)).toEqual({ credits: 12000, titanium: 1200 });
  });

  it('Kollektiv: −35 % Kampfschiffe, −40 % Spionageschiffe', () => {
    const e = makeEmpire('collective', { buildings: buildings({}) });
    expect(getShipCost(e, 'collectiveSwarmFighter', 1)).toEqual({ credits: 2600, titanium: 260 });
    expect(getShipCost(e, 'collectiveProbeNode', 1)).toEqual({ credits: 1500, titanium: 120 });
  });

  it('Eloniden: −20 % Spionageschiffe, Kampfschiffe unverändert', () => {
    const e = makeEmpire('elonid', { buildings: buildings({}) });
    expect(getShipCost(e, 'elonidWhisperScout', 1)).toEqual({ credits: 2000, titanium: 160 });
    expect(getShipCost(e, 'elonidPrismFrigate', 1)).toEqual({ credits: 3800, titanium: 380 });
  });

  it('Konstruktionshallen und Rassenrabatt wirken multiplikativ', () => {
    const e = makeEmpire('collective', { quadrants: 100, buildings: buildings({ constructionHall: 10 }) });
    // 4000 × 0,75 × 0,65 = 1950
    expect(getShipCost(e, 'collectiveSwarmFighter', 1).credits).toBe(1950);
  });

  it('Modulare Werften: −1 Tick je Level, minimal 1 Tick', () => {
    const e = makeEmpire('terran');
    const full = SHIPS.terranDestroyer.buildTicks;
    expect(getShipBuildTicks(e, 'terranDestroyer')).toBe(full);
    e.research = { ...e.research, modularShipyards: 2 };
    expect(getShipBuildTicks(e, 'terranDestroyer')).toBe(full - 2);
    e.research = { ...e.research, modularShipyards: full + 5 };
    expect(getShipBuildTicks(e, 'terranDestroyer')).toBe(1);
  });
});

describe('Forschung', () => {
  it('Basiskosten 150.000, +10 % je abgeschlossener Stufe', () => {
    const e = makeEmpire('terran');
    expect(getResearchCost(e)).toBe(150_000);
    e.research = { ...e.research, weaponTech: 1, deepDrilling: 2 };
    expect(getResearchCost(e)).toBe(195_000);
  });
});
