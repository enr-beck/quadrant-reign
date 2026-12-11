import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/actions';
import { SHIP_OVERCAPACITY_DECAY_RATE } from '../src/constants';
import { getShipCapacity, getShipExcess, getUsedCapacity } from '../src/modifiers';
import { decayOverCapacity, distributeLosses, getDecayCount } from '../src/overcapacity';
import { createRng } from '../src/rng';
import { countShips } from '../src/ships';
import { advanceTick } from '../src/tick';
import type { Empire, GameEvent, GameState, ShipCounts } from '../src/types';
import { deepFreeze, makeEmpire, testGame } from './helpers';

const A = 'empire-01';

/** Imperium mit genau `over` Schiffen über der Kapazität (alle als Patrouillenjäger daheim). */
function overCapacity(over: number, patch: Partial<Empire> = {}): Empire {
  const base = makeEmpire('terran', { ships: {}, ...patch });
  const free = getShipCapacity(base) - getUsedCapacity(base);
  return { ...base, ships: { ...base.ships, terranPatrolFighter: (base.ships.terranPatrolFighter ?? 0) + free + over } };
}

function decayEvents(state: GameState): GameEvent[] {
  return state.events.filter((e) => e.type === 'SHIPS_DECAYED');
}

describe('Verfall über der Kapazität: Anzahl (Phase 77)', () => {
  it('nichts ohne Überschuss oder ohne Heimatschiffe', () => {
    expect(getDecayCount(0, 100)).toBe(0);
    expect(getDecayCount(-5, 100)).toBe(0);
    expect(getDecayCount(50, 0)).toBe(0);
  });

  it('10 % des Überschusses, aufgerundet, mindestens 1, höchstens die Heimatschiffe', () => {
    expect(SHIP_OVERCAPACITY_DECAY_RATE).toBe(0.1);
    expect(getDecayCount(1, 100)).toBe(1);
    expect(getDecayCount(9, 100)).toBe(1);
    expect(getDecayCount(10, 100)).toBe(1);
    expect(getDecayCount(11, 100)).toBe(2);
    // 30 × 0,1 ist im Gleitkomma 3,0000000000000004 – darf nicht auf 4 aufrunden
    expect(getDecayCount(30, 100)).toBe(3);
    expect(getDecayCount(500, 20)).toBe(20);
  });
});

describe('Verfall über der Kapazität: Verteilung', () => {
  it('Summe ist genau die Zahl der Verluste, kein Typ verliert mehr, als er hat', () => {
    const ships: ShipCounts = { terranPatrolFighter: 7, terranLineCruiser: 3, terranNightjar: 5 };
    for (let seed = 1; seed <= 50; seed++) {
      for (const total of [1, 2, 4, 9, 14]) {
        const { losses } = distributeLosses(ships, total, createRng(seed));
        expect(countShips(losses)).toBe(total);
        for (const [id, n] of Object.entries(losses)) expect(n).toBeLessThanOrEqual(ships[id as keyof ShipCounts]!);
      }
    }
  });

  it('anteilig je Typ: glatte Anteile ohne Zufall, Spionageschiffe verfallen mit', () => {
    const rng = createRng(7);
    const result = distributeLosses({ terranPatrolFighter: 60, terranNightjar: 40 }, 10, rng);
    expect(result.losses).toEqual({ terranPatrolFighter: 6, terranNightjar: 4 });
    expect(result.rng).toBe(rng);
  });

  it('Bruchteile gehen per PRNG an je einen Typ mehr (deterministisch)', () => {
    const ships: ShipCounts = { terranPatrolFighter: 1, terranEscortFrigate: 1, terranLineCruiser: 1 };
    const a = distributeLosses(ships, 2, createRng(3));
    const b = distributeLosses(ships, 2, createRng(3));
    expect(a).toEqual(b);
    expect(Object.values(a.losses).every((n) => n === 1)).toBe(true);
    expect(a.rng).not.toBe(createRng(3));
  });

  it('alle Heimatschiffe gehen verloren, wenn der Verlust sie übersteigt', () => {
    const ships: ShipCounts = { terranPatrolFighter: 2, terranNightjar: 1 };
    expect(distributeLosses(ships, 5, createRng(1)).losses).toEqual(ships);
  });
});

