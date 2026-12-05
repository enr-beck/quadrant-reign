import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/actions';
import { BUILDINGS, MAX_EVENTS_PER_EMPIRE, RESEARCH_TIERS, SHIPS, STARTING_CREDITS, STARTING_TITANIUM } from '../src/constants';
import { getCreditsPerTick } from '../src/modifiers';
import { getResearchCost } from '../src/research';
import { createInitialState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import { getEmpireEvents } from '../src/events';
import type { GameState } from '../src/types';

const P = 'empire-01';

function newGame(): GameState {
  return createInitialState({
    seed: 1,
    players: [
      { name: 'Spieler', race: 'terran', isAI: false },
      { name: 'KI', race: 'drakonid', isAI: true },
    ],
  });
}

function ticks(state: GameState, n: number): GameState {
  let s = state;
  for (let i = 0; i < n; i++) s = advanceTick(s);
  return s;
}

describe('advanceTick – Produktion', () => {
  it('erhöht den Tick und schreibt Produktion für alle Imperien gut', () => {
    const s = advanceTick(newGame());
    expect(s.tick).toBe(1);
    // Terraner: 10 Häfen × 200 × 1,2; 5 Minen × 50
    expect(s.empires[P]!.resources).toEqual({ credits: STARTING_CREDITS + 2400, titanium: STARTING_TITANIUM + 250 });
    expect(s.empires['empire-02']!.resources.credits).toBe(STARTING_CREDITS + 2000);
  });

  it('akkumuliert über mehrere Ticks', () => {
    expect(ticks(newGame(), 5).empires[P]!.resources.credits).toBe(STARTING_CREDITS + 5 * 2400);
  });
});

describe('advanceTick – Gebäude-Bauschleife', () => {
  it('stellt Gebäude nach genau buildTicks fertig und loggt das', () => {
    const buildTicks = BUILDINGS.spaceport.buildTicks;
    let s = applyAction(newGame(), { type: 'BUILD', empireId: P, building: 'spaceport', count: 2 });
    s = ticks(s, buildTicks - 1);
    expect(s.empires[P]!.buildings.spaceport).toBe(10);
    expect(s.empires[P]!.buildQueue[0]!.ticksLeft).toBe(1);
    s = advanceTick(s);
    expect(s.empires[P]!.buildings.spaceport).toBe(12);
    expect(s.empires[P]!.buildQueue).toEqual([]);
    expect(s.events.at(-1)).toMatchObject({ type: 'BUILDING_COMPLETED', building: 'spaceport', count: 2, tick: buildTicks, empireId: P });
  });

  it('neue Gebäude produzieren erst ab dem Folgetick', () => {
    let s = applyAction(newGame(), { type: 'BUILD', empireId: P, building: 'spaceport', count: 2 });
    s = ticks(s, BUILDINGS.spaceport.buildTicks);
    const before = s.empires[P]!.resources.credits;
    s = advanceTick(s);
    expect(s.empires[P]!.resources.credits - before).toBe(getCreditsPerTick(s.empires[P]!));
    expect(getCreditsPerTick(s.empires[P]!)).toBe(12 * 240);
  });

  it('mehrere Aufträge laufen parallel', () => {
    let s = applyAction(newGame(), { type: 'BUILD', empireId: P, building: 'dock', count: 1 });
    s = applyAction(s, { type: 'BUILD', empireId: P, building: 'scoutStation', count: 1 });
    expect(BUILDINGS.dock.buildTicks).toBeLessThan(BUILDINGS.scoutStation.buildTicks);
    s = ticks(s, BUILDINGS.dock.buildTicks);
    expect(s.empires[P]!.buildings.dock).toBe(1);
    expect(s.empires[P]!.buildings.scoutStation).toBe(0);
    s = ticks(s, BUILDINGS.scoutStation.buildTicks - BUILDINGS.dock.buildTicks);
    expect(s.empires[P]!.buildings.scoutStation).toBe(1);
  });
});

describe('advanceTick – Schiffs-Bauschleife', () => {
  it('stellt Schiffe fertig und addiert zu vorhandenen', () => {
    let s = updateEmpire(newGame(), P, (e) => ({ ...e, ships: { terranPatrolFighter: 3 } }));
    s = applyAction(s, { type: 'BUILD_SHIPS', empireId: P, shipType: 'terranPatrolFighter', count: 5 });
    s = ticks(s, SHIPS.terranPatrolFighter.buildTicks - 1);
    expect(s.empires[P]!.ships.terranPatrolFighter).toBe(3);
    s = advanceTick(s);
    expect(s.empires[P]!.ships.terranPatrolFighter).toBe(8);
    expect(s.empires[P]!.shipQueue).toEqual([]);
    expect(s.events.at(-1)).toMatchObject({ type: 'SHIPS_COMPLETED', shipType: 'terranPatrolFighter', count: 5 });
  });
});

describe('advanceTick – Forschung', () => {
  it('schließt Forschung nach der Dauer ihrer Ebene ab und erhöht die Kosten der nächsten Stufe', () => {
    let s = updateEmpire(newGame(), P, (e) => ({ ...e, resources: { credits: 1_000_000, titanium: 0 } }));
    s = applyAction(s, { type: 'START_RESEARCH', empireId: P, research: 'economicDevelopment' });
    s = ticks(s, RESEARCH_TIERS[1].durationTicks - 1);
    expect(s.empires[P]!.research.economicDevelopment).toBe(0);
    s = advanceTick(s);
    const e = s.empires[P]!;
    expect(e.research.economicDevelopment).toBe(1);
    expect(e.activeResearch).toBeNull();
    expect(getResearchCost(e, 'economicDevelopment')).toBe(75_000); // 60.000 × 1,25
    expect(getResearchCost(e, 'deepDrilling')).toBe(60_000); // andere Forschungen bleiben gleich
    expect(getCreditsPerTick(e)).toBe(2500); // 10 × 200 × (1 + 0,2 + 0,05)
    expect(s.events.at(-1)).toMatchObject({ type: 'RESEARCH_COMPLETED', research: 'economicDevelopment', level: 1 });
  });
});

describe('advanceTick – Ereignis-Log', () => {
  it('vergibt fortlaufende IDs und kappt das Log je Imperium auf MAX_EVENTS_PER_EMPIRE', () => {
    let s = updateEmpire(newGame(), P, (e) => ({ ...e, resources: { credits: 1e12, titanium: 1e12 }, quadrants: 10_000 }));
    for (let i = 0; i < MAX_EVENTS_PER_EMPIRE + 50; i++) {
      s = applyAction(s, { type: 'BUILD', empireId: P, building: 'dock', count: 1 });
      s = applyAction(s, { type: 'BUILD', empireId: P, building: 'dock', count: 1 });
      s = advanceTick(s);
    }
    expect(s.events).toHaveLength(MAX_EVENTS_PER_EMPIRE);
    const ids = s.events.map((e) => e.id);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
    expect(s.events.at(-1)!.id).toBe(s.nextEventId - 1);
  });
  it('Ereignisse anderer Imperien verdrängen die eigenen nicht', () => {
    // empire-02 erzeugt viele Ereignisse, empire-01 nur eines
    let s = applyAction(newGame(), { type: 'DEMOLISH', empireId: P, building: 'spaceport', count: 1 });
    s = updateEmpire(s, 'empire-02', (e) => ({ ...e, resources: { credits: 1e12, titanium: 1e12 }, quadrants: 10_000 }));
    for (let i = 0; i < MAX_EVENTS_PER_EMPIRE * 2; i++) {
      s = applyAction(s, { type: 'BUILD', empireId: 'empire-02', building: 'dock', count: 1 });
      s = advanceTick(s);
    }
    expect(getEmpireEvents(s, P)).toHaveLength(1);
    expect(getEmpireEvents(s, 'empire-02')).toHaveLength(MAX_EVENTS_PER_EMPIRE);
  });
});
