import { describe, expect, it } from 'vitest';
import { adminFieldChanges, applyAdminAction, getAdminView, resolveAdminChanges, validateAdminAction } from '../src/admin';
import { ADMIN_MAX_VALUE, SHIP_TYPE_IDS, SHIPS } from '../src/constants';
import { getFreeQuadrants } from '../src/modifiers';
import { createInitialState, updateEmpire } from '../src/state';
import type { AdminAction, AdminEmpireChanges, GameState, ShipTypeId } from '../src/types';
import { deepFreeze } from './helpers';

const P = 'empire-01';
const Q = 'empire-02';

function newGame(): GameState {
  return createInitialState({
    seed: 1,
    players: [
      { name: 'Test', race: 'terran', isAI: false },
      { name: 'Cap', race: 'collective', isAI: false },
    ],
  });
}

const set = (changes: AdminEmpireChanges, targetId = P): AdminAction => ({ type: 'ADMIN_SET_EMPIRE', targetId, changes });
const reasonOf = (state: GameState, action: AdminAction) => {
  const r = validateAdminAction(state, action);
  return r.ok ? undefined : r.reason;
};
const shipOf = (race: string): ShipTypeId => SHIP_TYPE_IDS.find((id) => SHIPS[id].race === race)!;

describe('Admin: Imperium ändern', () => {
  it('setzt Quadranten, Ressourcen, Einrichtungen und Schiffe; andere Werte bleiben', () => {
    const state = newGame();
    const before = state.empires[P]!;
    const ship = shipOf('terran');
    const next = applyAdminAction(
      state,
      set({ quadrants: before.quadrants + 1000, credits: 5, buildings: { dock: 3 }, ships: { [ship]: 7 } }),
    );
    const e = next.empires[P]!;
    expect(e.quadrants).toBe(before.quadrants + 1000);
    expect(e.resources).toEqual({ credits: 5, titanium: before.resources.titanium });
    expect(e.buildings).toEqual({ ...before.buildings, dock: 3 });
    expect(e.ships[ship]).toBe(7);
    expect(e.research).toBe(before.research);
    expect(next.empires[Q]).toBe(state.empires[Q]);
  });

  it('Schiffe auf 0 setzen entfernt den Eintrag', () => {
    const ship = shipOf('terran');
    const state = updateEmpire(newGame(), P, (e) => ({ ...e, ships: { [ship]: 4 } }));
    expect(applyAdminAction(state, set({ ships: { [ship]: 0 } })).empires[P]!.ships).toEqual({});
  });

  it('meldet dem Imperium den Eingriff als Ereignis', () => {
    const next = applyAdminAction(newGame(), set({ quadrants: 1597 }));
    const event = next.events.at(-1)!;
    expect(event).toMatchObject({ empireId: P, type: 'ADMIN_ADJUSTED', changes: { quadrants: 1597 } });
  });

  it('verändert den eingehenden State nicht', () => {
    const state = deepFreeze(newGame());
    expect(() => applyAdminAction(state, set({ quadrants: 100, buildings: { spaceport: 20 } }))).not.toThrow();
  });

  it('lehnt unbekannte Ziele und leere Änderungen ab', () => {
    const state = newGame();
    expect(reasonOf(state, set({ credits: 1 }, 'nope'))).toBe('UNKNOWN_TARGET');
    expect(reasonOf(state, set({ credits: 1 }, 'toString'))).toBe('UNKNOWN_TARGET');
    expect(reasonOf(state, set({}))).toBe('NO_CHANGES');
    expect(reasonOf(state, set({ buildings: {}, ships: {} }))).toBe('NO_CHANGES');
  });

  it('nur ganze Zahlen von 0 bis ADMIN_MAX_VALUE, Quadranten mindestens 1', () => {
    const state = newGame();
    for (const bad of [-1, 1.5, ADMIN_MAX_VALUE + 1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(reasonOf(state, set({ credits: bad })), String(bad)).toBe('INVALID_VALUE');
      expect(reasonOf(state, set({ buildings: { dock: bad } })), String(bad)).toBe('INVALID_VALUE');
    }
    expect(reasonOf(state, set({ quadrants: 0 }))).toBe('INVALID_VALUE');
    expect(reasonOf(state, set({ credits: 0, titanium: ADMIN_MAX_VALUE }))).toBeUndefined();
  });

  it('nur bekannte Einrichtungen und Schiffe der eigenen Rasse', () => {
    const state = newGame();
    expect(reasonOf(state, set({ buildings: { castle: 1 } as never }))).toBe('UNKNOWN_BUILDING');
    expect(reasonOf(state, set({ ships: { warp: 1 } as never }))).toBe('UNKNOWN_SHIP_TYPE');
    expect(reasonOf(state, set({ ships: { [shipOf('collective')]: 1 } }))).toBe('WRONG_RACE');
    expect(reasonOf(state, set({ ships: { [shipOf('collective')]: 1 } }, Q))).toBeUndefined();
  });

  it('Quadranten müssen für bebaute und im Bau befindliche Einrichtungen reichen', () => {
    const state = updateEmpire(newGame(), P, (e) => ({ ...e, buildQueue: [{ building: 'dock', count: 2, ticksLeft: 3 }] }));
    const e = state.empires[P]!;
    const used = e.quadrants - getFreeQuadrants(e);
    expect(reasonOf(state, set({ quadrants: used - 1 }))).toBe('NO_FREE_QUADRANTS');
    expect(reasonOf(state, set({ quadrants: used }))).toBeUndefined();
    // mehr Einrichtungen als Platz
    expect(reasonOf(state, set({ buildings: { spaceport: e.quadrants } }))).toBe('NO_FREE_QUADRANTS');
    // zusammen mit mehr Quadranten geht es
    expect(reasonOf(state, set({ quadrants: e.quadrants * 2, buildings: { spaceport: e.quadrants } }))).toBeUndefined();
  });

  it('applyAdminAction wirft bei ungültiger Aktion', () => {
    expect(() => applyAdminAction(newGame(), set({ quadrants: -5 }))).toThrow(/INVALID_VALUE/);
  });
});

describe('Admin: Zuschläge (deltas)', () => {
  const add = (deltas: AdminEmpireChanges, changes: AdminEmpireChanges = {}, targetId = P): AdminAction => ({
    type: 'ADMIN_SET_EMPIRE',
    targetId,
    changes,
    deltas,
  });

  it('rechnet mit den Werten beim Anwenden, auch zusammen mit gesetzten Werten', () => {
    const state = newGame();
    const e = state.empires[P]!;
    const ship = shipOf('terran');
    const next = applyAdminAction(state, add({ quadrants: 1000, credits: -500, buildings: { dock: 2 }, ships: { [ship]: 3 } }, { titanium: 7 }));
    const n = next.empires[P]!;
    expect(n.quadrants).toBe(e.quadrants + 1000);
    expect(n.resources).toEqual({ credits: e.resources.credits - 500, titanium: 7 });
    expect(n.buildings.dock).toBe(e.buildings.dock + 2);
    expect(n.ships[ship]).toBe(3);
    // Ereignis mit aufgelösten absoluten Werten
    expect(next.events.at(-1)).toMatchObject({
      type: 'ADMIN_ADJUSTED',
      changes: { quadrants: e.quadrants + 1000, credits: e.resources.credits - 500, titanium: 7 },
    });
  });

  it('ein Tick zwischen Senden und Anwenden verfälscht den Zuschlag nicht', () => {
    const state = updateEmpire(newGame(), P, (e) => ({ ...e, resources: { ...e.resources, credits: 1234 } }));
    expect(resolveAdminChanges(state.empires[P]!, add({ credits: 100 })).credits).toBe(1334);
  });

  it('Ergebnis muss gültig sein; Zuschläge ganzzahlig; Feld nicht zugleich setzen und ändern', () => {
    const state = newGame();
    const e = state.empires[P]!;
    expect(reasonOf(state, add({ credits: -(e.resources.credits + 1) }))).toBe('INVALID_VALUE');
    expect(reasonOf(state, add({ credits: -e.resources.credits }))).toBeUndefined();
    expect(reasonOf(state, add({ quadrants: -e.quadrants }))).toBe('INVALID_VALUE');
    expect(reasonOf(state, add({ titanium: 0.5 }))).toBe('INVALID_VALUE');
    expect(reasonOf(state, add({ titanium: ADMIN_MAX_VALUE + 1 }))).toBe('INVALID_VALUE');
    expect(reasonOf(state, add({ credits: 5 }, { credits: 5 }))).toBe('INVALID_VALUE');
    expect(reasonOf(state, add({ buildings: { dock: 1 } }, { buildings: { dock: 1 } }))).toBe('INVALID_VALUE');
    expect(reasonOf(state, add({ buildings: { castle: 1 } as never }))).toBe('UNKNOWN_BUILDING');
    expect(reasonOf(state, add({ buildings: { toString: 1 } as never }))).toBe('UNKNOWN_BUILDING');
    expect(reasonOf(state, add({ ships: { [shipOf('collective')]: 1 } }))).toBe('WRONG_RACE');
    expect(reasonOf(state, add({ buildings: { spaceport: e.quadrants * 10 } }))).toBe('NO_FREE_QUADRANTS');
    expect(reasonOf(state, add({}))).toBe('NO_CHANGES');
  });
});

describe('Admin: Feldänderungen für das Protokoll', () => {
  it('alter und neuer Wert nur der Felder, die sich ändern', () => {
    const state = newGame();
    const e = state.empires[P]!;
    const ship = shipOf('terran');
    const action: AdminAction = {
      type: 'ADMIN_SET_EMPIRE',
      targetId: P,
      changes: { credits: e.resources.credits, buildings: { spaceport: e.buildings.spaceport + 1 } },
      deltas: { quadrants: 1000, ships: { [ship]: 2 } },
    };
    expect(adminFieldChanges(state, action)).toEqual([
      { field: 'quadrants', before: e.quadrants, after: e.quadrants + 1000 },
      { field: 'building', id: 'spaceport', before: e.buildings.spaceport, after: e.buildings.spaceport + 1 },
      { field: 'ship', id: ship, before: 0, after: 2 },
    ]);
    expect(adminFieldChanges(state, { ...action, targetId: 'nope' })).toEqual([]);
  });
});

describe('Admin: Übersicht', () => {
  it('alle Imperien mit Werten, nach Punkten absteigend', () => {
    let state = newGame();
    state = applyAdminAction(state, set({ quadrants: 5000 }, Q));
    const view = getAdminView(state);
    expect(view.tick).toBe(state.tick);
    expect(view.empires.map((e) => e.id)).toEqual([Q, P]);
    const cap = view.empires[0]!;
    expect(cap).toMatchObject({ name: 'Cap', race: 'collective', isAI: false, quadrants: 5000, shipsAway: 0 });
    expect(cap.freeQuadrants).toBe(getFreeQuadrants(state.empires[Q]!));
    expect(cap.points).toBeGreaterThan(view.empires[1]!.points);
  });

  it('ist eine Kopie: Änderungen daran wirken nicht auf den State', () => {
    const state = newGame();
    const view = getAdminView(state);
    view.empires[0]!.resources.credits = -1;
    view.empires[0]!.buildings.dock = 99;
    expect(Object.values(state.empires).some((e) => e.resources.credits === -1 || e.buildings.dock === 99)).toBe(false);
  });
});
