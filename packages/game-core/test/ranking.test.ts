import { describe, expect, it } from 'vitest';
import { emblemFromKey } from '../src/emblem';
import { toPublicEmpire } from '../src/protection';
import { getAllianceRanking, getRanking, getSeasonWinners } from '../src/ranking';
import type { Alliance, PublicEmpire } from '../src/types';
import { getPlayerView } from '../src/view';
import { testGame } from './helpers';

function empire(id: string, score: number): PublicEmpire {
  return { id, name: id.toUpperCase(), race: 'terran', isAI: false, emblem: emblemFromKey(id), score, quadrants: 50, protectedUntilTick: 0, siege: 'white' };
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
    const state = testGame({ seed: 3, players: ['terran', 'drakonid:ai', 'collective:ai'] });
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

describe('getSeasonWinners (Phase 104)', () => {
  it('Platz 1 der Endrangliste, auch KI; bei Gleichstand mehrere', () => {
    expect(getSeasonWinners([{ rank: 1, isAI: true }, { rank: 2, isAI: false }])).toEqual([{ rank: 1, isAI: true }]);
    expect(getSeasonWinners([{ rank: 1 }, { rank: 1 }, { rank: 3 }])).toHaveLength(2);
    expect(getSeasonWinners([])).toEqual([]);
  });
});

describe('getAllianceRanking (Phase 117)', () => {
  const alliance = (id: number, name: string, members: string[]): Alliance => ({ id, name, tag: name.toUpperCase(), founderId: members[0]!, members, invites: [], foundedTick: 0 });
  const withQuadrants = (e: PublicEmpire, quadrants: number): PublicEmpire => ({ ...e, quadrants });

  it('summiert gerundete Punkte und Quadranten der Mitglieder, sortiert nach Punkten', () => {
    const empires = byId([withQuadrants(empire('a', 100.4), 120), withQuadrants(empire('b', 200.5), 80), withQuadrants(empire('c', 500), 300), empire('d', 50)]);
    const ranking = getAllianceRanking([alliance(1, 'x', ['a', 'b']), alliance(2, 'y', ['c'])], empires);
    expect(ranking.map((r) => [r.alliance.name, r.rank, r.points, r.quadrants, r.members, r.behind])).toEqual([
      ['y', 1, 500, 300, 1, 0],
      ['x', 2, 301, 200, 2, 199],
    ]);
  });

  it('gleiche Punkte teilen sich den Platz (Reihenfolge nach ID), fehlende Mitglieder zählen nicht', () => {
    const empires = byId([empire('a', 100), empire('b', 100), empire('c', 300)]);
    const ranking = getAllianceRanking([alliance(3, 'z', ['a', 'gone']), alliance(2, 'w', ['b']), alliance(1, 'v', ['c'])], empires);
    expect(ranking.map((r) => [r.alliance.name, r.rank, r.members, r.behind])).toEqual([
      ['v', 1, 1, 0],
      ['w', 2, 1, 200],
      ['z', 2, 1, 200],
    ]);
    expect(getAllianceRanking([], empires)).toEqual([]);
  });
});
