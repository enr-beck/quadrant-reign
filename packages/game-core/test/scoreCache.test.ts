import { describe, expect, it } from 'vitest';
import { getEmpireScore, getEmpireScoreParts } from '../src/protection';
import { makeEmpire } from './helpers';

describe('Punkte-Cache (Laufzeit, Phase 79)', () => {
  it('liefert für dasselbe Imperium dasselbe Ergebnis', () => {
    const e = makeEmpire('terran', { ships: { terranPatrolFighter: 10 } });
    expect(getEmpireScore(e)).toBe(getEmpireScore(e));
    expect(getEmpireScoreParts(e)).toEqual(getEmpireScoreParts(e));
  });

  it('rechnet neu, wenn ein Feld des Objekts ersetzt wurde', () => {
    const e = makeEmpire('terran', { ships: { terranPatrolFighter: 10 } });
    const before = getEmpireScore(e);
    e.ships = { terranPatrolFighter: 20 };
    expect(getEmpireScore(e)).toBeGreaterThan(before);
    const withShips = getEmpireScore(e);
    e.quadrants += 5;
    expect(getEmpireScore(e)).toBeGreaterThan(withShips);
    const withQuadrants = getEmpireScore(e);
    e.buildings = { ...e.buildings, spaceport: e.buildings.spaceport + 3 };
    expect(getEmpireScore(e)).toBeGreaterThan(withQuadrants);
  });

  it('Aufrufer können das Ergebnis ändern, ohne den Cache zu verfälschen', () => {
    const e = makeEmpire('terran');
    const parts = getEmpireScoreParts(e);
    const original = parts.quadrants;
    parts.quadrants = -1;
    expect(getEmpireScoreParts(e).quadrants).toBe(original);
  });
});
