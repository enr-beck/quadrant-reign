import { describe, expect, it } from 'vitest';
import { CHAT_GENERAL, dmChannel, dmPartner, normalizeRoomName, parseChannel, roomChannel, ROOM_NAME_MAX_LENGTH } from '../src/chat';

describe('Chat-Kanäle', () => {
  it('Raumnamen: ohne #, Schlüssel klein, nur Buchstaben, Ziffern, - und _', () => {
    expect(normalizeRoomName(' #Handel ')).toEqual({ key: 'handel', name: 'Handel' });
    expect(normalizeRoomName('Bündnis_Nord-2')).toEqual({ key: 'bündnis_nord-2', name: 'Bündnis_Nord-2' });
    expect(normalizeRoomName('a')).toBeNull();
    expect(normalizeRoomName('x'.repeat(ROOM_NAME_MAX_LENGTH))).not.toBeNull();
    expect(normalizeRoomName('x'.repeat(ROOM_NAME_MAX_LENGTH + 1))).toBeNull();
    expect(normalizeRoomName('zwei Wörter')).toBeNull();
    expect(normalizeRoomName('a:b')).toBeNull();
    expect(normalizeRoomName('#')).toBeNull();
  });

  it('Direktkanal ist unabhängig von der Reihenfolge; Partner aus Sicht eines Beteiligten', () => {
    const channel = dmChannel('empire-07', 'empire-02');
    expect(channel).toBe('dm:empire-02:empire-07');
    expect(dmChannel('empire-02', 'empire-07')).toBe(channel);
    expect(dmPartner(channel, 'empire-02')).toBe('empire-07');
    expect(dmPartner(channel, 'empire-07')).toBe('empire-02');
    expect(dmPartner(channel, 'empire-03')).toBeNull();
    expect(dmPartner(CHAT_GENERAL, 'empire-02')).toBeNull();
  });

  it('zerlegt nur gültige Kanäle', () => {
    expect(parseChannel('general')).toEqual({ kind: 'general' });
    expect(parseChannel(roomChannel('handel'))).toEqual({ kind: 'room', key: 'handel' });
    expect(parseChannel('dm:empire-01:empire-02')).toEqual({ kind: 'dm', a: 'empire-01', b: 'empire-02' });
    for (const bad of ['', 'room:', 'room:Handel', 'room:a', 'dm:empire-02:empire-01', 'dm:empire-01:empire-01', 'dm:a:b:c', 'dm::x', 'chat']) {
      expect(parseChannel(bad)).toBeNull();
    }
  });
});
