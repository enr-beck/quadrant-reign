import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '@quadrant-reign/game-core';
import {
  blockEmpire,
  CHAT_CLIENT_LIMIT,
  CHAT_KEY,
  EMPTY_CHAT_PREFS,
  loadChatPrefs,
  markChatSeen,
  mergeChat,
  saveChatPrefs,
  unblockEmpire,
  unreadChat,
  visibleChat,
} from '../src/game/chat';
import { INITIAL_ONLINE_STATE, onlineReducer, type OnlineState } from '../src/game/online';
import type { StorageLike } from '../src/game/persistence';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const msg = (id: number, empireId = 'empire-02', text = `Nachricht ${id}`): ChatMessage => ({ id, empireId, name: empireId, text, sentAt: id });

describe('Chat im Browser', () => {
  it('Verlauf ersetzt, neue Nachrichten werden angehängt, ohne Doppelte und begrenzt', () => {
    expect(mergeChat([msg(1)], [msg(5), msg(4)], true).map((m) => m.id)).toEqual([4, 5]);
    expect(mergeChat([msg(1), msg(2)], [msg(2), msg(3)], false).map((m) => m.id)).toEqual([1, 2, 3]);
    const many = Array.from({ length: CHAT_CLIENT_LIMIT + 5 }, (_, i) => msg(i + 1));
    const merged = mergeChat([], many, true);
    expect(merged).toHaveLength(CHAT_CLIENT_LIMIT);
    expect(merged[0]!.id).toBe(6);
  });

  it('Blockieren blendet aus und zählt, Aufheben zeigt wieder', () => {
    const messages = [msg(1, 'empire-02'), msg(2, 'empire-03'), msg(3, 'empire-02')];
    const blocked = blockEmpire(EMPTY_CHAT_PREFS, 'empire-02', 'Liga');
    expect(visibleChat(messages, blocked)).toEqual({ visible: [messages[1]], hidden: 2 });
    expect(visibleChat(messages, unblockEmpire(blocked, 'empire-02')).hidden).toBe(0);
  });

  it('ungelesen: nur fremde, nicht blockierte Nachrichten nach der Lesemarke', () => {
    const messages = [msg(1, 'empire-01'), msg(2, 'empire-02'), msg(3, 'empire-03'), msg(4, 'empire-02')];
    expect(unreadChat(messages, EMPTY_CHAT_PREFS, 'empire-01')).toBe(3);
    const seen = markChatSeen(EMPTY_CHAT_PREFS, messages.slice(0, 2));
    expect(seen.seenId).toBe(2);
    expect(unreadChat(messages, seen, 'empire-01')).toBe(2);
    expect(unreadChat(messages, blockEmpire(seen, 'empire-02', 'Liga'), 'empire-01')).toBe(1);
    // Neue Partie auf dem Server: Nummern wieder klein, alte Lesemarke gilt nicht
    expect(unreadChat([msg(1, 'empire-02')], { ...EMPTY_CHAT_PREFS, seenId: 50 }, 'empire-01')).toBe(1);
    expect(markChatSeen(seen, [])).toBe(seen);
  });

  it('Einstellungen je Server im Speicher, Defektes fällt auf leer zurück', () => {
    const storage = memoryStorage();
    const prefs = { blocked: { 'empire-02': 'Liga' }, seenId: 7 };
    saveChatPrefs(storage, 'ws://a', prefs);
    saveChatPrefs(storage, 'ws://b', EMPTY_CHAT_PREFS);
    expect(loadChatPrefs(storage, 'ws://a')).toEqual(prefs);
    expect(loadChatPrefs(storage, 'ws://b')).toEqual(EMPTY_CHAT_PREFS);
    expect(loadChatPrefs(storage, 'ws://unbekannt')).toEqual(EMPTY_CHAT_PREFS);
    storage.setItem(CHAT_KEY, '{kaputt');
    expect(loadChatPrefs(storage, 'ws://a')).toEqual(EMPTY_CHAT_PREFS);
    storage.setItem(CHAT_KEY, JSON.stringify({ 'ws://a': { blocked: { x: 5, y: 'Y' }, seenId: 'viele' } }));
    expect(loadChatPrefs(storage, 'ws://a')).toEqual({ blocked: { y: 'Y' }, seenId: 0 });
    // Server-Adresse als Schlüssel: kein Zugriff auf Objekt-Eigenschaften
    expect(loadChatPrefs(storage, '__proto__')).toEqual(EMPTY_CHAT_PREFS);
    saveChatPrefs(storage, '__proto__', prefs);
    expect(loadChatPrefs(storage, '__proto__')).toEqual(prefs);
  });

  it('Reducer: Verlauf und neue Nachrichten; ein neuer Beitritt beginnt leer', () => {
    const joined: OnlineState = { ...INITIAL_ONLINE_STATE, phase: 'joined' };
    let s = onlineReducer(joined, { type: 'message', message: { type: 'CHAT_HISTORY', messages: [msg(1), msg(2)] }, receivedAt: 0 });
    s = onlineReducer(s, { type: 'message', message: { type: 'CHAT_MESSAGE', message: msg(3) }, receivedAt: 0 });
    expect(s.chat.map((m) => m.id)).toEqual([1, 2, 3]);
    // Wiederverbinden: der Verlauf des Servers ersetzt den bisherigen
    s = onlineReducer(s, { type: 'message', message: { type: 'CHAT_HISTORY', messages: [msg(2), msg(3), msg(4)] }, receivedAt: 0 });
    expect(s.chat.map((m) => m.id)).toEqual([2, 3, 4]);
    // Chat-Fehler im Spiel: Hinweis, keine Trennung
    s = onlineReducer(s, { type: 'message', message: { type: 'ERROR', code: 'CHAT_RATE_LIMITED' }, receivedAt: 0 });
    expect(s).toMatchObject({ phase: 'joined', notice: 'CHAT_RATE_LIMITED' });
    expect(onlineReducer(s, { type: 'connect', request: { url: 'ws://x', token: 't' } }).chat).toEqual([]);
  });
});
