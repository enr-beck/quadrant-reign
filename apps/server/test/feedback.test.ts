import { describe, expect, it } from 'vitest';
import type { FeedbackContext } from '@quadrant-reign/game-core';
import { FeedbackStore, type NewFeedback } from '../src/feedback';
import { formatFeedback, runFeedbackCommand } from '../src/feedbackCli';

const context: FeedbackContext = { version: '0.28.0', mode: 'online', language: 'de', tick: 12, race: 'korund', view: 'market', screen: 'narrow' };

function item(over: Partial<NewFeedback> = {}): NewFeedback {
  return { at: 1_000, kind: 'bug', text: 'Text', context, accountId: null, username: null, empireId: null, empireName: null, ...over };
}

describe('FeedbackStore', () => {
  it('speichert, listet neueste zuerst und zählt Ungelesenes', () => {
    const store = FeedbackStore.open(':memory:');
    store.add(item({ text: 'eins' }));
    store.add(item({ text: 'zwei', kind: 'idea', accountId: 7, username: 'Cap', empireId: 'empire-04', empireName: 'Nova' }));
    store.add(item({ text: 'drei' }));
    expect(store.list(10).map((e) => e.text)).toEqual(['drei', 'zwei', 'eins']);
    expect(store.list(2).map((e) => e.id)).toEqual([3, 2]);
    expect(store.get(2)).toEqual({ id: 2, at: 1_000, kind: 'idea', text: 'zwei', context, username: 'Cap', empireId: 'empire-04', empireName: 'Nova', read: false });
    expect(store.unreadCount()).toBe(3);

    expect(store.markRead(2, 5_000)).toBe(2);
    expect(store.markRead(2, 6_000)).toBe(0);
    expect(store.unreadCount()).toBe(1);
    expect(store.list(10, true).map((e) => e.text)).toEqual(['drei']);
  });

  it('Export und Anonymisieren je Konto', () => {
    const store = FeedbackStore.open(':memory:');
    store.add(item({ text: 'meins', accountId: 7, username: 'Cap', empireId: 'empire-04', empireName: 'Nova' }));
    store.add(item({ text: 'fremd', accountId: 8, username: 'Other' }));
    expect(store.forAccount(7)).toEqual([{ at: 1_000, kind: 'bug', text: 'meins', context }]);
    store.anonymizeAccount(7);
    expect(store.forAccount(7)).toEqual([]);
    expect(store.get(1)).toMatchObject({ text: 'meins', username: null, empireId: null, empireName: null });
    expect(store.get(2)!.username).toBe('Other');
  });
});

describe('npm run feedback', () => {
  function run(store: FeedbackStore, args: string[]) {
    const out: string[] = [];
    const err: string[] = [];
    const code = runFeedbackCommand(args, store, 9_000, (l) => out.push(l), (l) => err.push(l));
    return { code, out: out.join('\n'), err: err.join('\n') };
  }

  it('zeigt Ungelesenes, alles und markiert als gelesen', () => {
    const store = FeedbackStore.open(':memory:');
    expect(run(store, []).out).toBe('Kein ungelesenes Feedback.');
    store.add(item({ text: 'Zeile 1\nZeile 2', username: 'Cap', empireName: 'Nova' }));
    store.add(item({ text: 'zweites' }));

    const unread = run(store, []);
    expect(unread.code).toBe(0);
    expect(unread.out).toContain('#2 1970-01-01T00:00:01.000Z [bug] NEU – ohne Konto – v0.28.0, online, de, Tick 12, korund, market, narrow');
    expect(unread.out).toContain('#1 1970-01-01T00:00:01.000Z [bug] NEU – Konto Cap (Nova)');
    expect(unread.out).toContain('  Zeile 1\n  Zeile 2');
    expect(unread.out).toContain('npm run feedback -- read 2');

    expect(run(store, ['read', '1']).out).toBe('1 Einträge als gelesen markiert.');
    expect(run(store, []).out).not.toContain('#1 ');
    expect(run(store, ['read', 'all']).out).toBe('1 Einträge als gelesen markiert.');
    expect(run(store, ['all', '1']).out).toContain('#2 ');
    expect(run(store, ['all', '1']).out).not.toContain('NEU');
  });

  it('meldet falsche Aufrufe', () => {
    const store = FeedbackStore.open(':memory:');
    for (const args of [['read'], ['read', 'x'], ['all', '0'], ['egal'], ['all', '5', 'mehr']]) {
      const r = run(store, args);
      expect(r.code, args.join(' ')).toBe(2);
      expect(r.err).toContain('Aufruf');
    }
  });

  it('formatFeedback nennt Imperien ohne Konto', () => {
    const store = FeedbackStore.open(':memory:');
    const e = store.add(item({ empireId: 'empire-02', context: { ...context, tick: null, race: null, view: null } }));
    expect(formatFeedback(e).split('\n')[0]).toBe('#1 1970-01-01T00:00:01.000Z [bug] NEU – Imperium empire-02 – v0.28.0, online, de, narrow');
  });
});
