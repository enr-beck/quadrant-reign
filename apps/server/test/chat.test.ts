import { describe, expect, it } from 'vitest';
import { ChatLog, checkChat } from '../src/chat';
import { checkSnapshot, GameRoom, type RoomOptions } from '../src/room';

const options = (chatHistory?: number): RoomOptions => {
  let n = 0;
  return { maxPlayers: 4, createToken: () => `token-${++n}`, ...(chatHistory !== undefined ? { chatHistory } : {}) };
};

describe('Chat-Verlauf', () => {
  it('nummeriert fortlaufend und behält nur die letzten Nachrichten', () => {
    const log = new ChatLog(2);
    log.add('empire-01', 'A', 'eins', 1);
    log.add('empire-01', 'A', 'zwei', 2);
    log.add('empire-02', 'B', 'drei', 3);
    expect(log.messages().map((m) => [m.id, m.text])).toEqual([
      [2, 'zwei'],
      [3, 'drei'],
    ]);
    // Nach dem Laden geht es mit der nächsten Nummer weiter
    expect(new ChatLog(2, log.messages()).add('empire-01', 'A', 'vier', 4).id).toBe(4);
  });

  it('Raum: bereinigt Text, nimmt den Namen aus dem Spielstand, lehnt Ungültiges ab', () => {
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

  it('übersteht Speichern und Laden; Dateien ohne Chat und kaputte Einträge bleiben lesbar', () => {
    const room = GameRoom.create(1, 3, options(10));
    const joined = room.join('Alpha', 'terran');
    if (!joined.ok) throw new Error('Beitritt');
    room.chat(joined.empireId, 'gespeichert', 5);
    const checked = checkSnapshot(JSON.parse(JSON.stringify(room.snapshot())));
    if (!checked.ok) throw new Error('Speicherdatei');
    expect(GameRoom.fromSnapshot(checked.snapshot, options(10)).chatHistory().map((m) => m.text)).toEqual(['gespeichert']);

    const { chat: _chat, ...withoutChat } = room.snapshot();
    const old = checkSnapshot(JSON.parse(JSON.stringify(withoutChat)));
    expect(old.ok && old.snapshot.chat).toEqual([]);
    expect(checkChat([{ id: 1, empireId: 'e', name: 'A', text: 'ok', sentAt: 1 }, { id: 'x' }, null, 'Hi'])).toHaveLength(1);
    expect(checkChat('kein Array')).toEqual([]);
  });

  it('CHAT_HISTORY 0 speichert nichts', () => {
    const room = GameRoom.create(1, 3, options(0));
    const joined = room.join('Alpha', 'terran');
    if (!joined.ok) throw new Error('Beitritt');
    expect(room.chat(joined.empireId, 'flüchtig', 1).ok).toBe(true);
    expect(room.chatHistory()).toEqual([]);
    expect(new ChatLog(0, [{ id: 7, empireId: 'e', name: 'A', text: 'alt', sentAt: 1 }]).messages()).toEqual([]);
  });
});
