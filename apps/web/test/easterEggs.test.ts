import { describe, expect, it } from 'vitest';
import { createRotation } from '../src/game/easterEggs';
import { addFind, FIND_IDS, loadFinds } from '../src/game/finds';
import type { StorageLike } from '../src/game/persistence';
import { LANGUAGES, loadMessages } from '../src/i18n/i18n';
import { sequenceStep } from '../src/useParadeKeys';

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

describe('Verstecke (Phase 169)', () => {
  it('Reihum: alles kommt einmal dran, bevor sich etwas wiederholt', () => {
    const items = ['a', 'b', 'c', 'd'];
    const next = createRotation(() => 0.6);
    const seen = Array.from({ length: 8 }, () => next(items));
    expect(seen).toEqual(['c', 'd', 'a', 'b', 'c', 'd', 'a', 'b']);
  });

  it('Sammelalbum zählt jeden Fund einmal und übersteht kaputte Daten', () => {
    const storage = memoryStorage();
    expect(addFind(storage, 'comet')).toBe(1);
    expect(addFind(storage, 'comet')).toBeNull();
    expect(addFind(storage, 'hat')).toBe(2);
    expect(loadFinds(storage)).toEqual(FIND_IDS.filter((id) => id === 'hat' || id === 'comet'));
    storage.setItem('quadrant-reign.finds', '["hat","unbekannt",3]');
    expect(loadFinds(storage)).toEqual(['hat']);
    storage.setItem('quadrant-reign.finds', '{kaputt');
    expect(loadFinds(storage)).toEqual([]);
    expect(addFind(null, 'hat')).toBeNull();
  });

  it('Tastenfolge: nur vollständig, ein Fehlgriff beginnt von vorn', () => {
    const type = (keys: string[]) => keys.reduce(sequenceStep, 0);
    const code = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'A'];
    expect(type(code)).toBe(10);
    expect(type(['ArrowUp', ...code])).toBe(10);
    expect(type([...code.slice(0, 5), 'x', ...code.slice(5)])).toBe(0);
  });

  it('jede Sprache hat gleich viele Sprüche', async () => {
    const counts = await Promise.all(
      LANGUAGES.map(async (language) => {
        const { eggs } = await loadMessages(language);
        return [eggs.hat.length, eggs.crest.length, eggs.comet.length, eggs.credits.lines.length];
      }),
    );
    for (const count of counts) expect(count).toEqual(counts[0]);
  });
});
