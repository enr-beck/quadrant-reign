import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/actions';
import { BUILDINGS, QUEUE_MAX_ENTRIES, RACES, RESEARCH, STANDARD_BUILD_TICKS } from '../src/constants';
import { getAnnexCost, getCreditsPerTick, getFreeQuadrants, getShipCapacity, getUsedCapacity } from '../src/modifiers';
import { getQueueTimes, getResearchQueueLevels, moveInQueue, queueOf } from '../src/queues';
import { getResearchCost, getResearchDuration } from '../src/research';
import { migrateState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import { REASONS } from '../src/reasons';
import type { Empire, GameState, PlayerAction, QueuedOrder } from '../src/types';
import { deepFreeze, reasonOf, testGame } from './helpers';

const P = 'empire-01';
/** Bau- und Kaufzeit der Terraner (Rassenbonus). */
const TERRAN_BUILD_TICKS = STANDARD_BUILD_TICKS + RACES.terran.modifiers.buildingTicks;

const newGame = (): GameState => testGame();

function withEmpire(state: GameState, change: (e: Empire) => Partial<Empire>): GameState {
  return updateEmpire(state, P, (e) => ({ ...e, ...change(e) }));
}

const rich = (state: GameState) => withEmpire(state, () => ({ resources: { credits: 100_000_000, titanium: 10_000_000, nexium: 0 } }));
const broke = (state: GameState) => withEmpire(state, () => ({ resources: { credits: 0, titanium: 0, nexium: 0 } }));

function add(state: GameState, order: QueuedOrder): GameState {
  return applyAction(state, { type: 'QUEUE_ADD', empireId: P, order });
}

const queueAdd = (order: QueuedOrder): PlayerAction => ({ type: 'QUEUE_ADD', empireId: P, order });
const empire = (state: GameState) => state.empires[P]!;

describe('Warteschlangen – Einreihen', () => {
  it('reiht ein, ohne zu bezahlen; Einträge bekommen fortlaufende IDs', () => {
    const before = newGame();
    let s = add(before, { kind: 'building', building: 'dock', count: 3 });
    s = add(s, { kind: 'annex', count: 5 });
    s = add(s, { kind: 'building', building: 'spaceport', count: 1 });
    expect(empire(s).resources).toEqual(empire(before).resources);
    expect(queueOf(empire(s), 'building')).toEqual([
      { kind: 'building', building: 'dock', count: 3, id: 1 },
      { kind: 'building', building: 'spaceport', count: 1, id: 3 },
    ]);
    expect(queueOf(empire(s), 'annex')).toEqual([{ kind: 'annex', count: 5, id: 2 }]);
    expect(empire(s).nextQueueEntryId).toBe(4);
  });

  it('zu wenig Ressourcen oder Platz verhindern das Einreihen nicht', () => {
    const s = withEmpire(broke(newGame()), (e) => ({ quadrants: e.quadrants }));
    expect(reasonOf(s, queueAdd({ kind: 'building', building: 'dock', count: getFreeQuadrants(empire(s)) + 50 }))).toBeUndefined();
    expect(reasonOf(s, queueAdd({ kind: 'annex', count: 1000 }))).toBeUndefined();
    expect(reasonOf(s, queueAdd({ kind: 'ship', shipType: 'terranEscortFrigate', count: 1_000_000 }))).toBeUndefined();
  });

  it.each([0, -2, 1.5, Number.NaN, 2 ** 60])('lehnt Anzahl %s ab', (count) => {
    const s = newGame();
    expect(reasonOf(s, queueAdd({ kind: 'building', building: 'dock', count }))).toBe(REASONS.INVALID_COUNT);
    expect(reasonOf(s, queueAdd({ kind: 'annex', count }))).toBe(REASONS.INVALID_COUNT);
    expect(reasonOf(s, queueAdd({ kind: 'ship', shipType: 'terranEscortFrigate', count }))).toBe(REASONS.INVALID_COUNT);
  });

  it('lehnt unbekannte IDs, fremde Rassen und unbekannte Arten ab', () => {
    const s = newGame();
    expect(reasonOf(s, queueAdd({ kind: 'building', building: 'toString' as never, count: 1 }))).toBe(REASONS.UNKNOWN_BUILDING);
    expect(reasonOf(s, queueAdd({ kind: 'ship', shipType: 'nope' as never, count: 1 }))).toBe(REASONS.UNKNOWN_SHIP_TYPE);
    expect(reasonOf(s, queueAdd({ kind: 'ship', shipType: 'drakonidRaider' as never, count: 1 }))).toMatch(/UNKNOWN_SHIP_TYPE|WRONG_RACE/);
    expect(reasonOf(s, queueAdd({ kind: 'research', research: 'nope' as never }))).toBe(REASONS.UNKNOWN_RESEARCH);
    expect(reasonOf(s, queueAdd({ kind: 'nuke' } as never))).toBe(REASONS.UNKNOWN_QUEUE_ORDER);
  });

  it(`höchstens ${QUEUE_MAX_ENTRIES} Einträge je Warteschlange; die anderen Warteschlangen sind unabhängig`, () => {
    let s = newGame();
    for (let i = 0; i < QUEUE_MAX_ENTRIES; i++) s = add(s, { kind: 'annex', count: 1 });
    expect(reasonOf(s, queueAdd({ kind: 'annex', count: 1 }))).toBe(REASONS.QUEUE_FULL);
    expect(reasonOf(s, queueAdd({ kind: 'building', building: 'dock', count: 1 }))).toBeUndefined();
    s = applyAction(s, { type: 'QUEUE_REMOVE', empireId: P, entryId: queueOf(empire(s), 'annex')[0]!.id });
    expect(reasonOf(s, queueAdd({ kind: 'annex', count: 1 }))).toBeUndefined();
  });

  it('Forschung: Höchststufe und Voraussetzungen zählen mit laufender und eingereihter Forschung', () => {
    const max = RESEARCH.defenseBelt.maxLevel;
    let s = withEmpire(newGame(), (e) => ({
      research: { ...e.research, defenseBelt: max - 2 },
      activeResearch: { research: 'defenseBelt', ticksLeft: 3 },
    }));
    // laufend: max−1; eine Stufe passt noch
    s = add(s, { kind: 'research', research: 'defenseBelt' });
    expect(reasonOf(s, queueAdd({ kind: 'research', research: 'defenseBelt' }))).toBe(REASONS.RESEARCH_MAX_LEVEL);

    // Schilde brauchen Verteidigungsgürtel 2: erst nach zwei eingereihten Stufen erlaubt
    let t = newGame();
    expect(reasonOf(t, queueAdd({ kind: 'research', research: 'reinforcedShields' }))).toBe(REASONS.RESEARCH_LOCKED);
    t = add(t, { kind: 'research', research: 'defenseBelt' });
    expect(reasonOf(t, queueAdd({ kind: 'research', research: 'reinforcedShields' }))).toBe(REASONS.RESEARCH_LOCKED);
    t = add(t, { kind: 'research', research: 'defenseBelt' });
    t = add(t, { kind: 'research', research: 'reinforcedShields' });
    expect(getResearchQueueLevels(empire(t))).toEqual([1, 2, 1]);
  });
});

describe('Warteschlangen – Entfernen und Verschieben', () => {
  function threeBuildings() {
    let s = newGame();
    s = add(s, { kind: 'building', building: 'dock', count: 1 });
    s = add(s, { kind: 'building', building: 'spaceport', count: 2 });
    s = add(s, { kind: 'building', building: 'titaniumMine', count: 3 });
    return s;
  }
  const order = (s: GameState) => queueOf(empire(s), 'building').map((e) => (e.kind === 'building' ? e.building : null));

  it('entfernt einen Eintrag per ID', () => {
    const s = applyAction(threeBuildings(), { type: 'QUEUE_REMOVE', empireId: P, entryId: 2 });
    expect(order(s)).toEqual(['dock', 'titaniumMine']);
    expect(reasonOf(s, { type: 'QUEUE_REMOVE', empireId: P, entryId: 2 })).toBe(REASONS.QUEUE_ENTRY_NOT_FOUND);
  });

  it('verschiebt nach oben und unten, nicht über die Enden hinaus', () => {
    let s = threeBuildings();
    s = applyAction(s, { type: 'QUEUE_MOVE', empireId: P, entryId: 3, direction: 'up' });
    expect(order(s)).toEqual(['dock', 'titaniumMine', 'spaceport']);
    s = applyAction(s, { type: 'QUEUE_MOVE', empireId: P, entryId: 1, direction: 'down' });
    expect(order(s)).toEqual(['titaniumMine', 'dock', 'spaceport']);
    expect(reasonOf(s, { type: 'QUEUE_MOVE', empireId: P, entryId: 3, direction: 'up' })).toBe(REASONS.QUEUE_CANNOT_MOVE);
    expect(reasonOf(s, { type: 'QUEUE_MOVE', empireId: P, entryId: 2, direction: 'down' })).toBe(REASONS.QUEUE_CANNOT_MOVE);
    expect(reasonOf(s, { type: 'QUEUE_MOVE', empireId: P, entryId: 2, direction: 'left' as never })).toBe(REASONS.QUEUE_CANNOT_MOVE);
    expect(reasonOf(s, { type: 'QUEUE_MOVE', empireId: P, entryId: 99, direction: 'up' })).toBe(REASONS.QUEUE_ENTRY_NOT_FOUND);
  });

  it('ändert den eingehenden Zustand nicht', () => {
    const s = deepFreeze(threeBuildings());
    expect(() => applyAction(s, { type: 'QUEUE_MOVE', empireId: P, entryId: 1, direction: 'down' })).not.toThrow();
    expect(() => applyAction(s, { type: 'QUEUE_REMOVE', empireId: P, entryId: 1 })).not.toThrow();
    expect(() => advanceTick(rich(s))).not.toThrow();
  });
});

describe('Warteschlangen – Abarbeiten im Tick', () => {
  it('startet bezahlbare Einträge der Reihe nach, auch mehrere in einem Tick', () => {
    let s = rich(newGame());
    s = add(s, { kind: 'building', building: 'dock', count: 2 });
    s = add(s, { kind: 'building', building: 'spaceport', count: 1 });
    const credits = empire(s).resources.credits;
    const next = advanceTick(s);
    expect(queueOf(empire(next), 'building')).toEqual([]);
    expect(empire(next).buildQueue.map((o) => [o.building, o.count, o.ticksLeft])).toEqual([
      ['dock', 2, TERRAN_BUILD_TICKS],
      ['spaceport', 1, TERRAN_BUILD_TICKS],
    ]);
    const paid = 2 * BUILDINGS.dock.costCredits + BUILDINGS.spaceport.costCredits;
    expect(empire(next).resources.credits).toBe(credits + getCreditsPerTick(empire(s)) - paid);
    const started = next.events.filter((e) => e.type === 'QUEUE_STARTED');
    expect(started.map((e) => e.type === 'QUEUE_STARTED' && e.order)).toEqual([
      { kind: 'building', building: 'dock', count: 2 },
      { kind: 'building', building: 'spaceport', count: 1 },
    ]);
    expect(started.every((e) => e.tick === next.tick && e.empireId === P)).toBe(true);
  });

  it('strikt der Reihe nach: ein teurer erster Eintrag hält die billigen dahinter auf', () => {
    let s = broke(newGame());
    const income = getCreditsPerTick(empire(s));
    // Kostet mehr als ein Tick Produktion, der zweite Eintrag wäre bezahlbar
    const expensive = Math.ceil((3 * income) / BUILDINGS.dock.costCredits);
    s = withEmpire(s, (e) => ({ quadrants: e.quadrants + expensive + 10, resources: { credits: 0, titanium: 1_000_000, nexium: 0 } }));
    s = add(s, { kind: 'building', building: 'dock', count: expensive });
    s = add(s, { kind: 'building', building: 'titaniumMine', count: 1 });
    let next = advanceTick(s);
    expect(queueOf(empire(next), 'building')).toHaveLength(2);
    expect(empire(next).buildQueue).toEqual([]);
    expect(next.events.some((e) => e.type === 'QUEUE_DROPPED')).toBe(false);
    // Genug Credits: beide starten
    next = advanceTick(rich(next));
    expect(queueOf(empire(next), 'building')).toEqual([]);
    expect(empire(next).buildQueue.map((o) => o.building)).toEqual(['dock', 'titaniumMine']);
  });

  it('Quadranten-Eintrag startet einen Kauf; die Einrichtung wartet, bis die Quadranten angekommen sind', () => {
    let s = rich(newGame());
    const free = getFreeQuadrants(empire(s));
    s = add(s, { kind: 'building', building: 'titaniumMine', count: free + 5 });
    s = add(s, { kind: 'annex', count: 5 });
    const quadrants = empire(s).quadrants;
    const cost = getAnnexCost(empire(s), 5);
    let next = advanceTick(s);
    expect(empire(next).quadrants).toBe(quadrants);
    expect(empire(next).annexQueue).toEqual([{ count: 5, ticksLeft: TERRAN_BUILD_TICKS }]);
    expect(queueOf(empire(next), 'building')).toHaveLength(1);
    expect(next.events.find((e) => e.type === 'QUADRANTS_ANNEXED')).toMatchObject({ count: 5, cost });
    expect(next.events.filter((e) => e.type === 'QUEUE_STARTED')).toHaveLength(0);
    for (let i = 0; i < TERRAN_BUILD_TICKS; i++) next = advanceTick(next);
    // Ankunft vor den Warteschlangen: die Einrichtungen starten im selben Tick
    expect(empire(next).quadrants).toBe(quadrants + 5);
    expect(queueOf(empire(next), 'building')).toHaveLength(0);
    expect(empire(next).buildQueue.map((o) => [o.building, o.count])).toEqual([['titaniumMine', free + 5]]);
  });

  it('ohne freie Quadranten wartet der Bau-Eintrag', () => {
    let s = rich(newGame());
    s = add(s, { kind: 'building', building: 'dock', count: getFreeQuadrants(empire(s)) + 1 });
    const next = advanceTick(s);
    expect(queueOf(empire(next), 'building')).toHaveLength(1);
  });

  it('Schiffe warten auf Kapazität', () => {
    let s = rich(newGame());
    const room = getShipCapacity(empire(s)) - getUsedCapacity(empire(s));
    s = add(s, { kind: 'ship', shipType: 'terranEscortFrigate', count: room + 1 });
    s = add(s, { kind: 'ship', shipType: 'terranEscortFrigate', count: 1 });
    let next = advanceTick(s);
    expect(queueOf(empire(next), 'ship')).toHaveLength(2);
    next = withEmpire(next, (e) => ({ buildings: { ...e.buildings, dock: e.buildings.dock + 100 } }));
    next = advanceTick(next);
    expect(queueOf(empire(next), 'ship')).toEqual([]);
    expect(empire(next).shipQueue.reduce((n, o) => n + o.count, 0)).toBe(room + 2);
  });

  it('Forschung: wartet auf die laufende und startet im Tick ihrer Fertigstellung', () => {
    let s = rich(newGame());
    s = withEmpire(s, () => ({ activeResearch: { research: 'weaponTech', ticksLeft: 2 } }));
    s = add(s, { kind: 'research', research: 'deepDrilling' });
    s = advanceTick(s);
    expect(empire(s).activeResearch).toEqual({ research: 'weaponTech', ticksLeft: 1 });
    expect(queueOf(empire(s), 'research')).toHaveLength(1);
    const credits = empire(s).resources.credits;
    const cost = getResearchCost(empire(s), 'deepDrilling');
    s = advanceTick(s);
    expect(empire(s).research.weaponTech).toBe(1);
    expect(empire(s).activeResearch?.research).toBe('deepDrilling');
    expect(queueOf(empire(s), 'research')).toEqual([]);
    expect(empire(s).resources.credits).toBe(credits + getCreditsPerTick(empire(s)) - cost);
  });

  it('verwirft eine Forschung, deren Voraussetzung nicht mehr geplant ist, und macht mit der nächsten weiter', () => {
    let s = rich(newGame());
    s = withEmpire(s, (e) => ({ research: { ...e.research, defenseBelt: 1 } }));
    s = add(s, { kind: 'research', research: 'defenseBelt' });
    s = add(s, { kind: 'research', research: 'reinforcedShields' });
    s = add(s, { kind: 'research', research: 'weaponTech' });
    s = applyAction(s, { type: 'QUEUE_REMOVE', empireId: P, entryId: queueOf(empire(s), 'research')[0]!.id });
    const next = advanceTick(s);
    expect(next.events.find((e) => e.type === 'QUEUE_DROPPED')).toMatchObject({
      order: { kind: 'research', research: 'reinforcedShields' },
      reason: REASONS.RESEARCH_LOCKED,
    });
    expect(empire(next).activeResearch?.research).toBe('weaponTech');
    expect(queueOf(empire(next), 'research')).toEqual([]);
  });

  it('gleicher Ablauf, gleicher Zustand (deterministisch) und JSON-fest', () => {
    const run = () => {
      let s = rich(newGame());
      s = add(s, { kind: 'annex', count: 3 });
      s = add(s, { kind: 'building', building: 'dock', count: 2 });
      s = add(s, { kind: 'research', research: 'weaponTech' });
      for (let i = 0; i < 3; i++) s = advanceTick(s);
      return s;
    };
    const a = run();
    expect(a).toEqual(run());
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
  });
});

describe('Warteschlangen – Dauer der Forschung (0.90.3)', () => {
  /** Tick, in dem jede Forschung fertig wurde (Ereignis RESEARCH_COMPLETED), in Reihenfolge */
  function completionTicks(state: GameState, count: number): number[] {
    const done: number[] = [];
    let s = state;
    for (let i = 0; i < 500 && done.length < count; i++) {
      const before = s.nextEventId;
      s = advanceTick(s);
      const fresh = s.events.filter((e) => e.id >= before && e.empireId === P && e.type === 'RESEARCH_COMPLETED');
      done.push(...fresh.map(() => s.tick - state.tick));
    }
    return done;
  }

  it('ohne laufende Forschung: erster Eintrag startet am Ende des nächsten Ticks, die Vorhersage trifft den echten Ablauf', () => {
    let s = rich(newGame());
    s = add(s, { kind: 'research', research: 'economicDevelopment' });
    s = add(s, { kind: 'research', research: 'economicDevelopment' });
    s = add(s, { kind: 'research', research: 'weaponTech' });
    const times = getQueueTimes(empire(s), 'research');
    const d = getResearchDuration(empire(s), 'economicDevelopment');
    expect(times.map((t) => t.duration)).toEqual([d, d, getResearchDuration(empire(s), 'weaponTech')]);
    expect(times[0]!.finishIn).toBe(1 + d);
    expect(completionTicks(s, 3)).toEqual(times.map((t) => t.finishIn));
  });

  it('mit laufender Forschung: Einträge beginnen nach deren Restzeit', () => {
    let s = rich(newGame());
    s = applyAction(s, { type: 'START_RESEARCH', empireId: P, research: 'economicDevelopment' });
    s = advanceTick(s);
    s = add(s, { kind: 'research', research: 'weaponTech' });
    s = add(s, { kind: 'research', research: 'defenseBelt' });
    const left = empire(s).activeResearch!.ticksLeft;
    const times = getQueueTimes(empire(s), 'research');
    expect(times[0]!.finishIn).toBe(left + times[0]!.duration);
    expect(times[1]!.finishIn).toBe(times[0]!.finishIn + times[1]!.duration);
    // laufende Forschung zuerst, danach die beiden Einträge genau zur Vorhersage
    expect(completionTicks(s, 3)).toEqual([left, ...times.map((t) => t.finishIn)]);
  });

  it('leere Warteschlange: keine Zeiten', () => {
    expect(getQueueTimes(empire(newGame()), 'research')).toEqual([]);
  });
});

describe('Warteschlangen – Dauer von Gebäuden, Schiffen und Quadranten (0.97.1)', () => {
  /** Tick ab jetzt, in dem das erste Ereignis des Typs kam */
  function firstTick(state: GameState, type: string, limit = 40): number | null {
    let s = state;
    for (let i = 1; i <= limit; i++) {
      const before = s.nextEventId;
      s = advanceTick(s);
      if (s.events.some((e) => e.id >= before && e.empireId === P && e.type === type)) return i;
    }
    return null;
  }

  it('parallele Arten: frühestes Ende = nächster Tick + Dauer, trifft den echten Ablauf', () => {
    let s = rich(newGame());
    s = add(s, { kind: 'annex', count: 2 });
    s = add(s, { kind: 'building', building: 'dock', count: 1 });
    s = add(s, { kind: 'building', building: 'dock', count: 1 });
    const annex = getQueueTimes(empire(s), 'annex');
    const buildings = getQueueTimes(empire(s), 'building');
    expect(annex).toEqual([{ duration: TERRAN_BUILD_TICKS, finishIn: 1 + TERRAN_BUILD_TICKS }]);
    // parallel: beide Docks haben dasselbe früheste Ende, nicht kumuliert
    expect(buildings.map((t) => t.finishIn)).toEqual([1 + buildings[0]!.duration, 1 + buildings[0]!.duration]);
    expect(firstTick(s, 'QUADRANTS_ARRIVED')).toBe(annex[0]!.finishIn);
    expect(firstTick(s, 'BUILDING_COMPLETED')).toBe(buildings[0]!.finishIn);
  });

  it('Schiffe: Dauer unabhängig von der Anzahl, Ende wie vorhergesagt', () => {
    let s = rich(newGame());
    s = withEmpire(s, (e) => ({ buildings: { ...e.buildings, dock: 50 }, quadrants: e.quadrants + 100 }));
    s = add(s, { kind: 'ship', shipType: 'terranPatrolFighter', count: 5 });
    const [time] = getQueueTimes(empire(s), 'ship');
    expect(time!.finishIn).toBe(1 + time!.duration);
    expect(firstTick(s, 'SHIPS_COMPLETED')).toBe(time!.finishIn);
  });
});

describe('Gemeinsame Warteschlange (Phase 126)', () => {
  const kinds = (s: GameState) => empire(s).queue.map((e) => e.kind);
  /** Einrichtung, Quadranten, Schiff… in einer Liste; IDs 1, 2, 3 */
  function mixed(): GameState {
    let s = newGame();
    s = add(s, { kind: 'building', building: 'dock', count: 1 });
    s = add(s, { kind: 'annex', count: 1 });
    s = add(s, { kind: 'building', building: 'spaceport', count: 1 });
    return s;
  }

  it('alle Arten stehen in einer Liste in der Reihenfolge des Einreihens', () => {
    expect(kinds(mixed())).toEqual(['building', 'annex', 'building']);
    expect(queueOf(empire(mixed()), 'building').map((e) => e.id)).toEqual([1, 3]);
  });

  it('verschiebt in der ganzen Liste, am nächsten derselben Art vorbei oder ganz nach vorn', () => {
    let s = applyAction(mixed(), { type: 'QUEUE_MOVE', empireId: P, entryId: 3, direction: 'up' });
    expect(empire(s).queue.map((e) => e.id)).toEqual([1, 3, 2]);
    s = applyAction(mixed(), { type: 'QUEUE_MOVE', empireId: P, entryId: 3, direction: 'up', sameKind: true });
    expect(empire(s).queue.map((e) => e.id)).toEqual([3, 2, 1]);
    s = applyAction(mixed(), { type: 'QUEUE_MOVE', empireId: P, entryId: 3, direction: 'top' });
    expect(empire(s).queue.map((e) => e.id)).toEqual([3, 1, 2]);
    expect(reasonOf(mixed(), { type: 'QUEUE_MOVE', empireId: P, entryId: 2, direction: 'down', sameKind: true })).toBe(REASONS.QUEUE_CANNOT_MOVE);
    expect(reasonOf(mixed(), { type: 'QUEUE_MOVE', empireId: P, entryId: 1, direction: 'top' })).toBe(REASONS.QUEUE_CANNOT_MOVE);
  });

  describe('Ziehen an eine Position (direction to)', () => {
    const ids = (s: GameState) => empire(s).queue.map((e) => e.id);
    const moveTo = (entryId: number, index: number, sameKind = false): PlayerAction => ({
      type: 'QUEUE_MOVE', empireId: P, entryId, direction: 'to', index, ...(sameKind ? { sameKind: true } : {}),
    });
    /** building 1, annex 2, building 3, annex 4, building 5 */
    function five(): GameState {
      let s = mixed();
      s = add(s, { kind: 'annex', count: 2 });
      s = add(s, { kind: 'building', building: 'dock', count: 2 });
      return s;
    }

    it('verschiebt in der ganzen Liste nach unten und nach oben in einem Zug', () => {
      expect(ids(applyAction(five(), moveTo(1, 3)))).toEqual([2, 3, 4, 1, 5]);
      expect(ids(applyAction(five(), moveTo(1, 4)))).toEqual([2, 3, 4, 5, 1]);
      expect(ids(applyAction(five(), moveTo(5, 0)))).toEqual([5, 1, 2, 3, 4]);
      expect(ids(applyAction(five(), moveTo(4, 1)))).toEqual([1, 4, 2, 3, 5]);
    });

    it('sameKind: Position unter derselben Art, andere Arten bleiben stehen', () => {
      // Einrichtungen 1, 3, 5 an Position 0, 2, 4; Quadranten 2 und 4 bleiben an Position 1 und 3
      const down = applyAction(five(), moveTo(1, 2, true));
      expect(ids(down)).toEqual([2, 3, 4, 5, 1]);
      expect(queueOf(empire(down), 'building').map((e) => e.id)).toEqual([3, 5, 1]);
      const up = applyAction(five(), moveTo(5, 0, true));
      expect(ids(up)).toEqual([5, 1, 2, 3, 4]);
      const middle = applyAction(five(), moveTo(5, 1, true));
      expect(ids(middle)).toEqual([1, 2, 5, 3, 4]);
      expect(kinds(middle)).toEqual(['building', 'annex', 'building', 'building', 'annex']);
      expect(ids(applyAction(five(), moveTo(2, 1, true)))).toEqual([1, 3, 4, 2, 5]);
    });

    it('prüft Grenzen und Ganzzahligkeit', () => {
      expect(reasonOf(five(), moveTo(1, 5))).toBe(REASONS.INVALID_QUEUE_POSITION);
      expect(reasonOf(five(), moveTo(1, -1))).toBe(REASONS.INVALID_QUEUE_POSITION);
      expect(reasonOf(five(), moveTo(1, 1.5))).toBe(REASONS.INVALID_QUEUE_POSITION);
      expect(reasonOf(five(), moveTo(1, 3, true))).toBe(REASONS.INVALID_QUEUE_POSITION);
      expect(reasonOf(five(), moveTo(2, 2, true))).toBe(REASONS.INVALID_QUEUE_POSITION);
      expect(reasonOf(five(), { type: 'QUEUE_MOVE', empireId: P, entryId: 1, direction: 'to' })).toBe(REASONS.INVALID_QUEUE_POSITION);
      expect(reasonOf(five(), moveTo(99, 0))).toBe(REASONS.QUEUE_ENTRY_NOT_FOUND);
      expect(reasonOf(five(), moveTo(1, 4))).toBeUndefined();
      expect(reasonOf(five(), moveTo(1, 2, true))).toBeUndefined();
    });

    it('gleiche Position ändert nichts', () => {
      const s = deepFreeze(five());
      expect(reasonOf(s, moveTo(3, 2))).toBe(REASONS.QUEUE_CANNOT_MOVE);
      expect(reasonOf(s, moveTo(3, 1, true))).toBe(REASONS.QUEUE_CANNOT_MOVE);
      expect(moveInQueue(empire(s), 3, 'to', false, 2)).toBe(empire(s));
      expect(moveInQueue(empire(s), 3, 'to', true, 1)).toBe(empire(s));
    });
  });

  it('Höchstzahl gilt je Art', () => {
    let s = newGame();
    for (let i = 0; i < QUEUE_MAX_ENTRIES; i++) s = add(s, { kind: 'annex', count: 1 });
    expect(reasonOf(s, queueAdd({ kind: 'annex', count: 1 }))).toBe(REASONS.QUEUE_FULL);
    expect(reasonOf(s, queueAdd({ kind: 'building', building: 'dock', count: 1 }))).toBeUndefined();
  });

  it('Schalter: strict ist Standard, firstPossible wird gespeichert, unbekannte Werte sind ungültig', () => {
    let s = applyAction(newGame(), { type: 'SET_QUEUE_MODE', empireId: P, mode: 'firstPossible' });
    expect(empire(s).queueMode).toBe('firstPossible');
    s = applyAction(s, { type: 'SET_QUEUE_MODE', empireId: P, mode: 'strict' });
    expect('queueMode' in empire(s)).toBe(false);
    expect(reasonOf(s, { type: 'SET_QUEUE_MODE', empireId: P, mode: 'later' as never })).toBe(REASONS.UNKNOWN_QUEUE_MODE);
  });

  /** Teurer Bau vorn, billiger Quadrantenkauf dahinter; Credits reichen nur für den Kauf. */
  function expensiveFirst(): GameState {
    let s = withEmpire(newGame(), (e) => ({ quadrants: e.quadrants + 1000 }));
    // Nach der Produktion dieses Ticks reicht es genau für den Kauf, nicht für den Bau
    const credits = Math.max(0, getAnnexCost(empire(s), 1) - getCreditsPerTick(empire(s)));
    s = withEmpire(s, () => ({ resources: { credits, titanium: 1_000_000, nexium: 0 } }));
    s = add(s, { kind: 'building', building: 'dock', count: 900 });
    return add(s, { kind: 'annex', count: 1 });
  }

  it('strict: ein Eintrag, der auf Credits wartet, hält auch spätere anderer Art auf', () => {
    const next = advanceTick(expensiveFirst());
    expect(kinds(next)).toEqual(['building', 'annex']);
    expect(empire(next).annexQueue).toEqual([]);
  });

  it('strict: wartet ein Eintrag nur auf Platz, starten spätere anderer Art trotzdem', () => {
    let s = rich(newGame());
    s = withEmpire(s, (e) => ({ buildings: { ...e.buildings, spaceport: e.buildings.spaceport + getFreeQuadrants(e) } }));
    s = add(s, { kind: 'building', building: 'dock', count: 1 });
    s = add(s, { kind: 'annex', count: 2 });
    const next = advanceTick(s);
    expect(kinds(next)).toEqual(['building']);
    expect(empire(next).annexQueue.map((o) => o.count)).toEqual([2]);
  });

  it('firstPossible: der erste machbare Eintrag startet, frühere warten weiter', () => {
    const s = applyAction(expensiveFirst(), { type: 'SET_QUEUE_MODE', empireId: P, mode: 'firstPossible' });
    const next = advanceTick(s);
    expect(kinds(next)).toEqual(['building']);
    expect(empire(next).annexQueue.map((o) => o.count)).toEqual([1]);
  });

  it('ein ungültiger Eintrag wartet, solange ein früherer noch wartet; danach wird er verworfen', () => {
    let s = expensiveFirst();
    s = add(s, { kind: 'research', research: 'weaponTech' });
    // Forschung ungültig machen: Höchststufe erreicht
    s = withEmpire(s, (e) => ({ research: { ...e.research, weaponTech: RESEARCH.weaponTech.maxLevel } }));
    let next = advanceTick(s);
    expect(kinds(next)).toEqual(['building', 'annex', 'research']);
    expect(next.events.some((e) => e.type === 'QUEUE_DROPPED')).toBe(false);
    next = advanceTick(rich(next));
    expect(kinds(next)).toEqual([]);
    expect(next.events.filter((e) => e.type === 'QUEUE_DROPPED')).toHaveLength(1);
  });

  it('Spielstand 25 → 26: die Listen je Art werden nach ID zusammengeführt', () => {
    const current = mixed();
    const { queue: _q, ...rest } = empire(current);
    const old = {
      ...current,
      version: 25,
      empires: { ...current.empires, [P]: { ...rest, queues: { building: [{ id: 3, kind: 'building', building: 'spaceport', count: 1 }, { id: 1, kind: 'building', building: 'dock', count: 1 }], ship: [], annex: [{ id: 2, kind: 'annex', count: 1 }], research: [] } } },
    };
    const migrated = migrateState(JSON.parse(JSON.stringify(old)))!;
    expect(migrated.version).toBe(26);
    expect(migrated.empires[P]!.queue.map((e) => e.id)).toEqual([2, 3, 1]);
    expect('queues' in migrated.empires[P]!).toBe(false);
  });
});
