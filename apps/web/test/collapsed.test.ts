import { describe, expect, it } from 'vitest';
import { COLLAPSED_PANELS_KEY, loadCollapsed, saveCollapsed } from '../src/game/collapsed';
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

describe('eingeklappte Panels', () => {
  it('merkt sich eingeklappte IDs und gibt sie wieder frei', () => {
    const storage = memoryStorage();
    expect(loadCollapsed(storage)).toEqual([]);
    saveCollapsed(storage, 'queue-ship', true);
    saveCollapsed(storage, 'in-progress-ship', true);
    saveCollapsed(storage, 'queue-ship', true); // doppelt einklappen speichert die ID nur einmal
    expect(loadCollapsed(storage)).toEqual(['in-progress-ship', 'queue-ship']);
    saveCollapsed(storage, 'queue-ship', false);
    expect(loadCollapsed(storage)).toEqual(['in-progress-ship']);
  });

  it('ignoriert kaputte Einträge und fehlenden Speicher', () => {
    const storage = memoryStorage();
    storage.setItem(COLLAPSED_PANELS_KEY, '{kaputt');
    expect(loadCollapsed(storage)).toEqual([]);
    storage.setItem(COLLAPSED_PANELS_KEY, JSON.stringify(['queue-ship', 3, null]));
    expect(loadCollapsed(storage)).toEqual(['queue-ship']);
    expect(loadCollapsed(null)).toEqual([]);
    expect(() => saveCollapsed(null, 'queue-ship', true)).not.toThrow();
  });
});
