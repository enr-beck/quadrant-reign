import { describe, expect, it } from 'vitest';
import { clearLegacyNotes, loadLegacyNotes, OVERVIEW_NOTES_KEY } from '../src/game/overviewNotes';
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

describe('Notizen aus 0.93.0 übernehmen (Phase 121)', () => {
  it('liest den alten Browser-Eintrag und entfernt ihn', () => {
    const storage = memoryStorage();
    expect(loadLegacyNotes(storage)).toBe('');
    storage.setItem(OVERVIEW_NOTES_KEY, 'Spion an #3 schicken');
    expect(loadLegacyNotes(storage)).toBe('Spion an #3 schicken');
    clearLegacyNotes(storage);
    expect(storage.data.has(OVERVIEW_NOTES_KEY)).toBe(false);
  });

  it('gesperrter Speicher: leer statt Fehler', () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error('gesperrt');
      },
      setItem: () => {
        throw new Error('gesperrt');
      },
      removeItem: () => {
        throw new Error('gesperrt');
      },
    };
    expect(loadLegacyNotes(broken)).toBe('');
    expect(() => clearLegacyNotes(broken)).not.toThrow();
    expect(loadLegacyNotes(null)).toBe('');
  });
});
