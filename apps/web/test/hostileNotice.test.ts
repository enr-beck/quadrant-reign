import { describe, expect, it } from 'vitest';
import type { GameEvent, PlayerView } from '@quadrant-reign/game-core';
import { HOSTILE_SEEN_KEY, latestEventId, loadHostileSeen, saveHostileSeen, unseenHostile } from '../src/game/hostileNotice';
import type { StorageLike } from '../src/game/persistence';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const base = { empireId: 'empire-01' } as const;
const combat = (id: number, role: 'attacker' | 'defender'): GameEvent =>
  ({ ...base, id, tick: id, type: 'COMBAT', role, report: { attackerWon: true } }) as unknown as GameEvent;
const incident = (id: number, success: boolean): GameEvent =>
  ({ ...base, id, tick: id, type: 'SPY_INCIDENT', mission: 'recon', success, attackerId: success ? null : 'empire-02' }) as GameEvent;
const built = (id: number): GameEvent => ({ ...base, id, tick: id, type: 'BUILDING_COMPLETED', building: 'dock', count: 1 }) as GameEvent;

/** Für die Auswertung zählen nur die Ereignisse der Sicht */
const viewWith = (events: GameEvent[]) => ({ events }) as unknown as PlayerView;

describe('Hinweis auf feindliche Aktionen', () => {
  it('nur Angriffe auf das eigene Imperium und bemerkte Spionage nach der Lesemarke, neueste zuerst', () => {
    const view = viewWith([combat(3, 'defender'), built(4), combat(5, 'attacker'), incident(6, true), incident(7, false), combat(8, 'defender')]);
    expect(unseenHostile(view, 0).map((e) => e.id)).toEqual([8, 7, 6, 3]);
    expect(unseenHostile(view, 6).map((e) => e.id)).toEqual([8, 7]);
    expect(unseenHostile(view, 8)).toEqual([]);
    expect(latestEventId(view)).toBe(8);
    expect(latestEventId(viewWith([]))).toBe(0);
  });

  it('Lesemarke je Partie; kaputte Einträge werden ignoriert', () => {
    const storage = memoryStorage();
    expect(loadHostileSeen(storage, 'local')).toBeNull();
    saveHostileSeen(storage, 'local', 12);
    saveHostileSeen(storage, 'online|ws://a|empire-02', 3);
    expect(loadHostileSeen(storage, 'local')).toBe(12);
    expect(loadHostileSeen(storage, 'online|ws://a|empire-02')).toBe(3);

    storage.setItem(HOSTILE_SEEN_KEY, '{"local": "x", "__proto__": 5}');
    expect(loadHostileSeen(storage, 'local')).toBeNull();
    storage.setItem(HOSTILE_SEEN_KEY, 'kein json');
    expect(loadHostileSeen(storage, 'local')).toBeNull();
  });
});
