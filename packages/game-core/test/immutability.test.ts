import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { createInitialState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState, PlayerAction } from '../src/types';
import { deepFreeze } from './helpers';

const P = 'empire-01';

function richGame(seed = 42): GameState {
  const s = createInitialState({
    seed,
    players: [
      { name: 'Spieler', race: 'collective', isAI: false },
      { name: 'KI', race: 'elonid', isAI: true },
    ],
  });
  return updateEmpire(s, P, (e) => ({ ...e, resources: { credits: 10_000_000, titanium: 1_000_000 } }));
}

const SCRIPT: PlayerAction[] = [
  { type: 'ANNEX_QUADRANTS', empireId: P, count: 5 },
  { type: 'BUILD', empireId: P, building: 'constructionHall', count: 5 },
  { type: 'BUILD', empireId: P, building: 'dock', count: 3 },
  { type: 'BUILD_SHIPS', empireId: P, shipType: 'collectiveDrone', count: 20 },
  { type: 'START_RESEARCH', empireId: P, research: 'modularShipyards' },
  { type: 'DEMOLISH', empireId: P, building: 'titaniumMine', count: 1 },
];

/** Spielt das Skript ab: jede Aktion gefolgt von zwei Ticks, danach weitere Ticks. */
function play(state: GameState, extraTicks: number): GameState {
  let s = state;
  for (const action of SCRIPT) {
    expect(validateAction(s, action)).toEqual({ ok: true });
    s = applyAction(s, action);
    s = advanceTick(advanceTick(s));
  }
  for (let i = 0; i < extraTicks; i++) s = advanceTick(s);
  return s;
}

describe('Immutability', () => {
  it('applyAction mutiert den eingehenden State nicht', () => {
    let s = richGame();
    for (const action of SCRIPT) {
      const frozen = deepFreeze(s);
      const snapshot = JSON.stringify(frozen);
      s = applyAction(frozen, action);
      expect(JSON.stringify(frozen)).toBe(snapshot);
    }
  });

  it('advanceTick mutiert den eingehenden State nicht (auch mit laufenden Aufträgen)', () => {
    let s = richGame();
    for (const action of SCRIPT) s = applyAction(s, action);
    for (let i = 0; i < 15; i++) {
      const frozen = deepFreeze(s);
      const snapshot = JSON.stringify(frozen);
      s = advanceTick(frozen);
      expect(JSON.stringify(frozen)).toBe(snapshot);
    }
  });
});

describe('Determinismus', () => {
  it('gleicher Seed + gleiche Aktionen ⇒ identischer State', () => {
    expect(play(richGame(7), 30)).toEqual(play(richGame(7), 30));
  });

  it('der Kern verwendet kein Math.random', () => {
    const original = Math.random;
    Math.random = () => {
      throw new Error('Math.random darf in game-core nicht verwendet werden');
    };
    try {
      expect(() => play(richGame(), 20)).not.toThrow();
    } finally {
      Math.random = original;
    }
  });
});

describe('Serialisierbarkeit', () => {
  it('JSON-Roundtrip erhält den State vollständig', () => {
    const s = play(richGame(), 5);
    const roundtrip = JSON.parse(JSON.stringify(s)) as GameState;
    expect(roundtrip).toEqual(s);
    // Weiterspielen nach dem Laden ergibt denselben Verlauf
    expect(advanceTick(roundtrip)).toEqual(advanceTick(s));
  });
});
