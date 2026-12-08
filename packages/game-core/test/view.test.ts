import { describe, expect, it } from 'vitest';
import { validateAction, validateActionInView } from '../src/actions';
import {
  LATE_JOIN_CREDITS_PER_QUADRANT,
  LATE_JOIN_MAX_EXTRA_PROTECTION_TICKS,
  LATE_JOIN_QUADRANT_SHARE,
  LATE_JOIN_TITANIUM_PER_QUADRANT,
  NEWBIE_PROTECTION_TICKS,
  STARTING_CREDITS,
  STARTING_QUADRANTS,
  STARTING_TITANIUM,
} from '../src/constants';
import { getFreeQuadrants } from '../src/modifiers';
import { appendEvents } from '../src/events';
import { checkCanAttack, checkCanAttackInView, checkCanSpy, checkCanSpyInView, getEmpireScore } from '../src/protection';
import { REASONS } from '../src/reasons';
import { addEmpire, createInitialState, getLateJoinBonus, updateEmpire } from '../src/state';
import type { GameState, PlayerAction } from '../src/types';
import { getPlayerView, getViewEmpireIds } from '../src/view';
import { deepFreeze } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const C = 'empire-03';

function game(): GameState {
  const s = createInitialState({
    seed: 7,
    players: [
      { name: 'A', race: 'terran', isAI: false },
      { name: 'B', race: 'drakonid', isAI: true },
      { name: 'C', race: 'nyxari', isAI: false },
    ],
  });
  return { ...s, tick: NEWBIE_PROTECTION_TICKS };
}

describe('getPlayerView', () => {
  it('enthält das eigene Imperium vollständig und von anderen nur öffentliche Daten', () => {
    const s = updateEmpire(game(), B, (e) => ({ ...e, ships: { drakonidMistStalker: 5 } }));
    const view = getPlayerView(s, A);
    expect(view.playerId).toBe(A);
    expect(view.tick).toBe(s.tick);
    expect(view.self).toBe(s.empires[A]);
    expect(Object.keys(view.empires).sort()).toEqual([A, B, C]);
    expect(view.empires[B]).toEqual({
      id: B,
      name: 'B',
      race: 'drakonid',
      isAI: true,
      score: getEmpireScore(s.empires[B]!),
      protectedUntilTick: NEWBIE_PROTECTION_TICKS,
      siege: 'white',
    });
    expect(view.empires[B]).not.toHaveProperty('resources');
    expect(view.empires[B]).not.toHaveProperty('ships');
    expect(view.empires[B]).not.toHaveProperty('lostDefenseTicks');
    expect(view).not.toHaveProperty('rng');
  });

  it('zeigt den Angriffs-Status anderer Imperien zum Tick der Sicht', () => {
    const s = updateEmpire({ ...game(), tick: 100 }, B, (e) => ({ ...e, lostDefenseTicks: [60, 90] }));
    expect(getPlayerView(s, A).empires[B]!.siege).toBe('red');
    expect(getPlayerView({ ...s, tick: 120 }, A).empires[B]!.siege).toBe('yellow');
    expect(getPlayerView({ ...s, tick: 200 }, A).empires[B]!.siege).toBe('white');
  });

  it('enthält nur die eigenen Ereignisse', () => {
    const s = appendEvents(game(), [
      { empireId: A, payload: { type: 'QUADRANTS_ANNEXED', count: 1, cost: 10 } },
      { empireId: B, payload: { type: 'QUADRANTS_ANNEXED', count: 2, cost: 20 } },
    ]);
    const view = getPlayerView(s, A);
    expect(view.events).toHaveLength(1);
    expect(view.events[0]!.empireId).toBe(A);
  });

  it('verrät gegnerische Werte auch nicht in der Serialisierung', () => {
    const s = updateEmpire(game(), B, (e) => ({ ...e, resources: { credits: 987_654_321, titanium: 1 } }));
    const json = JSON.stringify(getPlayerView(s, A));
    expect(json).not.toContain('987654321');
    expect(JSON.parse(json)).toEqual(getPlayerView(s, A));
  });

  it('wirft bei unbekanntem Imperium und ändert den Stand nicht', () => {
    const s = deepFreeze(game());
    expect(() => getPlayerView(s, 'empire-99')).toThrow();
    expect(() => getPlayerView(s, 'toString')).toThrow();
    expect(() => getPlayerView(s, A)).not.toThrow();
  });

  it('getViewEmpireIds liefert sortierte IDs', () => {
    expect(getViewEmpireIds(getPlayerView(game(), B))).toEqual([A, B, C]);
  });
});

