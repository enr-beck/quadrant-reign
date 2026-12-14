import { describe, expect, it } from 'vitest';
import { clearLegacyNotes, loadLegacyNotes, OVERVIEW_NOTES_KEY, parseNoteChecklist, toggleNoteChecklist } from '../src/game/overviewNotes';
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

describe('Checkliste in den Notizen (0.97.1)', () => {
  const notes = ['Plan:', '- [ ] Docks bauen', '- [x] Spion an Gamma', '  * [X] eingerückt', '- [ ]   ', '- Liste ohne Kästchen'].join('\n');

  it('erkennt nur Zeilen mit Kästchen und Text', () => {
    expect(parseNoteChecklist(notes)).toEqual([
      { line: 1, text: 'Docks bauen', done: false },
      { line: 2, text: 'Spion an Gamma', done: true },
      { line: 3, text: 'eingerückt', done: true },
    ]);
    expect(parseNoteChecklist('')).toEqual([]);
  });

  it('hakt genau eine Zeile an bzw. ab und lässt den übrigen Text gleich', () => {
    const once = toggleNoteChecklist(notes, 1);
    expect(once.split('\n')[1]).toBe('- [x] Docks bauen');
    expect(toggleNoteChecklist(notes, 3).split('\n')[3]).toBe('  * [ ] eingerückt');
    expect(toggleNoteChecklist(once, 1)).toBe(notes);
    expect(once.split('\n').filter((_, i) => i !== 1)).toEqual(notes.split('\n').filter((_, i) => i !== 1));
  });

  it('andere Zeilen und Zeilen außerhalb bleiben unverändert', () => {
    expect(toggleNoteChecklist(notes, 0)).toBe(notes);
    expect(toggleNoteChecklist(notes, 99)).toBe(notes);
  });
});
