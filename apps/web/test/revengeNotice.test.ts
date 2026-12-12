import { describe, expect, it } from 'vitest';
import { REVENGE_WARNING_TICKS, type PlayerView } from '@quadrant-reign/game-core';
import type { StorageLike } from '../src/game/persistence';
import { loadRevengeDismissed, REVENGE_DISMISSED_KEY, revengeMark, saveRevengeDismissed, visibleRevenge } from '../src/game/revengeNotice';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const TICK = 100;
const view = (revengeUntilByTarget: Record<string, number>) =>
  ({
    tick: TICK,
    playerId: 'empire-01',
    self: { id: 'empire-01', revengeUntilByTarget },
    empires: { 'empire-02': { id: 'empire-02', name: 'B' }, 'empire-03': { id: 'empire-03', name: 'C' } },
  }) as unknown as PlayerView;

describe('Hinweis vor Ablauf des Racherechts (Phase 105)', () => {
  it('zeigt nur bald ablaufende Racherechte gegen bekannte Imperien, ohne ausgeblendete', () => {
    const v = view({ 'empire-02': TICK + 2, 'empire-03': TICK + REVENGE_WARNING_TICKS + 5, 'empire-09': TICK + 1 });
    expect(visibleRevenge(v, [])).toEqual([{ targetId: 'empire-02', until: TICK + 2, ticksLeft: 2 }]);
    expect(visibleRevenge(v, [revengeMark({ targetId: 'empire-02', until: TICK + 2 })])).toEqual([]);
    // Ein neues Racherecht gegen dasselbe Ziel erscheint wieder
    expect(visibleRevenge(view({ 'empire-02': TICK + 3 }), [revengeMark({ targetId: 'empire-02', until: TICK + 2 })])).toHaveLength(1);
  });

  it('merkt Ausgeblendetes je Partie; kaputte Einträge werden ignoriert', () => {
    const storage = memoryStorage();
    expect(loadRevengeDismissed(storage, 'local')).toEqual([]);
    saveRevengeDismissed(storage, 'local', ['empire-02@102']);
    saveRevengeDismissed(storage, 'online|ws://a|empire-01', ['empire-03@50']);
    expect(loadRevengeDismissed(storage, 'local')).toEqual(['empire-02@102']);
    expect(loadRevengeDismissed(storage, 'online|ws://a|empire-01')).toEqual(['empire-03@50']);
    storage.setItem(REVENGE_DISMISSED_KEY, JSON.stringify({ local: [1, 2], other: 'x' }));
    expect(loadRevengeDismissed(storage, 'local')).toEqual([]);
    storage.setItem(REVENGE_DISMISSED_KEY, '{kaputt');
    expect(loadRevengeDismissed(storage, 'local')).toEqual([]);
  });
});
