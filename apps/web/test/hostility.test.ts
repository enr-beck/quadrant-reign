import { describe, expect, it } from 'vitest';
import type { HostileLogEntry } from '@quadrant-reign/game-core';
import { applyHostilePage, EMPTY_HOSTILE_LIST, hostileFilterKey, type HostileList } from '../src/game/hostility';

/** Eintrag mit fortlaufender ID (Inhalt spielt für das Zusammenführen keine Rolle). */
const entry = (id: number): HostileLogEntry => ({
  id,
  at: id,
  eventId: id,
  tick: id,
  actorId: 'empire-01',
  actorName: 'A',
  targetId: 'empire-02',
  targetName: 'B',
  success: true,
  kind: 'recon',
  spiesSent: 1,
  spiesLost: 0,
});
/** IDs absteigend (neueste zuerst), wie der Server sie schickt */
const page = (ids: number[], hasMore = false) => ({ entries: ids.map(entry), hasMore });
const ids = (list: HostileList) => list.entries.map((e) => e.id);

describe('applyHostilePage', () => {
  it('reset ersetzt die Liste; auch die erste Antwort gilt als neue Liste', () => {
    const first = applyHostilePage(EMPTY_HOSTILE_LIST, 'refresh', page([5, 4], true));
    expect(first).toEqual({ entries: [entry(5), entry(4)], hasMore: true, loaded: true });
    expect(ids(applyHostilePage(first, 'reset', page([2])))).toEqual([2]);
  });

  it('more hängt ältere Einträge an, ohne doppelte', () => {
    const list = applyHostilePage(EMPTY_HOSTILE_LIST, 'reset', page([9, 8], true));
    const more = applyHostilePage(list, 'more', page([8, 7, 6], false));
    expect(ids(more)).toEqual([9, 8, 7, 6]);
    expect(more.hasMore).toBe(false);
  });

  it('refresh fügt nur Neueres oben ein und behält geladene ältere Seiten', () => {
    let list = applyHostilePage(EMPTY_HOSTILE_LIST, 'reset', page([5, 4], true));
    list = applyHostilePage(list, 'more', page([3, 2], true));
    const same = applyHostilePage(list, 'refresh', page([5, 4], true));
    expect(same).toBe(list);
    const fresh = applyHostilePage(list, 'refresh', page([7, 6, 5, 4], true));
    expect(ids(fresh)).toEqual([7, 6, 5, 4, 3, 2]);
    expect(fresh.hasMore).toBe(true);
  });

  it('refresh mit Lücke (mehr neue Einträge als eine Seite) beginnt die Liste neu', () => {
    const list = applyHostilePage(EMPTY_HOSTILE_LIST, 'reset', page([5, 4]));
    const gap = applyHostilePage(list, 'refresh', page([20, 19], true));
    expect(ids(gap)).toEqual([20, 19]);
    expect(gap.hasMore).toBe(true);
    // ohne weitere Einträge auf dem Server gibt es keine Lücke
    expect(ids(applyHostilePage(list, 'refresh', page([7, 6])))).toEqual([7, 6, 5, 4]);
  });

  it('refresh einer leeren Liste übernimmt die Seite', () => {
    const empty = applyHostilePage(EMPTY_HOSTILE_LIST, 'reset', page([]));
    expect(ids(applyHostilePage(empty, 'refresh', page([1])))).toEqual([1]);
  });
});

describe('hostileFilterKey', () => {
  it('unterscheidet Filter und ist für gleiche Filter gleich', () => {
    expect(hostileFilterKey({})).toBe(hostileFilterKey({}));
    expect(hostileFilterKey({ targetId: 'a' })).not.toBe(hostileFilterKey({ actorId: 'a' }));
    expect(hostileFilterKey({ kind: 'theft', involvedId: 'b' })).toBe(hostileFilterKey({ involvedId: 'b', kind: 'theft' }));
  });
});
