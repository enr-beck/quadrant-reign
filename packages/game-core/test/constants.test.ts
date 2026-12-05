import { describe, expect, it } from 'vitest';
import { BUILDINGS, RACE_IDS, RACES, RESEARCH, SHIPS, SHIP_TYPE_IDS } from '../src/constants';

describe('constants', () => {
  it('jede Rasse hat genau 4 Kampfschiffe und 1 Spionageschiff', () => {
    for (const race of RACE_IDS) {
      const ships = SHIP_TYPE_IDS.map((id) => SHIPS[id]).filter((s) => s.race === race);
      expect(ships.filter((s) => s.kind === 'combat')).toHaveLength(4);
      expect(ships.filter((s) => s.kind === 'spy')).toHaveLength(1);
    }
  });

  it('Schlüssel und id-Felder stimmen überein', () => {
    for (const [key, def] of Object.entries(SHIPS)) expect(def.id).toBe(key);
    for (const [key, def] of Object.entries(BUILDINGS)) expect(def.id).toBe(key);
    for (const [key, def] of Object.entries(RESEARCH)) expect(def.id).toBe(key);
    for (const [key, def] of Object.entries(RACES)) expect(def.id).toBe(key);
  });

  it('alle Kosten und Bauzeiten sind positiv bzw. nicht negativ', () => {
    for (const s of Object.values(SHIPS)) {
      expect(s.costCredits).toBeGreaterThan(0);
      expect(s.costTitanium).toBeGreaterThanOrEqual(0);
      expect(s.buildTicks).toBeGreaterThanOrEqual(1);
    }
    for (const b of Object.values(BUILDINGS)) {
      expect(b.costCredits).toBeGreaterThan(0);
      expect(b.costTitanium).toBeGreaterThanOrEqual(0);
      expect(b.buildTicks).toBeGreaterThanOrEqual(1);
    }
  });

  it('Spionageschiffe haben keine Kampfwerte, Kampfschiffe keine Spionagewerte', () => {
    for (const s of Object.values(SHIPS)) {
      if (s.kind === 'spy') {
        expect(s.attack + s.defense).toBe(0);
        expect(s.spyAttack).toBeGreaterThan(0);
      } else {
        expect(s.spyAttack + s.spyDefense).toBe(0);
        expect(s.attack).toBeGreaterThan(0);
      }
    }
  });
});
