import { describe, expect, it } from 'vitest';
import { ANNEX_TICKS, MIN_BUILD_TICKS, RACES, RESEARCH, STATE_VERSION } from '../src/constants';
import { getAnnexTicks } from '../src/modifiers';
import { getMissingRequirements, isResearchAvailable } from '../src/research';
import { applyAction } from '../src/actions';
import { createInitialState, migrateState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { Empire, RaceId } from '../src/types';
import { makeEmpire } from './helpers';

const A = 'empire-01';

const logistics = (race: RaceId, level: number): Empire => {
  const e = makeEmpire(race);
  return { ...e, research: { ...e.research, settlementLogistics: level } };
};

describe('Siedlungslogistik (Phase 54)', () => {
  it('verkürzt die Annexion je Stufe um 5 % der Grunddauer, aufgerundet', () => {
    expect(getAnnexTicks(logistics('collective', 0))).toBe(ANNEX_TICKS);
    expect(getAnnexTicks(logistics('collective', 1))).toBe(19);
    expect(getAnnexTicks(logistics('collective', 10))).toBe(10);
    // Rassenbonus zuerst, dann der Anteil: Terraner 15 → 7,5 → 8, Sylphen 10 → 5
    expect(getAnnexTicks(logistics('terran', 10))).toBe(Math.ceil((ANNEX_TICKS + RACES.terran.modifiers.buildingTicks) * 0.5));
    expect(getAnnexTicks(logistics('terran', 10))).toBe(8);
    expect(getAnnexTicks(logistics('sylph', 10))).toBe(5);
  });

  it('bleibt auf der höchsten Stufe über der Mindestdauer', () => {
    for (const race of Object.keys(RACES) as RaceId[]) {
      expect(getAnnexTicks(logistics(race, RESEARCH.settlementLogistics.maxLevel))).toBeGreaterThanOrEqual(Math.max(MIN_BUILD_TICKS, 2));
    }
  });

  it('gilt für neue Annexionsaufträge', () => {
    let s = createInitialState({ seed: 1, players: [{ name: 'A', race: 'collective', isAI: false }] });
    s = updateEmpire(s, A, (e) => ({ ...e, research: { ...e.research, settlementLogistics: 4 } }));
    s = applyAction(s, { type: 'ANNEX_QUADRANTS', empireId: A, count: 1 });
    expect(s.empires[A]!.annexQueue.at(-1)!.ticksLeft).toBe(16);
    const before = s.empires[A]!.quadrants;
    for (let i = 0; i < 15; i++) s = advanceTick(s);
    expect(s.empires[A]!.quadrants).toBe(before);
    s = advanceTick(s);
    expect(s.empires[A]!.quadrants).toBe(before + 1);
  });

  it('Voraussetzungen: Wirtschaftsentwicklung 2 → Siedlungslogistik → Kolonialverwaltung (2) und Pionierprogramm (3)', () => {
    const e = makeEmpire('terran');
    expect(isResearchAvailable(e, 'settlementLogistics')).toBe(false);
    const eco = { ...e, research: { ...e.research, economicDevelopment: 10 } };
    expect(isResearchAvailable(eco, 'settlementLogistics')).toBe(true);
    // Wirtschaftsentwicklung allein reicht für die Ebene 3 nicht mehr
    expect(getMissingRequirements(eco, 'colonialAdministration').map((r) => r.research)).toEqual(['settlementLogistics']);
    expect(getMissingRequirements(eco, 'pioneerProgram').map((r) => r.research)).toEqual(['settlementLogistics']);
    const two = { ...eco, research: { ...eco.research, settlementLogistics: 2 } };
    expect(isResearchAvailable(two, 'colonialAdministration')).toBe(true);
    expect(isResearchAvailable(two, 'pioneerProgram')).toBe(false);
    expect(isResearchAvailable({ ...two, research: { ...two.research, settlementLogistics: 3 } }, 'pioneerProgram')).toBe(true);
  });

  it('Spielstand-Migration 17 → 18: neue Forschung mit Stufe 0, vorhandene Stufen bleiben', () => {
    let s = createInitialState({ seed: 1, players: [{ name: 'A', race: 'terran', isAI: false }] });
    s = updateEmpire(s, A, (e) => ({ ...e, research: { ...e.research, colonialAdministration: 4, pioneerProgram: 2 } }));
    const old = JSON.parse(JSON.stringify(s)) as { version: number; empires: Record<string, { research: Record<string, number> }> };
    old.version = 17;
    for (const e of Object.values(old.empires)) delete e.research.settlementLogistics;
    const migrated = migrateState(old)!;
    expect(migrated.version).toBe(STATE_VERSION);
    expect(migrated.empires[A]!.research).toEqual(s.empires[A]!.research);
    expect(migrated.empires[A]!.research.settlementLogistics).toBe(0);
    expect(migrated.empires[A]!.research.colonialAdministration).toBe(4);
  });
});
