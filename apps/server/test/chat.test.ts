import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ChatStore } from '../src/chat';
import { checkSnapshot, GameRoom, type RoomOptions } from '../src/room';

const options = (chatHistory?: number, chat?: ChatStore): RoomOptions => {
  let n = 0;
  return {
    maxPlayers: 4,
    createToken: () => `token-${++n}`,
    ...(chatHistory !== undefined ? { chatHistory } : {}),
    ...(chat ? { chat } : {}),
  };
};

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('Chat-Datenbank', () => {
  it('nummeriert fortlaufend, trennt Partien und liefert die letzten n, älteste zuerst', () => {
    const store = ChatStore.open(':memory:');
    store.add('m1', 'empire-01', 'A', 'eins', 1);
    store.add('m1', 'empire-01', 'A', 'zwei', 2);
    store.add('m2', 'empire-01', 'X', 'andere Partie', 3);
    const drei = store.add('m1', 'empire-02', 'B', 'drei', 4);
    expect(drei).toEqual({ id: 4, empireId: 'empire-02', name: 'B', text: 'drei', sentAt: 4 });
    expect(store.recent('m1', 2).map((m) => [m.id, m.text])).toEqual([
      [2, 'zwei'],
      [4, 'drei'],
    ]);
    expect(store.recent('m1', 0)).toEqual([]);
    expect(store.count('m1')).toBe(3);
    expect(store.count()).toBe(4);
    expect(store.fromEmpire('m1', 'empire-01').map((m) => m.text)).toEqual(['eins', 'zwei']);
  });

  it('löscht Nachrichten eines Imperiums nur in seiner Partie; Nummerierung läuft weiter', () => {
    const store = ChatStore.open(':memory:');
    store.add('m1', 'empire-01', 'A', 'eins', 1);
    store.add('m2', 'empire-01', 'A', 'woanders', 2);
    store.add('m1', 'empire-02', 'B', 'zwei', 3);
    expect(store.removeFrom('m1', 'empire-01')).toBe(1);
    expect(store.recent('m1', 10).map((m) => m.text)).toEqual(['zwei']);
    expect(store.recent('m2', 10).map((m) => m.text)).toEqual(['woanders']);
    expect(store.add('m1', 'empire-02', 'B', 'drei', 4).id).toBe(4);
  });

  it('räumt alte Nachrichten auf', () => {
    const store = ChatStore.open(':memory:');
    store.add('m1', 'empire-01', 'A', 'alt', 100);
    store.add('m1', 'empire-01', 'A', 'neu', 200);
    expect(store.prune(150)).toBe(1);
    expect(store.recent('m1', 10).map((m) => m.text)).toEqual(['neu']);
  });

  it('bleibt in der Datei über einen Neustart erhalten', () => {
    const dir = mkdtempSync(join(tmpdir(), 'qr-chat-'));
    dirs.push(dir);
    const file = join(dir, 'data', 'chat.db');
    const first = ChatStore.open(file);
    first.add('m1', 'empire-01', 'A', 'bleibt', 1);
    first.close();
    const second = ChatStore.open(file);
    expect(second.recent('m1', 10).map((m) => m.text)).toEqual(['bleibt']);
    second.close();
  });
});

describe('Chat im Raum', () => {
  it('bereinigt Text, nimmt den Namen aus dem Spielstand, lehnt Ungültiges ab', () => {
    const room = GameRoom.create(1, 3, options());
    const joined = room.join('Alpha', 'terran');
    if (!joined.ok) throw new Error('Beitritt');
    expect(room.chat(joined.empireId, ' Hallo‮ Welt ', 99)).toEqual({
      ok: true,
      message: { id: 1, empireId: joined.empireId, name: 'Alpha', text: 'Hallo Welt', sentAt: 99 },
    });
    expect(room.chat(joined.empireId, '', 100)).toEqual({ ok: false, code: 'INVALID_CHAT' });
    expect(room.chat('empire-99', 'Hi', 100)).toEqual({ ok: false, code: 'INVALID_CHAT' });
  });

  it('Spielstand enthält keinen Chat mehr; der Chat liegt in der Datenbank der Partie', () => {
    const store = ChatStore.open(':memory:');
    const room = GameRoom.create(1, 3, options(10, store));
    const joined = room.join('Alpha', 'terran');
    if (!joined.ok) throw new Error('Beitritt');
    room.chat(joined.empireId, 'gespeichert', 5);
    const snapshot = room.snapshot();
    expect(snapshot).not.toHaveProperty('chat');
    expect(store.recent(room.matchId, 10).map((m) => m.text)).toEqual(['gespeichert']);
    const checked = checkSnapshot(JSON.parse(JSON.stringify(snapshot)));
    if (!checked.ok) throw new Error('Speicherdatei');
    const loaded = GameRoom.fromSnapshot(checked.snapshot, options(10, store));
    expect(loaded.chatHistory().map((m) => m.text)).toEqual(['gespeichert']);
  });

  it('Spielstand bis Phase 34 mit Chat lädt weiter; der alte Chat wird ignoriert und nicht mehr geschrieben', () => {
    const room = GameRoom.create(1, 3, options());
    const old = {
      ...JSON.parse(JSON.stringify(room.snapshot())),
      chat: [{ id: 1, empireId: 'empire-01', name: 'A', text: 'von früher', sentAt: 1 }],
    };
    const checked = checkSnapshot(old);
    if (!checked.ok) throw new Error('Speicherdatei');
    expect(checked.snapshot).not.toHaveProperty('chat');
    const store = ChatStore.open(':memory:');
    const loaded = GameRoom.fromSnapshot(checked.snapshot, options(10, store));
    expect(loaded.state.tick).toBe(room.state.tick);
    expect(loaded.chatHistory()).toEqual([]);
    expect(store.count()).toBe(0);
    expect(loaded.snapshot()).not.toHaveProperty('chat');
  });

  it('CHAT_HISTORY 0 schickt beim Beitritt keinen Verlauf', () => {
    const room = GameRoom.create(1, 3, options(0));
    const joined = room.join('Alpha', 'terran');
    if (!joined.ok) throw new Error('Beitritt');
    expect(room.chat(joined.empireId, 'flüchtig', 1).ok).toBe(true);
    expect(room.chatHistory()).toEqual([]);
  });
});
