import { describe, expect, it } from 'vitest';
import { loadChatDraft, saveChatDraft } from '../src/game/chatDraft';

describe('Chat-Entwurf (Phase 165)', () => {
  it('je Server und Imperium samt Kanal; leer gelöscht, defekt ignoriert', () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
    saveChatDraft(storage, 'ws://a', 'empire-01', { channel: 'dm', text: 'Hallo' });
    expect(loadChatDraft(storage, 'ws://a', 'empire-01')).toEqual({ channel: 'dm', text: 'Hallo' });
    expect(loadChatDraft(storage, 'ws://b', 'empire-01')).toBeNull();
    expect(loadChatDraft(storage, 'ws://a', 'empire-02')).toBeNull();
    saveChatDraft(storage, 'ws://a', 'empire-01', { channel: 'dm', text: '' });
    expect(data.size).toBe(0);
    data.set('quadrant-reign.chat-draft:ws://a|empire-01', '{kaputt');
    expect(loadChatDraft(storage, 'ws://a', 'empire-01')).toBeNull();
    expect(loadChatDraft(null, 'ws://a', 'empire-01')).toBeNull();
  });
});
