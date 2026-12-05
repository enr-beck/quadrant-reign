import { describe, expect, it } from 'vitest';
import { applyAction } from '../src/actions';
import { EMPIRE_HISTORY_TICKS, STATE_VERSION } from '../src/constants';
import { getEmpireSamples, recordEmpireHistory } from '../src/history';
import { getEmpireScore } from '../src/protection';
import { getRankingPoints } from '../src/ranking';
import { addEmpire, createInitialState, migrateState, updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState } from '../src/types';
import { getPlayerView } from '../src/view';
import { deepFreeze } from './helpers';

function newGame(): GameState {
  return createInitialState({
    seed: 7,
    players: [
      { name: 'A', race: 'terran', isAI: false },
      { name: 'B', race: 'drakonid', isAI: false },
      { name: 'C', race: 'elonid', isAI: false },
    ],
  });
}

function ticks(state: GameState, n: number): GameState {
  let s = state;
  for (let i = 0; i < n; i++) s = advanceTick(s);
  return s;
}

describe('Verlauf je Imperium', () => {
  it('neue Partie: ein Messpunkt mit dem Startstand je Imperium', () => {
    const state = newGame();
    const a = state.empires['empire-01']!;
    expect(a.history).toEqual([
      {
        points: getRankingPoints(getEmpireScore(a)),
        rank: 1,
        quadrants: a.quadrants,
        credits: a.resources.credits,
        titanium: a.resources.titanium,
      },
    ]);
    // Gleiche Punkte teilen sich Platz 1
    for (const e of Object.values(state.empires)) expect(e.history[0]!.rank).toBe(1);
  });

  it('jeder Tick hängt den Stand nach dem Tick an', () => {
    const state = ticks(newGame(), 3);
    const a = state.empires['empire-01']!;
    expect(a.history).toHaveLength(4);
    expect(a.history.at(-1)).toMatchObject({
      quadrants: a.quadrants,
      credits: Math.floor(a.resources.credits),
      titanium: Math.floor(a.resources.titanium),
    });
    // Produktion: die Credits steigen von Tick zu Tick
    const credits = a.history.map((s) => s.credits);
    expect(credits).toEqual([...credits].sort((x, y) => x - y));
    expect(credits[3]).toBeGreaterThan(credits[0]!);
  });

  it('der Platz folgt der Rangliste über alle Imperien', () => {
    let state = newGame();
    state = updateEmpire(state, 'empire-02', (e) => ({ ...e, quadrants: e.quadrants + 100 }));
    state = updateEmpire(state, 'empire-03', (e) => ({ ...e, quadrants: e.quadrants + 50 }));
    state = advanceTick(state);
    expect(state.empires['empire-02']!.history.at(-1)!.rank).toBe(1);
    expect(state.empires['empire-03']!.history.at(-1)!.rank).toBe(2);
    expect(state.empires['empire-01']!.history.at(-1)!.rank).toBe(3);
  });

  it('Aktionen im laufenden Tick ändern den Verlauf nicht, erst das Tickende misst', () => {
    const state = newGame();
    const after = applyAction(state, { type: 'ANNEX_QUADRANTS', empireId: 'empire-01', count: 1 });
    expect(after.empires['empire-01']!.history).toEqual(state.empires['empire-01']!.history);
    const next = advanceTick(after);
    expect(next.empires['empire-01']!.history.at(-1)!.credits).toBe(Math.floor(next.empires['empire-01']!.resources.credits));
  });

  it(`hält höchstens EMPIRE_HISTORY_TICKS (${EMPIRE_HISTORY_TICKS}) Messpunkte`, () => {
    let state = newGame();
    for (let i = 0; i < EMPIRE_HISTORY_TICKS + 5; i++) state = recordEmpireHistory(state);
    expect(state.empires['empire-01']!.history).toHaveLength(EMPIRE_HISTORY_TICKS);
  });

  it('verändert den Eingabe-State nicht', () => {
    const state = deepFreeze(newGame());
    expect(() => advanceTick(state)).not.toThrow();
    expect(state.empires['empire-01']!.history).toHaveLength(1);
  });

  it('Späteinsteiger beginnen mit einem Messpunkt, der ihren Platz unter allen enthält', () => {
    let state = ticks(newGame(), 2);
    state = updateEmpire(state, 'empire-01', (e) => ({ ...e, quadrants: e.quadrants + 500 }));
    const { state: joined, empireId } = addEmpire(state, { name: 'D', race: 'collective', isAI: false });
    const d = joined.empires[empireId]!;
    expect(d.history).toHaveLength(1);
    expect(d.history[0]).toEqual(getEmpireSamples(joined.empires)[empireId]);
    expect(d.history[0]!.rank).toBeGreaterThan(1);
    // Die übrigen Imperien behalten ihren Verlauf
    expect(joined.empires['empire-02']!.history).toEqual(state.empires['empire-02']!.history);
  });

  it('nur das eigene Imperium trägt den Verlauf in die Spielersicht', () => {
    const view = getPlayerView(ticks(newGame(), 2), 'empire-01');
    expect(view.self.history).toHaveLength(3);
    for (const e of Object.values(view.empires)) expect(e).not.toHaveProperty('history');
  });

  it('migrateState 6 → 7: Verlauf beginnt mit dem aktuellen Stand', () => {
    const current = ticks(newGame(), 2);
    const empires = Object.fromEntries(
      Object.entries(current.empires).map(([id, { history: _history, ...rest }]) => [id, rest]),
    );
    const migrated = migrateState({ ...current, version: 6, empires } as never)!;
    expect(migrated.version).toBe(STATE_VERSION);
    const a = migrated.empires['empire-01']!;
    expect(a.history).toEqual([getEmpireSamples(current.empires)['empire-01']]);
  });
});
