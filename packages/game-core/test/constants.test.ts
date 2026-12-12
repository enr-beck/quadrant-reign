import { describe, expect, it } from 'vitest';
import { BUILDINGS, RACE_IDS, RACES, RESEARCH, SHIPS, SHIP_TYPE_IDS } from '../src/constants';

describe('constants', () => {
  it('enthält keine Anzeigetexte (Namen/Beschreibungen liegen im Frontend)', () => {
    for (const defs of [RACES, BUILDINGS, SHIPS, RESEARCH]) {
      for (const def of Object.values(defs)) {
        expect(def).not.toHaveProperty('name');
        expect(def).not.toHaveProperty('description');
      }
    }
  });


  it('zehn Rassen; jede hat genau 4 Kampfschiffe und 1–2 Spionageschiffe', () => {
    expect(RACE_IDS).toHaveLength(10);
    for (const race of RACE_IDS) {
      // Spezialschiffe (Phase 92) zählen extra: höchstens eines je Rasse
      expect(SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === race && SHIPS[id].ability).length).toBeLessThanOrEqual(1);
      const ships = SHIP_TYPE_IDS.map((id) => SHIPS[id]).filter((s) => s.race === race && !s.ability);
      expect(ships.filter((s) => s.kind === 'combat')).toHaveLength(4);
      expect(ships.filter((s) => s.kind === 'spy').length).toBeGreaterThanOrEqual(1);
      expect(ships.filter((s) => s.kind === 'spy').length).toBeLessThanOrEqual(2);
    }
  });

  it('Schlüssel und id-Felder stimmen überein', () => {
    for (const [key, def] of Object.entries(SHIPS)) expect(def.id).toBe(key);
    for (const [key, def] of Object.entries(BUILDINGS)) expect(def.id).toBe(key);
    for (const [key, def] of Object.entries(RESEARCH)) expect(def.id).toBe(key);
    for (const [key, def] of Object.entries(RACES)) expect(def.id).toBe(key);
  });

  it('alle Kosten und Bauzeiten sind positiv bzw. nicht negativ', () => {
    // Schiffe zahlen je nach Rasse nur Credits, nur Titanium oder beides – aber nie nichts
    for (const s of Object.values(SHIPS)) {
      expect(s.costCredits).toBeGreaterThanOrEqual(0);
      expect(s.costTitanium).toBeGreaterThanOrEqual(0);
      expect(s.costCredits + s.costTitanium).toBeGreaterThan(0);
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
        expect(s.spyAttack + s.spyDefense).toBeGreaterThan(0);
      } else {
        expect(s.spyAttack + s.spyDefense).toBe(0);
        expect(s.attack + s.defense).toBeGreaterThan(0);
      }
    }
    // Jede Rasse hat ein Spionageschiff mit Spionageangriff (für Missionen)
    for (const race of RACE_IDS) {
      expect(SHIP_TYPE_IDS.some((id) => SHIPS[id].race === race && SHIPS[id].kind === 'spy' && SHIPS[id].spyAttack > 0)).toBe(true);
    }
  });
});