describe('Prüfung aus der Spielersicht', () => {
  /** Situationen, in denen sich die Schutzregeln unterscheiden. */
  const scenarios: Record<string, (s: GameState) => GameState> = {
    normal: (s) => s,
    'Anfängerschutz aktiv': (s) => ({ ...s, tick: 0 }),
    'Ziel zu groß': (s) => updateEmpire(s, B, (e) => ({ ...e, quadrants: STARTING_QUADRANTS * 5 })),
    'Ziel zu klein': (s) => updateEmpire(s, B, (e) => ({ ...e, quadrants: 1 })),
    Cooldown: (s) => updateEmpire(s, A, (e) => ({ ...e, lastAttackTickByTarget: { [B]: s.tick - 1 } })),
    'mit Flotte und Spionen': (s) => updateEmpire(s, A, (e) => ({ ...e, ships: { terranEscortFrigate: 4, terranNightjar: 3 } })),
  };

  const actions: PlayerAction[] = [
    { type: 'BUILD', empireId: A, building: 'spaceport', count: 1 },
    { type: 'ANNEX_QUADRANTS', empireId: A, count: 1_000 },
    { type: 'BUILD_SHIPS', empireId: A, shipType: 'terranEscortFrigate', count: 2 },
    { type: 'START_RESEARCH', empireId: A, research: 'weaponTech' },
    { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: { terranEscortFrigate: 2 } },
    { type: 'LAUNCH_ATTACK', empireId: A, targetId: A, ships: { terranEscortFrigate: 2 } },
    { type: 'LAUNCH_ATTACK', empireId: A, targetId: 'empire-99', ships: { terranEscortFrigate: 2 } },
    { type: 'SPY', empireId: A, targetId: B, mission: 'recon', spies: { terranNightjar: 2 } },
    { type: 'SPY', empireId: A, targetId: C, mission: 'theft', spies: { terranNightjar: 9 } },
  ];

  for (const [name, setup] of Object.entries(scenarios)) {
    it(`liefert dasselbe Ergebnis wie validateAction: ${name}`, () => {
      const s = setup(game());
      const view = getPlayerView(s, A);
      for (const action of actions) {
        expect(validateActionInView(view, action), `${action.type}`).toEqual(validateAction(s, action));
      }
      for (const target of [B, C, A, 'empire-99']) {
        expect(checkCanAttackInView(view, target)).toEqual(checkCanAttack(s, A, target));
        expect(checkCanSpyInView(view, target)).toEqual(checkCanSpy(s, A, target));
      }
    });
  }

  it('lehnt Aktionen im Namen anderer Imperien ab', () => {
    const view = getPlayerView(game(), A);
    expect(validateActionInView(view, { type: 'BUILD', empireId: B, building: 'spaceport', count: 1 })).toEqual({
      ok: false,
      reason: REASONS.UNKNOWN_EMPIRE,
    });
  });
});

describe('addEmpire', () => {
  it('legt ein neues Imperium mit Anfängerschutz ab dem aktuellen Tick an', () => {
    const before = deepFreeze({ ...game(), tick: 100 });
    const { state, empireId } = addEmpire(before, { name: 'Neu', race: 'collective', isAI: false });
    expect(empireId).toBe('empire-04');
    // Späteinsteiger: 25 % der vergangenen 100 Ticks zusätzlich
    expect(state.empires[empireId]!.protectedUntilTick).toBe(100 + NEWBIE_PROTECTION_TICKS + 25);
    expect(state.empires[empireId]!.name).toBe('Neu');
    expect(state.empires[A]).toBe(before.empires[A]);
    expect(Object.keys(before.empires)).toHaveLength(3);
  });

  it('Beitritt bei Spielstart: kein Ausgleich', () => {
    const start: GameState = { ...game(), tick: 0 };
    const { state, empireId } = addEmpire(start, { name: 'Neu', race: 'terran', isAI: false });
    const e = state.empires[empireId]!;
    expect(getLateJoinBonus(start)).toEqual({ quadrants: 0, credits: 0, titanium: 0, protectionTicks: 0 });
    expect(e.quadrants).toBe(STARTING_QUADRANTS);
    expect(e.resources).toEqual({ credits: STARTING_CREDITS, titanium: STARTING_TITANIUM });
    expect(e.protectedUntilTick).toBe(NEWBIE_PROTECTION_TICKS);
  });

  it('Späteinsteiger bekommen Quadranten bis zur Hälfte des Durchschnitts und Kapital zum Bebauen', () => {
    let s: GameState = { ...game(), tick: 2_000 };
    for (const id of Object.keys(s.empires)) s = updateEmpire(s, id, (e) => ({ ...e, quadrants: 400 }));
    const bonus = getLateJoinBonus(s);
    expect(bonus.quadrants).toBe(400 * LATE_JOIN_QUADRANT_SHARE - STARTING_QUADRANTS);
    expect(bonus.credits).toBe(bonus.quadrants * LATE_JOIN_CREDITS_PER_QUADRANT);
    expect(bonus.titanium).toBe(bonus.quadrants * LATE_JOIN_TITANIUM_PER_QUADRANT);
    // Schutz wächst mit der Spieldauer, ist aber gedeckelt
    expect(bonus.protectionTicks).toBe(LATE_JOIN_MAX_EXTRA_PROTECTION_TICKS);

    const { state, empireId } = addEmpire(s, { name: 'Neu', race: 'terran', isAI: false });
    const e = state.empires[empireId]!;
    expect(e.quadrants).toBe(STARTING_QUADRANTS + bonus.quadrants);
    expect(e.resources.credits).toBe(STARTING_CREDITS + bonus.credits);
    expect(getFreeQuadrants(e)).toBeGreaterThanOrEqual(bonus.quadrants);
    expect(e.protectedUntilTick).toBe(2_000 + NEWBIE_PROTECTION_TICKS + LATE_JOIN_MAX_EXTRA_PROTECTION_TICKS);
  });

  it('kleine Partien: nie weniger als die normalen Startwerte', () => {
    let s = game();
    for (const id of Object.keys(s.empires)) s = updateEmpire(s, id, (e) => ({ ...e, quadrants: 60 }));
    expect(getLateJoinBonus(s).quadrants).toBe(0);
  });

  it('vergibt keine bereits benutzte ID', () => {
    const s = game();
    const { [B]: _removed, ...rest } = s.empires;
    void _removed;
    const gap = { ...s, empires: rest }; // empire-01, empire-03
    const { empireId } = addEmpire(gap, { name: 'Neu', race: 'terran', isAI: false });
    expect(empireId).toBe('empire-04');
  });
});