describe('Verfall über der Kapazität: Imperium', () => {
  it('kein Verfall bei voller Kapazität', () => {
    const e = overCapacity(0);
    expect(getShipExcess(e)).toBe(0);
    const result = decayOverCapacity(e, createRng(1));
    expect(result.empire).toBe(e);
    expect(result.losses).toEqual({});
  });

  it('Flotten unterwegs und Bauschleife zählen zum Überschuss, verfallen aber nicht', () => {
    const base = overCapacity(0);
    const fleet = { id: 1, targetId: 'empire-02', ships: { terranLineCruiser: 30 }, phase: 'outbound' as const, ticksLeft: 3 };
    const queue = [{ shipType: 'terranBattlecruiser' as const, count: 20, ticksLeft: 4 }];
    const e: Empire = { ...base, fleets: [fleet], shipQueue: queue as Empire['shipQueue'] };
    expect(getShipExcess(e)).toBe(50);
    const result = decayOverCapacity(e, createRng(1));
    expect(result.excess).toBe(50);
    expect(result.losses).toEqual({ terranPatrolFighter: 5 });
    expect(result.empire.fleets).toEqual(e.fleets);
    expect(result.empire.shipQueue).toEqual(e.shipQueue);
  });

  it('keine Heimatschiffe: kein Verlust, obwohl Flotten über der Kapazität liegen', () => {
    const base = makeEmpire('terran', { ships: {} });
    const cap = getShipCapacity(base);
    const fleet = { id: 1, targetId: 'empire-02', ships: { terranPatrolFighter: cap + 10 }, phase: 'returning' as const, ticksLeft: 2 };
    const result = decayOverCapacity({ ...base, fleets: [fleet] }, createRng(1));
    expect(result.excess).toBe(10);
    expect(result.losses).toEqual({});
  });
});

describe('Verfall über der Kapazität im Tick', () => {
  it('nach dem Abriss von Docks verfallen Heimatschiffe und es gibt ein Ereignis', () => {
    let s = testGame({ empires: { [A]: { buildings: { ...makeEmpire().buildings, dock: 5 } } } });
    const docked = s.empires[A]!;
    s = testGame({ empires: { [A]: overCapacity(0, { buildings: docked.buildings, quadrants: docked.quadrants }) } });
    expect(getShipExcess(s.empires[A]!)).toBe(0);
    s = applyAction(s, { type: 'DEMOLISH', empireId: A, building: 'dock', count: 5 });
    const excess = getShipExcess(s.empires[A]!);
    expect(excess).toBeGreaterThan(0);
    const before = countShips(s.empires[A]!.ships);
    const next = advanceTick(s);
    const lost = before - countShips(next.empires[A]!.ships);
    expect(lost).toBe(getDecayCount(excess, before));
    const events = decayEvents(next);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ empireId: A, type: 'SHIPS_DECAYED', excess, ships: { terranPatrolFighter: lost } });
  });

  it('nach dem Verlust von Quadranten (z. B. durch Eroberung) gilt der Verfall ebenso', () => {
    let s = testGame({ empires: { [A]: overCapacity(0) } });
    s = { ...s, empires: { ...s.empires, [A]: { ...s.empires[A]!, quadrants: s.empires[A]!.quadrants - 3 } } };
    const excess = getShipExcess(s.empires[A]!);
    expect(excess).toBeGreaterThan(0);
    const next = advanceTick(s);
    expect(decayEvents(next)).toHaveLength(1);
  });

  it('der Überschuss schrumpft Tick für Tick bis zur Kapazität', () => {
    let s = testGame({ empires: { [A]: overCapacity(40) } });
    let ticks = 0;
    while (getShipExcess(s.empires[A]!) > 0 && ticks < 200) {
      s = advanceTick(s);
      ticks++;
    }
    expect(getShipExcess(s.empires[A]!)).toBe(0);
    // 40 → 36 → 32 → 28 → 25 → 22 → 19 → 17 → 15 → 13 → 11 → 9 → … je mindestens 1
    expect(ticks).toBeGreaterThan(10);
    expect(ticks).toBeLessThan(40);
  });

  it('ohne Überschuss bleibt der PRNG unberührt und es gibt kein Ereignis', () => {
    const s = testGame({ empires: { [A]: overCapacity(0) } });
    const next = advanceTick(s);
    expect(decayEvents(next)).toHaveLength(0);
    expect(countShips(next.empires[A]!.ships)).toBe(countShips(s.empires[A]!.ships));
  });

  it('gleicher Seed → gleiches Ergebnis; Eingabe wird nicht verändert', () => {
    const ships: ShipCounts = { terranPatrolFighter: 1, terranLineCruiser: 1, terranNightjar: 1 };
    const base = makeEmpire('terran', { ships: {} });
    const cap = getShipCapacity(base);
    const e = { ...base, ships: { ...ships, terranEscortFrigate: cap - 3 + 25 } };
    const s = deepFreeze(testGame({ seed: 11, empires: { [A]: e } }));
    const a = advanceTick(s);
    const b = advanceTick(s);
    expect(a.empires[A]!.ships).toEqual(b.empires[A]!.ships);
    expect(a.rng).toBe(b.rng);
    expect(decayEvents(a)).toEqual(decayEvents(b));
  });
});
