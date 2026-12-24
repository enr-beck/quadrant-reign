import { describe, expect, it } from 'vitest';
import { parseChatInput, type ChatPlayer } from '../src/game/chatCommands';
import { chatFun } from '../src/game/chatFun';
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

  it('Spaßbefehle im Chat: als lesbarer Text verschickt, beim Empfänger wieder erkannt', () => {
    const players: ChatPlayer[] = [
      { id: 'empire-01', name: 'Nordlicht', isAI: false },
      { id: 'empire-02', name: 'Liga von Sol', isAI: true },
    ];
    const empires = Object.fromEntries(players.map((p) => [p.id, p]));
    const parse = (input: string) => parseChatInput(input, players, 'empire-01');
    expect(parse('/dance')).toEqual({ kind: 'fun', fun: 'dance', text: '/dance' });
    expect(chatFun('/dance', empires)).toEqual({ kind: 'dance' });
    for (const input of ['/snowball Liga von Sol', '/snowball @liga', '/snowball "Liga von Sol"']) {
      expect(parse(input)).toEqual({ kind: 'fun', fun: 'snowball', text: '/snowball Liga von Sol' });
    }
    expect(chatFun('/snowball Liga von Sol', empires)).toEqual({ kind: 'snowball', targetId: 'empire-02', name: 'Liga von Sol' });
    expect(chatFun('/snowball Niemand', empires)).toBeNull();
    expect(chatFun('Wollen wir /dance?', empires)).toBeNull();
    expect(parse('/snowball')).toEqual({ kind: 'error', error: 'snowballUsage' });
    expect(parse('/snowball Nordlicht')).toMatchObject({ kind: 'error', error: 'self' });
    expect(parse('/snowball Niemand')).toMatchObject({ kind: 'error', error: 'notFound' });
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
