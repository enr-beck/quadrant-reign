import { describe, expect, it } from 'vitest';
import { PIONEER_HALF_EFFECT_QUADRANTS, RESEARCH, STATE_VERSION } from '../src/constants';
import { getPioneerQuadrantsPerTick, getTicksToNextPioneerQuadrant } from '../src/modifiers';
import { createInitialState, migrateState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { Empire, GameState } from '../src/types';
import { makeEmpire } from './helpers';

const A = 'empire-01';

const pioneers = (level: number, quadrants: number, pioneerProgress = 0): Empire => {
  const e = makeEmpire('terran');
  return { ...e, quadrants, pioneerProgress, research: { ...e.research, pioneerProgram: level } };
};

describe('Pionierprogramm (Phase 53)', () => {
  it('Rate = Stufe × 0,1 / (1 + Quadranten / 500)', () => {
    expect(getPioneerQuadrantsPerTick(pioneers(0, 50))).toBe(0);
    expect(RESEARCH.pioneerProgram.effectPerLevel).toBe(0.1);
    expect(PIONEER_HALF_EFFECT_QUADRANTS).toBe(500);
    expect(getPioneerQuadrantsPerTick(pioneers(10, 500))).toBe(0.5);
    expect(getPioneerQuadrantsPerTick(pioneers(10, 1500))).toBe(0.25);
    expect(getPioneerQuadrantsPerTick(pioneers(10, 50))).toBeCloseTo(1 / 1.1, 6);
    expect(getPioneerQuadrantsPerTick(pioneers(1, 0))).toBe(0.1);
  });

  it('Ticks bis zum nächsten Quadranten', () => {
    expect(getTicksToNextPioneerQuadrant(pioneers(0, 500))).toBeNull();
    expect(getTicksToNextPioneerQuadrant(pioneers(10, 500))).toBe(2);
    expect(getTicksToNextPioneerQuadrant(pioneers(10, 500, 0.5))).toBe(1);
    expect(getTicksToNextPioneerQuadrant(pioneers(1, 0, 0.95))).toBe(1);
  });

  describe('im Tick', () => {
    function game(level: number, quadrants: number): GameState {
      const s = createInitialState({ seed: 1, players: [{ name: 'A', race: 'terran', isAI: false }] });
      return updateEmpire(s, A, (e) => ({ ...e, quadrants, research: { ...e.research, pioneerProgram: level } }));
    }

    it('Bruchteile sammeln sich, ganze Quadranten kommen mit Ereignis dazu', () => {
      let s = game(10, 500);
      s = advanceTick(s);
      expect(s.empires[A]!.quadrants).toBe(500);
      expect(s.empires[A]!.pioneerProgress).toBe(0.5);
      expect(s.events.some((e) => e.type === 'QUADRANTS_ARRIVED')).toBe(false);
      s = advanceTick(s);
      expect(s.empires[A]!.quadrants).toBe(501);
      expect(s.empires[A]!.pioneerProgress).toBe(0);
      expect(s.events.filter((e) => e.type === 'QUADRANTS_ARRIVED').at(-1)).toMatchObject({ empireId: A, count: 1, pioneers: true });
    });

    it('über viele Ticks ohne Gleitkomma-Reste: Stufe 1 bei 0 Quadranten = 1 Quadrant je 10 Ticks', () => {
      let s = game(1, 0);
      for (let t = 0; t < 30; t++) s = advanceTick(s);
      // Mit wachsender Größe sinkt die Rate leicht: 0,1 → 0,0998 → 0,0996
      expect(s.empires[A]!.quadrants).toBe(2);
      const e = s.empires[A]!;
      expect(e.pioneerProgress).toBeGreaterThan(0.9);
      expect(e.pioneerProgress).toBeLessThan(1);
    });

    it('ohne Forschung ändert sich nichts', () => {
      const s = advanceTick(game(0, 500));
      expect(s.empires[A]!.quadrants).toBe(500);
      expect(s.empires[A]!.pioneerProgress).toBe(0);
    });
  });

  it('Spielstand-Migration 16 → 17', () => {
    const s = createInitialState({ seed: 1, players: [{ name: 'A', race: 'terran', isAI: false }] });
    const old = JSON.parse(JSON.stringify(s)) as {
      version: number;
      empires: Record<string, { pioneerProgress?: number; research: Record<string, number> }>;
    };
    old.version = 16;
    for (const e of Object.values(old.empires)) {
      delete e.pioneerProgress;
      delete e.research.pioneerProgram;
    }
    const migrated = migrateState(old)!;
    expect(migrated.version).toBe(STATE_VERSION);
    expect(migrated.empires[A]!.pioneerProgress).toBe(0);
    expect(migrated.empires[A]!.research).toEqual(s.empires[A]!.research);
  });
});
