import { describe, expect, it } from 'vitest';
import { loadOverviewNotes, NOTES_MAX_LENGTH, OVERVIEW_NOTES_KEY, saveOverviewNotes } from '../src/game/overviewNotes';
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

describe('Notizen der Kommandozentrale (Phase 120)', () => {
  it('speichert, lädt und entfernt leere Notizen', () => {
    const storage = memoryStorage();
    expect(loadOverviewNotes(storage)).toBe('');
    saveOverviewNotes(storage, 'Spion an #3 schicken');
    expect(loadOverviewNotes(storage)).toBe('Spion an #3 schicken');
    saveOverviewNotes(storage, '');
    expect(storage.data.has(OVERVIEW_NOTES_KEY)).toBe(false);
  });

  it('kürzt auf die Höchstlänge, auch beim Laden', () => {
    const storage = memoryStorage();
    saveOverviewNotes(storage, 'x'.repeat(NOTES_MAX_LENGTH + 10));
    expect(storage.data.get(OVERVIEW_NOTES_KEY)).toHaveLength(NOTES_MAX_LENGTH);
    storage.setItem(OVERVIEW_NOTES_KEY, 'y'.repeat(NOTES_MAX_LENGTH + 5));
    expect(loadOverviewNotes(storage)).toHaveLength(NOTES_MAX_LENGTH);
  });

  it('gesperrter Speicher: leer statt Fehler', () => {
    const broken: StorageLike = {
      getItem: () => { throw new Error('gesperrt'); },
      setItem: () => { throw new Error('gesperrt'); },
      removeItem: () => { throw new Error('gesperrt'); },
    };
    expect(loadOverviewNotes(broken)).toBe('');
    expect(() => saveOverviewNotes(broken, 'a')).not.toThrow();
  });
});
