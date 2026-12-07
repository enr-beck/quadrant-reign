import { describe, expect, it } from 'vitest';
import { toPublicEmpire } from '../src/protection';
import { getRanking } from '../src/ranking';
import { createInitialState } from '../src/state';
import type { PublicEmpire } from '../src/types';
import { getPlayerView } from '../src/view';

function empire(id: string, score: number): PublicEmpire {
  return { id, name: id.toUpperCase(), race: 'terran', isAI: false, score, protectedUntilTick: 0, siege: 'white' };
}

const byId = (list: PublicEmpire[]) => Object.fromEntries(list.map((e) => [e.id, e]));

describe('getRanking', () => {
  it('sortiert nach Punkten absteigend und vergibt Plätze ab 1', () => {
    const ranking = getRanking(byId([empire('a', 100), empire('b', 300), empire('c', 200)]));
    expect(ranking.map((r) => [r.empire.id, r.rank, r.behind])).toEqual([
      ['b', 1, 0],
      ['c', 2, 100],
      ['a', 3, 100],
    ]);
  });

  it('gleiche Punkte teilen sich den Platz; der nächste Platz wird übersprungen', () => {
    const ranking = getRanking(byId([empire('d', 50), empire('b', 200), empire('c', 200), empire('a', 300)]));
    expect(ranking.map((r) => [r.empire.id, r.rank, r.behind])).toEqual([
      ['a', 1, 0],
      ['b', 2, 100],
      ['c', 2, 100],
      ['d', 4, 150],
    ]);
  });

  it('ist unabhängig von der Einfügereihenfolge', () => {
    const list = [empire('x', 10), empire('y', 10), empire('z', 20)];
    expect(getRanking(byId(list))).toEqual(getRanking(byId([...list].reverse())));
  });

  it('kommt mit leeren Listen und Gleichstand an der Spitze zurecht', () => {
    expect(getRanking({})).toEqual([]);
    expect(getRanking(byId([empire('a', 5), empire('b', 5)])).map((r) => r.rank)).toEqual([1, 1]);
  });

  it('Spielersicht und voller Stand ergeben dieselbe Rangliste', () => {
    const state = createInitialState({
      seed: 3,
      players: [
        { name: 'A', race: 'terran', isAI: false },
        { name: 'B', race: 'drakonid', isAI: true },
        { name: 'C', race: 'collective', isAI: true },
      ],
    });
    const full = Object.fromEntries(Object.values(state.empires).map((e) => [e.id, toPublicEmpire(e, state.tick)]));
    expect(getRanking(getPlayerView(state, 'empire-01').empires)).toEqual(getRanking(full));
  });
});

describe('getRanking mit Bruchteilen', () => {
  it('wertet gerundete Punkte: gleich angezeigte Punkte teilen sich den Platz, kein Rückstand von 0', () => {
    const ranking = getRanking(byId([empire('a', 1076), empire('b', 1076.25), empire('c', 1200.5), empire('d', 1075.5)]));
    expect(ranking.map((r) => [r.empire.id, r.rank, r.points, r.behind])).toEqual([
      ['c', 1, 1201, 0],
      ['a', 2, 1076, 125],
      ['b', 2, 1076, 125],
      ['d', 2, 1076, 125],
    ]);
  });
});
