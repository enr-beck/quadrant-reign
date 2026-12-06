import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { BUILDINGS, QUEUE_MAX_ENTRIES, RESEARCH, STATE_VERSION } from '../src/constants';
import { getAnnexCost, getCreditsPerTick, getFreeQuadrants, getShipCapacity, getUsedCapacity } from '../src/modifiers';
import { getResearchQueueLevels } from '../src/queues';
import { getResearchCost } from '../src/research';
import { createInitialState, migrateState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import { REASONS } from '../src/reasons';
import type { Empire, GameState, PlayerAction, QueuedOrder } from '../src/types';
import { deepFreeze } from './helpers';

const P = 'empire-01';

function newGame(): GameState {
  return createInitialState({ seed: 1, players: [{ name: 'Test', race: 'terran', isAI: false }] });
}

function withEmpire(state: GameState, change: (e: Empire) => Partial<Empire>): GameState {
  return updateEmpire(state, P, (e) => ({ ...e, ...change(e) }));
}

const rich = (state: GameState) => withEmpire(state, () => ({ resources: { credits: 100_000_000, titanium: 10_000_000 } }));
const broke = (state: GameState) => withEmpire(state, () => ({ resources: { credits: 0, titanium: 0 } }));

function add(state: GameState, order: QueuedOrder): GameState {
  return applyAction(state, { type: 'QUEUE_ADD', empireId: P, order });
}

function reasonOf(state: GameState, action: PlayerAction): string | undefined {
  const r = validateAction(state, action);
  return r.ok ? undefined : r.reason;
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
    expect(empire(s).queues.building).toEqual([
      { kind: 'building', building: 'dock', count: 3, id: 1 },
      { kind: 'building', building: 'spaceport', count: 1, id: 3 },
    ]);
    expect(empire(s).queues.annex).toEqual([{ kind: 'annex', count: 5, id: 2 }]);
    expect(empire(s).nextQueueEntryId).toBe(4);
  });

  it('zu wenig Ressourcen oder Platz verhindern das Einreihen nicht', () => {
    const s = withEmpire(broke(newGame()), (e) => ({ quadrants: e.quadrants }));
    expect(reasonOf(s, queueAdd({ kind: 'building', building: 'dock', count: getFreeQuadrants(empire(s)) + 50 }))).toBeUndefined();
    expect(reasonOf(s, queueAdd({ kind: 'annex', count: 1000 }))).toBeUndefined();
    expect(reasonOf(s, queueAdd({ kind: 'ship', shipType: 'terranFrigate', count: 1_000_000 }))).toBeUndefined();
  });

  it.each([0, -2, 1.5, Number.NaN, 2 ** 60])('lehnt Anzahl %s ab', (count) => {
    const s = newGame();
    expect(reasonOf(s, queueAdd({ kind: 'building', building: 'dock', count }))).toBe(REASONS.INVALID_COUNT);
    expect(reasonOf(s, queueAdd({ kind: 'annex', count }))).toBe(REASONS.INVALID_COUNT);
    expect(reasonOf(s, queueAdd({ kind: 'ship', shipType: 'terranFrigate', count }))).toBe(REASONS.INVALID_COUNT);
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
    s = applyAction(s, { type: 'QUEUE_REMOVE', empireId: P, entryId: empire(s).queues.annex[0]!.id });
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
  const order = (s: GameState) => empire(s).queues.building.map((e) => (e.kind === 'building' ? e.building : null));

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
    expect(empire(next).queues.building).toEqual([]);
    expect(empire(next).buildQueue.map((o) => [o.building, o.count, o.ticksLeft])).toEqual([
      ['dock', 2, BUILDINGS.dock.buildTicks],
      ['spaceport', 1, BUILDINGS.spaceport.buildTicks],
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
    s = withEmpire(s, (e) => ({ quadrants: e.quadrants + expensive + 10, resources: { credits: 0, titanium: 1_000_000 } }));
    s = add(s, { kind: 'building', building: 'dock', count: expensive });
    s = add(s, { kind: 'building', building: 'titaniumMine', count: 1 });
    let next = advanceTick(s);
    expect(empire(next).queues.building).toHaveLength(2);
    expect(empire(next).buildQueue).toEqual([]);
    expect(next.events.some((e) => e.type === 'QUEUE_DROPPED')).toBe(false);
    // Genug Credits: beide starten
    next = advanceTick(rich(next));
    expect(empire(next).queues.building).toEqual([]);
    expect(empire(next).buildQueue.map((o) => o.building)).toEqual(['dock', 'titaniumMine']);
  });

  it('Quadranten zuerst: neue Quadranten stehen den Einrichtungen im selben Tick zur Verfügung', () => {
    let s = rich(newGame());
    const free = getFreeQuadrants(empire(s));
    s = add(s, { kind: 'building', building: 'titaniumMine', count: free + 5 });
    s = add(s, { kind: 'annex', count: 5 });
    const quadrants = empire(s).quadrants;
    const cost = getAnnexCost(empire(s), 5);
    const next = advanceTick(s);
    expect(empire(next).quadrants).toBe(quadrants + 5);
    expect(empire(next).buildQueue.map((o) => [o.building, o.count])).toEqual([['titaniumMine', free + 5]]);
    expect(next.events.find((e) => e.type === 'QUADRANTS_ANNEXED')).toMatchObject({ count: 5, cost });
    expect(next.events.filter((e) => e.type === 'QUEUE_STARTED')).toHaveLength(1);
  });

  it('ohne freie Quadranten wartet der Bau-Eintrag', () => {
    let s = rich(newGame());
    s = add(s, { kind: 'building', building: 'dock', count: getFreeQuadrants(empire(s)) + 1 });
    const next = advanceTick(s);
    expect(empire(next).queues.building).toHaveLength(1);
  });

  it('Schiffe warten auf Kapazität', () => {
    let s = rich(newGame());
    const room = getShipCapacity(empire(s)) - getUsedCapacity(empire(s));
    s = add(s, { kind: 'ship', shipType: 'terranFrigate', count: room + 1 });
    s = add(s, { kind: 'ship', shipType: 'terranFrigate', count: 1 });
    let next = advanceTick(s);
    expect(empire(next).queues.ship).toHaveLength(2);
    next = withEmpire(next, (e) => ({ buildings: { ...e.buildings, dock: e.buildings.dock + 100 } }));
    next = advanceTick(next);
    expect(empire(next).queues.ship).toEqual([]);
    expect(empire(next).shipQueue.reduce((n, o) => n + o.count, 0)).toBe(room + 2);
  });

  it('Forschung: wartet auf die laufende und startet im Tick ihrer Fertigstellung', () => {
    let s = rich(newGame());
    s = withEmpire(s, () => ({ activeResearch: { research: 'weaponTech', ticksLeft: 2 } }));
    s = add(s, { kind: 'research', research: 'deepDrilling' });
    s = advanceTick(s);
    expect(empire(s).activeResearch).toEqual({ research: 'weaponTech', ticksLeft: 1 });
    expect(empire(s).queues.research).toHaveLength(1);
    const credits = empire(s).resources.credits;
    const cost = getResearchCost(empire(s), 'deepDrilling');
    s = advanceTick(s);
    expect(empire(s).research.weaponTech).toBe(1);
    expect(empire(s).activeResearch?.research).toBe('deepDrilling');
    expect(empire(s).queues.research).toEqual([]);
    expect(empire(s).resources.credits).toBe(credits + getCreditsPerTick(empire(s)) - cost);
  });

  it('verwirft eine Forschung, deren Voraussetzung nicht mehr geplant ist, und macht mit der nächsten weiter', () => {
    let s = rich(newGame());
    s = withEmpire(s, (e) => ({ research: { ...e.research, defenseBelt: 1 } }));
    s = add(s, { kind: 'research', research: 'defenseBelt' });
    s = add(s, { kind: 'research', research: 'reinforcedShields' });
    s = add(s, { kind: 'research', research: 'weaponTech' });
    s = applyAction(s, { type: 'QUEUE_REMOVE', empireId: P, entryId: empire(s).queues.research[0]!.id });
    const next = advanceTick(s);
    expect(next.events.find((e) => e.type === 'QUEUE_DROPPED')).toMatchObject({
      order: { kind: 'research', research: 'reinforcedShields' },
      reason: REASONS.RESEARCH_LOCKED,
    });
    expect(empire(next).activeResearch?.research).toBe('weaponTech');
    expect(empire(next).queues.research).toEqual([]);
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

describe('migrateState 8 → 9', () => {
  it('ergänzt leere Warteschlangen', () => {
    const current = newGame();
    const empires = Object.fromEntries(
      Object.entries(current.empires).map(([id, e]) => {
        const { queues: _q, nextQueueEntryId: _n, ...old } = e;
        return [id, old];
      }),
    );
    const migrated = migrateState({ ...current, version: 8, empires } as never)!;
    expect(migrated.version).toBe(STATE_VERSION);
    expect(migrated.empires[P]!.queues).toEqual({ building: [], ship: [], annex: [], research: [] });
    expect(migrated.empires[P]!.nextQueueEntryId).toBe(1);
  });
});
