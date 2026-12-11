import { describe, expect, it } from 'vitest';
import { BUILDING_IDS, PERCENT_BUILDINGS, SHIP_TYPE_IDS, SHIPS } from '../src/constants';
import { getBuildingEffectCap, getBuildingEffectCapInfo, getPercentBuildingEffect, isPercentBuilding } from '../src/modifiers';
import { addShips, countShips, normalizeShips, subtractShips, sumShips } from '../src/ships';
import type { PercentBuildingId, ShipCounts } from '../src/types';
import { deepFreeze, makeEmpire } from './helpers';

const [a, b, c] = SHIP_TYPE_IDS as [(typeof SHIP_TYPE_IDS)[number], (typeof SHIP_TYPE_IDS)[number], (typeof SHIP_TYPE_IDS)[number]];

describe('Schiffslisten', () => {
  it('zählt und summiert gewichtet', () => {
    const ships: ShipCounts = { [a]: 3, [b]: 2 };
    expect(countShips(ships)).toBe(5);
    expect(countShips({})).toBe(0);
    expect(sumShips(ships, (id) => SHIPS[id].costCredits)).toBe(3 * SHIPS[a].costCredits + 2 * SHIPS[b].costCredits);
    expect(sumShips(ships, () => 1, 10)).toBe(15);
  });

  it('addiert, ohne die Eingaben zu verändern', () => {
    const home = deepFreeze<ShipCounts>({ [a]: 3 });
    const add = deepFreeze<ShipCounts>({ [a]: 2, [b]: 4, [c]: 0 });
    expect(addShips(home, add)).toEqual({ [a]: 5, [b]: 4 });
  });

  it('zieht ab und lässt leere Typen weg, nie negativ', () => {
    const home = deepFreeze<ShipCounts>({ [a]: 3, [b]: 4 });
    expect(subtractShips(home, { [a]: 1 })).toEqual({ [a]: 2, [b]: 4 });
    expect(subtractShips(home, { [a]: 3, [b]: 9 })).toEqual({});
    expect(subtractShips(home, {})).toEqual(home);
  });

  it('normalisiert auf bekannte Typen mit positiver Anzahl', () => {
    const raw = { [a]: 2, [b]: 0, unknown: 7 } as ShipCounts;
    expect(normalizeShips(raw)).toEqual({ [a]: 2 });
  });
});

describe('Prozent-Einrichtungen', () => {
  const ids = Object.keys(PERCENT_BUILDINGS) as PercentBuildingId[];

  it('erkennt genau die Einträge der Tabelle', () => {
    expect(BUILDING_IDS.filter(isPercentBuilding).sort()).toEqual([...ids].sort());
  });

  it('wirkt je Prozent Anteil und ist auf das Maximum gedeckelt', () => {
    for (const id of ids) {
      const { perPercent, max } = PERCENT_BUILDINGS[id];
      const base = makeEmpire('terran', { quadrants: 100 });
      const withCount = (n: number) => ({ ...base, buildings: { ...base.buildings, [id]: n } });
      expect(getPercentBuildingEffect(withCount(0), id)).toBe(0);
      expect(getPercentBuildingEffect(withCount(1), id)).toBeCloseTo(perPercent, 10);
      expect(getPercentBuildingEffect(withCount(100), id)).toBe(max);
      // Ab der Obergrenze bringt eine weitere Einrichtung nichts mehr
      const cap = getBuildingEffectCap(base, id)!;
      expect(getPercentBuildingEffect(withCount(cap), id)).toBeCloseTo(max, 10);
      expect(getPercentBuildingEffect(withCount(cap - 1), id)).toBeLessThan(max);
    }
  });

  it('nennt Anteil, Gebäudezahl und fehlende Gebäude bis zur vollen Wirkung', () => {
    const base = makeEmpire('terran', { quadrants: 200, buildings: { ...makeEmpire().buildings, constructionHall: 23 } });
    // Konstruktionshalle: −60 % bei 4 % je Prozent → volle Wirkung ab 15 % = 30 von 200 Quadranten
    expect(getBuildingEffectCapInfo(base, 'constructionHall')).toEqual({ share: 0.15, buildings: 30, missing: 7 });
    // Wächst mit den Quadranten, und über der Grenze fehlt nichts mehr
    expect(getBuildingEffectCapInfo({ ...base, quadrants: 220 }, 'constructionHall')!.buildings).toBe(33);
    expect(getBuildingEffectCapInfo({ ...base, buildings: { ...base.buildings, constructionHall: 40 } }, 'constructionHall')!.missing).toBe(0);
    for (const id of ids) expect(getBuildingEffectCapInfo(base, id)!.buildings).toBe(getBuildingEffectCap(base, id));
    expect(BUILDING_IDS.filter((b) => !isPercentBuilding(b)).map((b) => getBuildingEffectCapInfo(base, b))).toEqual(BUILDING_IDS.filter((b) => !isPercentBuilding(b)).map(() => null));
  });
});
