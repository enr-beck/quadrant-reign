import { describe, expect, it } from 'vitest';
import { STARTING_CREDITS, STARTING_QUADRANTS, STARTING_TITANIUM } from '../src/constants';
import { AI_EMPIRE_NAMES } from '../src/constants';
import { abandonEmpire, createInitialState, freeAiEmpireName, getSortedEmpireIds, updateEmpire } from '../src/state';

describe('createInitialState', () => {
  const state = createInitialState({
    seed: 1,
    players: [
      { name: 'Spieler', race: 'terran', isAI: false },
      { name: 'KI', race: 'drakonid', isAI: true },
    ],
  });

  it('legt Imperien mit Startwerten an', () => {
    expect(getSortedEmpireIds(state)).toEqual(['empire-01', 'empire-02']);
    const e = state.empires['empire-01']!;
    expect(e.quadrants).toBe(STARTING_QUADRANTS);
    expect(e.resources).toEqual({ credits: STARTING_CREDITS, titanium: STARTING_TITANIUM });
    expect(e.research.weaponTech).toBe(0);
    expect(e.activeResearch).toBeNull();
    expect(state.empires['empire-02']!.race).toBe('drakonid');
    expect(state.empires['empire-02']!.isAI).toBe(true);
  });

  it('startet bei Tick 0 ohne Ereignisse', () => {
    expect(state.tick).toBe(0);
    expect(state.events).toEqual([]);
  });

  it('wirft ohne Spieler', () => {
    expect(() => createInitialState({ seed: 1, players: [] })).toThrow();
  });

  it('Imperien teilen keine Objektreferenzen', () => {
    const a = state.empires['empire-01']!;
    const b = state.empires['empire-02']!;
    expect(a.buildings).not.toBe(b.buildings);
    expect(a.research).not.toBe(b.research);
  });

  it('updateEmpire ersetzt nur das betroffene Imperium', () => {
    const next = updateEmpire(state, 'empire-01', (e) => ({ ...e, quadrants: 99 }));
    expect(next.empires['empire-01']!.quadrants).toBe(99);
    expect(state.empires['empire-01']!.quadrants).toBe(STARTING_QUADRANTS);
    expect(next.empires['empire-02']).toBe(state.empires['empire-02']);
  });
});

describe('abandonEmpire', () => {
  const state = createInitialState({
    seed: 3,
    players: [
      { name: 'Mein Reich', race: 'collective', isAI: false },
      { name: AI_EMPIRE_NAMES.collective[0]!, race: 'collective', isAI: true },
      { name: 'Andere', race: 'terran', isAI: false },
    ],
  });

  it('übergibt das Imperium an die KI unter einem freien KI-Namen', () => {
    const next = abandonEmpire(state, 'empire-01');
    const e = next.empires['empire-01']!;
    expect(e.isAI).toBe(true);
    expect(e.name).toBe(AI_EMPIRE_NAMES.collective[1]);
    // alles andere bleibt
    expect(e.quadrants).toBe(state.empires['empire-01']!.quadrants);
    expect(next.empires['empire-03']).toBe(state.empires['empire-03']);
  });

  it('verändert den eingehenden State nicht', () => {
    abandonEmpire(state, 'empire-01');
    expect(state.empires['empire-01']!.name).toBe('Mein Reich');
    expect(state.empires['empire-01']!.isAI).toBe(false);
  });

  it('zählt weiter, wenn alle KI-Namen der Rasse vergeben sind', () => {
    const names = AI_EMPIRE_NAMES.collective;
    const full = createInitialState({
      seed: 3,
      players: names.map((name) => ({ name, race: 'collective' as const, isAI: true })),
    });
    expect(freeAiEmpireName(full, 'collective')).toBe(`${names[0]} 2`);
    // der eigene Name gilt nicht als belegt
    expect(freeAiEmpireName(full, 'collective', 'empire-02')).toBe(names[1]);  });

  it('wirft bei unbekanntem Imperium', () => {
    expect(() => abandonEmpire(state, 'empire-99')).toThrow();
  });
});
