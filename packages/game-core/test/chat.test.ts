import { describe, expect, it } from 'vitest';
import { allianceChannel, allianceReportsChannel, CHAT_GENERAL, dmChannel, dmPartner, formatSystemNotice, normalizeRoomName, parseSystemNotice, parseChannel, roomChannel } from '../src/chat';
import { ROOM_NAME_MAX_LENGTH } from '../src/constants';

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
    expect(parseChannel(allianceChannel(3))).toEqual({ kind: 'alliance', allianceId: 3 });
    expect(parseChannel(allianceReportsChannel(3))).toEqual({ kind: 'allianceReports', allianceId: 3 });
    expect(parseChannel('alliance-reports:0')).toBeNull();
    expect(parseChannel('alliance-reports:03')).toBeNull();
    for (const bad of ['alliance:', 'alliance:0', 'alliance:03', 'alliance:1.5', 'alliance:x', '', 'room:', 'room:Handel', 'room:a', 'dm:empire-02:empire-01', 'dm:empire-01:empire-01', 'dm:a:b:c', 'dm::x', 'chat']) {
      expect(parseChannel(bad)).toBeNull();
    }
  });
});

describe('Systemnachrichten (Phase 124)', () => {
  it('Hinweis hin und zurück, unbekannter Text ergibt null', () => {
    const notice = { kind: 'allyCombat' as const, targetId: 'empire-07', attackerId: 'empire-03', tick: 123, attackerWon: true };
    expect(parseSystemNotice(formatSystemNotice(notice))).toEqual(notice);
    // getarnt: ohne Angreifer
    const cloaked = { ...notice, attackerId: null, attackerWon: false };
    expect(formatSystemNotice(cloaked)).toBe('allyCombat:empire-07::123:0');
    expect(parseSystemNotice(formatSystemNotice(cloaked))).toEqual(cloaked);
    expect(parseSystemNotice('Hallo')).toBeNull();
    expect(parseSystemNotice('allyCombat:empire-07:empire-03:x:1')).toBeNull();
    // Phase 148: neu geteilter Bericht
    const report = { kind: 'allyReport' as const, sharedBy: 'empire-01', targetId: 'empire-03', tick: 99, eventId: 1234 };
    expect(parseSystemNotice(formatSystemNotice(report))).toEqual(report);
    expect(parseSystemNotice('allyReport:empire-01:empire-03:99:x')).toBeNull();
    expect(parseSystemNotice('allyReport:empire-01::99:1')).toBeNull();
    expect(parseSystemNotice('allyCombat:empire-07:empire-03:12:2')).toBeNull();
    // Hinweise der früheren Vorwarnung kennt der Client nicht mehr
    expect(parseSystemNotice('allyAttacked:empire-07:123')).toBeNull();
  });
});
