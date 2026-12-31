import { describe, expect, it } from 'vitest';
import { validateAction } from '../src/actions';
import { MAX_EMPIRE_NAME_LENGTH, PUSH_BODY_MAX_LENGTH, PUSH_ENDPOINT_MAX_LENGTH, PUSH_KEY_MAX_LENGTH, PUSH_TITLE_MAX_LENGTH } from '../src/constants';
import { isPushKind, NOTIFY_KINDS, PUSH_KINDS } from '../src/notify';
import {
  isOpeningUnannounced,
  isValidPassword,
  MAX_CHAT_MESSAGE_LENGTH,
  OPENING_TO_BE_ANNOUNCED,
  normalizeUsername,
  usernameKey,
  normalizeChatText,
  normalizeEmpireName,
  parseAction,
  parseAdminAction,
  parseClientMessage,
  parseServerMessage,
  PROTOCOL_VERSION,
  FEEDBACK_KINDS,
  FEEDBACK_MAX_LENGTH,
  normalizeFeedbackText,
  parseFeedbackContext,
  HOSTILE_QUERY_MAX_LIMIT,
  REPORT_QUERY_MAX_LIMIT,
  normalizeReportReason,
  parsePushSubscription,
  parsePushTexts,
} from '../src/protocol';
import { MAX_REPORT_REASON_LENGTH } from '../src/constants';
import type { PlayerAction } from '../src/types';
import { testGame } from './helpers';

const A = 'empire-01';

describe('parseAction', () => {
  const valid: PlayerAction[] = [
    { type: 'ANNEX_QUADRANTS', empireId: A, count: 2 },
    { type: 'BUILD', empireId: A, building: 'spaceport', count: 1 },
    { type: 'DEMOLISH', empireId: A, building: 'dock', count: 1 },
    { type: 'BUILD_SHIPS', empireId: A, shipType: 'terranEscortFrigate', count: 3 },
    { type: 'DISMISS_SHIPS', empireId: A, shipType: 'terranEscortFrigate', count: 2 },
    { type: 'START_RESEARCH', empireId: A, research: 'weaponTech' },
    { type: 'ABANDON_RESEARCH', empireId: A, research: 'hyperdrive' },
    { type: 'LAUNCH_ATTACK', empireId: A, targetId: 'empire-02', ships: { terranEscortFrigate: 1 } },
    { type: 'SPY', empireId: A, targetId: 'empire-02', mission: 'recon', spies: { terranNightjar: 1 } },
    { type: 'RECALL_FLEET', empireId: A, fleetId: 3 },
    { type: 'QUEUE_ADD', empireId: A, order: { kind: 'building', building: 'dock', count: 4 } },
    { type: 'QUEUE_ADD', empireId: A, order: { kind: 'ship', shipType: 'terranEscortFrigate', count: 2 } },
    { type: 'QUEUE_ADD', empireId: A, order: { kind: 'annex', count: 10 } },
    { type: 'QUEUE_ADD', empireId: A, order: { kind: 'research', research: 'weaponTech' } },
    { type: 'QUEUE_REMOVE', empireId: A, entryId: 3 },
    { type: 'QUEUE_MOVE', empireId: A, entryId: 3, direction: 'up' },
    { type: 'QUEUE_MOVE', empireId: A, entryId: 3, direction: 'to', index: 2, sameKind: true },
    { type: 'SYSTEM_TRADE', empireId: A, good: 'titanium', side: 'sell', count: 500 },
  ];

  it('übernimmt alle gültig aufgebauten Aktionen unverändert', () => {
    for (const action of valid) expect(parseAction(JSON.parse(JSON.stringify(action)))).toEqual(action);
  });

  it('entfernt unbekannte Felder', () => {
    expect(parseAction({ type: 'BUILD', empireId: A, building: 'dock', count: 1, cheat: true })).toEqual({
      type: 'BUILD',
      empireId: A,
      building: 'dock',
      count: 1,
    });
  });

  it.each([
    null,
    42,
    'BUILD',
    [],
    {},
    { type: 'BUILD' },
    { type: 'NUKE', empireId: A },
    { type: 'BUILD', empireId: 1, building: 'dock', count: 1 },
    { type: 'BUILD', empireId: A, building: 'dock', count: '1' },
    { type: 'BUILD', empireId: A, building: 7, count: 1 },
    { type: 'ANNEX_QUADRANTS', empireId: A },
    { type: 'START_RESEARCH', empireId: A, research: null },
    { type: 'ABANDON_RESEARCH', empireId: A },
    { type: 'LAUNCH_ATTACK', empireId: A, targetId: 'empire-02', ships: null },
    { type: 'LAUNCH_ATTACK', empireId: A, targetId: 'empire-02', ships: [1] },
    { type: 'LAUNCH_ATTACK', empireId: A, targetId: 'empire-02', ships: { terranEscortFrigate: '1' } },
    { type: 'LAUNCH_ATTACK', empireId: A, ships: { terranEscortFrigate: 1 } },
    { type: 'RECALL_FLEET', empireId: A },
    { type: 'RECALL_FLEET', empireId: A, fleetId: '3' },
    { type: 'SPY', empireId: A, targetId: 'empire-02', mission: 'recon' },
    { type: 'SPY', empireId: A, targetId: 'empire-02', mission: 'recon', spies: 3 },
    { type: 'QUEUE_ADD', empireId: A },
    { type: 'QUEUE_ADD', empireId: A, order: { kind: 'nuke', count: 1 } },
    { type: 'QUEUE_ADD', empireId: A, order: { kind: 'building', building: 'dock' } },
    { type: 'QUEUE_ADD', empireId: A, order: { kind: 'research', research: 5 } },
    { type: 'QUEUE_REMOVE', empireId: A, entryId: '3' },
    { type: 'QUEUE_MOVE', empireId: A, entryId: 3 },
  ])('lehnt Strukturfehler ab: %j', (value) => {
    expect(parseAction(value)).toBeNull();
  });

  it('Schlüssel wie "__proto__" bleiben harmlos und werden von validateAction abgelehnt', () => {
    const raw = JSON.parse(
      `{"type":"LAUNCH_ATTACK","empireId":"${A}","targetId":"empire-02","ships":{"__proto__":{"x":1},"terranEscortFrigate":1}}`,
    );
    // Objekt als Wert → Strukturfehler
    expect(parseAction(raw)).toBeNull();

    const numeric = JSON.parse(`{"type":"LAUNCH_ATTACK","empireId":"${A}","targetId":"empire-02","ships":{"__proto__":1}}`);
    const action = parseAction(numeric)!;
    expect(Object.getPrototypeOf(action.type === 'LAUNCH_ATTACK' ? action.ships : null)).toBe(Object.prototype);
    const state = testGame({ players: ['terran', 'terran'] });
    expect(validateAction({ ...state, tick: 1000 }, action).ok).toBe(false);
  });
});

describe('parseClientMessage', () => {
  it('„Termin folgt“ ist ein fester Wert, der in Spielständen steht (Phase 175)', () => {
    expect(OPENING_TO_BE_ANNOUNCED).toBe(253_370_764_800_000);
    expect([OPENING_TO_BE_ANNOUNCED, 5000, null, undefined].map(isOpeningUnannounced)).toEqual([true, false, false, false]);
  });

  it('ADMIN_WORLD_OPENING mit Zeitpunkt oder null (Phase 153)', () => {
    expect(parseClientMessage({ type: 'ADMIN_WORLD_OPENING', requestId: 1, opensAt: 5000 })).toEqual({ type: 'ADMIN_WORLD_OPENING', requestId: 1, opensAt: 5000 });
    expect(parseClientMessage({ type: 'ADMIN_WORLD_OPENING', requestId: 1, opensAt: null })).toEqual({ type: 'ADMIN_WORLD_OPENING', requestId: 1, opensAt: null });
    expect(parseClientMessage({ type: 'ADMIN_WORLD_OPENING', requestId: 1, opensAt: OPENING_TO_BE_ANNOUNCED })).toMatchObject({ opensAt: OPENING_TO_BE_ANNOUNCED });
    expect(parseClientMessage({ type: 'ADMIN_WORLD_OPENING', requestId: 1, opensAt: -1 })).toBeNull();
    expect(parseClientMessage({ type: 'ADMIN_WORLD_OPENING', requestId: 1 })).toBeNull();
  });

  it('SEASONS_INFO_QUERY mit optionaler Sitzung (Phase 153)', () => {
    expect(parseClientMessage({ type: 'SEASONS_INFO_QUERY', requestId: 1 })).toEqual({ type: 'SEASONS_INFO_QUERY', requestId: 1 });
    expect(parseClientMessage({ type: 'SEASONS_INFO_QUERY', requestId: 1, session: 'abc' })).toEqual({ type: 'SEASONS_INFO_QUERY', requestId: 1, session: 'abc' });
    expect(parseClientMessage({ type: 'SEASONS_INFO_QUERY', requestId: 1, session: 5 })).toBeNull();
  });

  it('liest JOIN mit und ohne Token', () => {
    expect(parseClientMessage({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'X', race: 'terran' })).toEqual({
      type: 'JOIN',
      protocol: PROTOCOL_VERSION,
      name: 'X',
      race: 'terran',
    });
    expect(parseClientMessage({ type: 'JOIN', protocol: 1, name: 'X', race: 'terran', token: 'abc' })).toMatchObject({
      token: 'abc',
    });
  });

  it('liest JOIN mit dem freiwilligen Zusatz keepsHistory; Unbekanntes darin zählt als nicht gesetzt (Phase 167)', () => {
    const join = { type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'X', race: 'terran' };
    expect(parseClientMessage({ ...join, keepsHistory: true })).toEqual({ ...join, keepsHistory: true });
    expect(parseClientMessage({ ...join, keepsHistory: 'ja' })).toEqual(join);
  });

  it('liest JOIN mit Wappen (Phase 67); falsche Wappen-Struktur macht die Nachricht ungültig', () => {
    const emblem = { shape: 1, pattern: 2, symbol: 3, colors: [4, 5, 6] };
    const base = { type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'X', race: 'terran' };
    expect(parseClientMessage({ ...base, emblem: { ...emblem, extra: true } })).toMatchObject({ emblem });
    expect(parseClientMessage({ ...base, emblem: { ...emblem, colors: [1] } })).toBeNull();
    expect(parseClientMessage({ ...base, emblem: 'x' })).toBeNull();
  });

  it('liest ACTION', () => {
    const action = { type: 'BUILD', empireId: A, building: 'dock', count: 1 };
    expect(parseClientMessage({ type: 'ACTION', requestId: 5, action })).toEqual({ type: 'ACTION', requestId: 5, action });
  });

  it.each([
    undefined,
    { type: 'JOIN' },
    { type: 'JOIN', protocol: '1', name: 'X', race: 'terran' },
    { type: 'JOIN', protocol: 1, name: 5, race: 'terran' },
    { type: 'JOIN', protocol: 1, name: 'X', race: 'terran', token: 5 },
    { type: 'ACTION', requestId: 1 },
    { type: 'ACTION', requestId: 'a', action: { type: 'BUILD', empireId: A, building: 'dock', count: 1 } },
    { type: 'ACTION', requestId: 1, action: { type: 'BUILD' } },
    { type: 'HELLO' },
  ])('lehnt ungültige Nachrichten ab: %j', (value) => {
    expect(parseClientMessage(value)).toBeNull();
  });
});

describe('parseServerMessage', () => {
  it('erkennt bekannte Typen', () => {
    expect(parseServerMessage({ type: 'ERROR', code: 'NOT_JOINED' })).toEqual({ type: 'ERROR', code: 'NOT_JOINED' });
    expect(parseServerMessage({ type: 'X' })).toBeNull();
    expect(parseServerMessage({ type: 'SEASON_UPDATE', season: { endsAt: 1, endedAt: null } })).not.toBeNull();
    expect(parseServerMessage({ type: 'toString' })).toBeNull();
    expect(parseServerMessage('ERROR')).toBeNull();
  });
});

describe('normalizeEmpireName', () => {
  it('entfernt Steuerzeichen und überflüssigen Leerraum', () => {
    expect(normalizeEmpireName('  Liga \t von\u0007  Sol ')).toBe('Liga von Sol');
  });

  it('lehnt leere und zu lange Namen ab', () => {
    expect(normalizeEmpireName('   ')).toBeNull();
    expect(normalizeEmpireName('x'.repeat(MAX_EMPIRE_NAME_LENGTH))).toHaveLength(MAX_EMPIRE_NAME_LENGTH);
    expect(normalizeEmpireName('x'.repeat(MAX_EMPIRE_NAME_LENGTH + 1))).toBeNull();
  });
});

describe('Chat', () => {
  it('CHAT_SEND: Kanal und Text, unbekannte Felder fallen weg', () => {
    expect(parseClientMessage({ type: 'CHAT_SEND', channel: 'general', text: 'Hallo', empireId: 'empire-02' })).toEqual({
      type: 'CHAT_SEND',
      channel: 'general',
      text: 'Hallo',
    });
    expect(parseClientMessage({ type: 'CHAT_SEND', channel: 'dm:empire-01:empire-02', text: 'Hi' })?.type).toBe('CHAT_SEND');
    expect(parseClientMessage({ type: 'CHAT_SEND', channel: 'room:handel', text: 'Hi' })?.type).toBe('CHAT_SEND');
    // ohne Kanal (Protokoll bis 13), mit unbekanntem oder falsch aufgebautem Kanal
    expect(parseClientMessage({ type: 'CHAT_SEND', text: 'Hallo' })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_SEND', channel: 'kanal', text: 'Hallo' })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_SEND', channel: 'dm:empire-02:empire-01', text: 'Hallo' })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_SEND', channel: 'room:Handel', text: 'Hallo' })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_SEND', channel: 'general', text: 42 })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_SEND' })).toBeNull();
  });

  it('ältere Chatnachrichten (Phase 108)', () => {
    expect(parseClientMessage({ type: 'CHAT_OLDER', requestId: 3, channel: 'general', beforeId: 21, extra: 1 })).toEqual({
      type: 'CHAT_OLDER',
      requestId: 3,
      channel: 'general',
      beforeId: 21,
    });
    expect(parseClientMessage({ type: 'CHAT_OLDER', requestId: 3, channel: 'general', beforeId: 0 })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_OLDER', requestId: 3, channel: 'general', beforeId: 1.5 })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_OLDER', requestId: 3, channel: 'kein-kanal', beforeId: 5 })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_OLDER', channel: 'general', beforeId: 5 })).toBeNull();
  });

  it('Reaktionen nur aus dem festen Satz (Phase 118)', () => {
    expect(parseClientMessage({ type: 'CHAT_REACT', messageId: 7, emoji: 'like', on: true, extra: 1 })).toEqual({ type: 'CHAT_REACT', messageId: 7, emoji: 'like', on: true });
    expect(parseClientMessage({ type: 'CHAT_REACT', messageId: 7, emoji: 'fire', on: false })).toEqual({ type: 'CHAT_REACT', messageId: 7, emoji: 'fire', on: false });
    expect(parseClientMessage({ type: 'CHAT_REACT', messageId: 7, emoji: '👍', on: true })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_REACT', messageId: 7, emoji: 'toString', on: true })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_REACT', messageId: 0, emoji: 'like', on: true })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_REACT', messageId: 7, emoji: 'like', on: 'ja' })).toBeNull();
  });

  it('Räume, Blockieren, Melden und erledigte Meldungen', () => {
    expect(parseClientMessage({ type: 'CHAT_ROOM', requestId: 1, op: 'join', room: '#Handel' })).toEqual({
      type: 'CHAT_ROOM',
      requestId: 1,
      op: 'join',
      room: '#Handel',
    });
    expect(parseClientMessage({ type: 'CHAT_ROOM', requestId: 1, op: 'delete', room: 'x' })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_ROOM', op: 'join', room: 'x' })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_BLOCK', requestId: 2, empireId: 'empire-03', block: true })).toEqual({
      type: 'CHAT_BLOCK',
      requestId: 2,
      empireId: 'empire-03',
      block: true,
    });
    expect(parseClientMessage({ type: 'CHAT_BLOCK', requestId: 2, empireId: 'empire-03', block: 'ja' })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_REPORT', requestId: 3, empireId: 'empire-03', reason: 'Beleidigung' })?.type).toBe('CHAT_REPORT');
    expect(parseClientMessage({ type: 'CHAT_REPORT', requestId: 3, empireId: 'empire-03' })).toBeNull();
    expect(parseClientMessage({ type: 'ADMIN_CHAT_REPORT_DONE', id: 4 })).toEqual({ type: 'ADMIN_CHAT_REPORT_DONE', id: 4 });
    expect(parseClientMessage({ type: 'ADMIN_CHAT_REPORT_DONE', id: 0 })).toBeNull();
  });

  it('Server-Nachrichten des Chats werden erkannt', () => {
    const message = { id: 1, channel: 'general', empireId: 'empire-01', name: 'Alpha', text: 'Hi', sentAt: 0 };
    expect(parseServerMessage({ type: 'CHAT_MESSAGE', message })).toEqual({ type: 'CHAT_MESSAGE', message });
    for (const type of ['CHAT_HISTORY', 'CHAT_STATE', 'CHAT_RESULT', 'ADMIN_CHAT_REPORTS']) {
      expect(parseServerMessage({ type })?.type).toBe(type);
    }
  });

  it('Grund einer Meldung wird wie eine Chatnachricht bereinigt', () => {
    expect(normalizeReportReason('  Spam\u202e im   Chat ')).toBe('Spam im Chat');
    expect(normalizeReportReason('   ')).toBeNull();
    expect(normalizeReportReason('x'.repeat(MAX_REPORT_REASON_LENGTH))).toHaveLength(MAX_REPORT_REASON_LENGTH);
    expect(normalizeReportReason('x'.repeat(MAX_REPORT_REASON_LENGTH + 1))).toBeNull();
  });

  it('bereinigt Text: eine Zeile, ohne Steuerzeichen und Schreibrichtungs-Tricks', () => {
    expect(normalizeChatText('  Hallo \n\n  Welt\t! ')).toBe('Hallo Welt !');
    expect(normalizeChatText('a‮b⁦c‏d\u0007e')).toBe('a b c d e');
    expect(normalizeChatText('Grüße 👋 aus Sol')).toBe('Grüße 👋 aus Sol');
  });

  it('lehnt leere und zu lange Nachrichten ab, zählt Zeichen statt UTF-16-Einheiten', () => {
    expect(normalizeChatText(' \n\t ')).toBeNull();
    expect(normalizeChatText('x'.repeat(MAX_CHAT_MESSAGE_LENGTH))).toHaveLength(MAX_CHAT_MESSAGE_LENGTH);
    expect(normalizeChatText('x'.repeat(MAX_CHAT_MESSAGE_LENGTH + 1))).toBeNull();
    expect(normalizeChatText('👋'.repeat(MAX_CHAT_MESSAGE_LENGTH))).not.toBeNull();
  });
});

describe('Admin-Nachrichten', () => {
  const action = { type: 'ADMIN_SET_EMPIRE', targetId: 'empire-05', changes: { quadrants: 1597 } };

  it('ADMIN_ACTION mit Admin-Aktion; unbekannte Felder fallen weg', () => {
    expect(parseClientMessage({ type: 'ADMIN_ACTION', requestId: 3, action: { ...action, extra: 1 } })).toEqual({
      type: 'ADMIN_ACTION',
      requestId: 3,
      action,
    });
    const full = parseAdminAction({
      type: 'ADMIN_SET_EMPIRE',
      targetId: 'empire-05',
      changes: { credits: 1, titanium: 2, quadrants: 3, buildings: { dock: 4 }, ships: { terranEscortFrigate: 5 }, research: { x: 1 } },
    });
    expect(full).toEqual({
      type: 'ADMIN_SET_EMPIRE',
      targetId: 'empire-05',
      changes: { credits: 1, titanium: 2, quadrants: 3, buildings: { dock: 4 }, ships: { terranEscortFrigate: 5 } },
    });
  });

  it('lehnt falsche Struktur ab (Werte selbst prüft validateAdminAction)', () => {
    expect(parseClientMessage({ type: 'ADMIN_ACTION', action })).toBeNull();
    expect(parseAdminAction({ ...action, type: 'BUILD' })).toBeNull();
    expect(parseAdminAction({ ...action, targetId: 5 })).toBeNull();
    expect(parseAdminAction({ ...action, changes: null })).toBeNull();
    expect(parseAdminAction({ ...action, changes: { credits: '5' } })).toBeNull();
    expect(parseAdminAction({ ...action, changes: { buildings: { dock: 'x' } } })).toBeNull();
    expect(parseAdminAction({ ...action, changes: { ships: [1] } })).toBeNull();
    // negative oder krumme Zahlen sind Struktur-gültig, validateAdminAction lehnt sie ab
    expect(parseAdminAction({ ...action, changes: { credits: -1 } })).not.toBeNull();
  });

  it('optionale Zuschläge (deltas) mit gleicher Struktur, negativ erlaubt', () => {
    const deltas = { quadrants: 1000, credits: -50, buildings: { dock: 2 } };
    expect(parseAdminAction({ ...action, deltas: { ...deltas, extra: 1 } })).toEqual({ ...action, deltas });
    expect(parseAdminAction({ ...action, deltas: null })).toBeNull();
    expect(parseAdminAction({ ...action, deltas: { credits: '+5' } })).toBeNull();
    expect(parseAdminAction({ ...action, deltas: { ships: { terranEscortFrigate: 'x' } } })).toBeNull();
  });

  it('Schlüssel "__proto__" in Zähllisten bleibt eine eigene Eigenschaft', () => {
    const parsed = parseAdminAction(JSON.parse('{"type":"ADMIN_SET_EMPIRE","targetId":"e","changes":{"buildings":{"__proto__":{"x":1}}}}'));
    expect(parsed).toBeNull();
    const counted = parseAdminAction(JSON.parse('{"type":"ADMIN_SET_EMPIRE","targetId":"e","changes":{"buildings":{"__proto__":1}}}'));
    expect(Object.prototype.hasOwnProperty.call(counted!.changes.buildings, '__proto__')).toBe(true);
    expect(Object.getPrototypeOf(counted!.changes.buildings)).toBe(Object.prototype);
  });

  it('Server-Nachrichten ADMIN_STATE und ADMIN_RESULT sind bekannt', () => {
    expect(parseServerMessage({ type: 'ADMIN_STATE', admin: { tick: 1, empires: [] } })).not.toBeNull();
    expect(parseServerMessage({ type: 'ADMIN_RESULT', requestId: 1, result: { ok: true } })).not.toBeNull();
  });
});

describe('Konten: Anmeldenachrichten und Regeln', () => {
  it('AUTH mit Benutzername und Passwort oder mit Sitzung', () => {
    const login = { type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'login', username: 'Cap', password: 'geheim123' };
    expect(parseClientMessage({ ...login, extra: 1 })).toEqual(login);
    expect(parseClientMessage({ ...login, mode: 'register' })).toEqual({ ...login, mode: 'register' });
    const session = { type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'session', session: 'abc' };
    expect(parseClientMessage({ ...session, password: 'x' })).toEqual(session);
    expect(parseClientMessage({ ...login, mode: 'admin' })).toBeNull();
    expect(parseClientMessage({ ...login, password: 5 })).toBeNull();
    expect(parseClientMessage({ ...session, session: null })).toBeNull();
    expect(parseClientMessage({ ...login, protocol: '5' })).toBeNull();
    expect(parseClientMessage({ type: 'LOGOUT', extra: 1 })).toEqual({ type: 'LOGOUT' });
  });

  it('Kontoverwaltung: CHANGE_PASSWORD, EXPORT_DATA, DELETE_ACCOUNT', () => {
    const change = { type: 'CHANGE_PASSWORD', requestId: 1, currentPassword: 'alt12345', newPassword: 'neu12345' };
    expect(parseClientMessage({ ...change, extra: 1 })).toEqual(change);
    expect(parseClientMessage({ ...change, newPassword: 5 })).toBeNull();
    expect(parseClientMessage({ ...change, requestId: '1' })).toBeNull();
    expect(parseClientMessage({ type: 'EXPORT_DATA', requestId: 2, x: 1 })).toEqual({ type: 'EXPORT_DATA', requestId: 2 });
    expect(parseClientMessage({ type: 'EXPORT_DATA' })).toBeNull();
    const del = { type: 'DELETE_ACCOUNT', requestId: 3, password: 'geheim123' };
    expect(parseClientMessage(del)).toEqual(del);
    expect(parseClientMessage({ ...del, password: undefined })).toBeNull();
    const result = { type: 'ACCOUNT_RESULT', requestId: 3, request: 'deleteAccount', result: { ok: true } };
    expect(parseServerMessage(result)).toEqual(result);
  });

  it('AUTH_OK ist eine bekannte Server-Nachricht', () => {
    const msg = { type: 'AUTH_OK', username: 'Cap', session: 's', empireId: null, empireName: null };
    expect(parseServerMessage(msg)).toEqual(msg);
  });

  it('Benutzernamen: 3–20 Buchstaben, Ziffern, _ und -; Schlüssel ohne Groß-/Kleinschreibung', () => {
    expect(normalizeUsername('  Cap ')).toBe('Cap');
    expect(normalizeUsername('Jürgen_92-x')).toBe('Jürgen_92-x');
    expect(normalizeUsername('Jürgen')).toBe('Jürgen'); // NFC
    for (const bad of ['ab', 'a'.repeat(21), 'mit Leerzeichen', 'x@y', '<b>bold</b>', '']) expect(normalizeUsername(bad), bad).toBeNull();
    expect(normalizeUsername('a'.repeat(20))).not.toBeNull();
    expect(usernameKey('Cap')).toBe(usernameKey(' cAP '));
    expect(usernameKey('Jürgen')).toBe(usernameKey('JÜRGEN'));
  });

  it('Passwörter: 8 bis 200 Zeichen', () => {
    expect(isValidPassword('1234567')).toBe(false);
    expect(isValidPassword('12345678')).toBe(true);
    expect(isValidPassword('x'.repeat(200))).toBe(true);
    expect(isValidPassword('x'.repeat(201))).toBe(false);
  });
});

describe('Feedback-Nachrichten', () => {
  const context = { version: '0.28.0', mode: 'single', language: 'de', tick: 12, race: 'terran', view: 'market', screen: 'narrow' };

  it('liest FEEDBACK mit Art, Text und Kontext; unbekannte Felder fallen weg', () => {
    expect(parseClientMessage({ type: 'FEEDBACK', requestId: 1, kind: 'bug', text: 'Hallo', context: { ...context, extra: 'x' }, admin: true })).toEqual({
      type: 'FEEDBACK',
      requestId: 1,
      kind: 'bug',
      text: 'Hallo',
      context,
    });
  });

  it('lehnt unbekannte Arten und fehlenden oder kaputten Kontext ab', () => {
    expect(parseClientMessage({ type: 'FEEDBACK', requestId: 1, kind: 'spam', text: 'x', context })).toBeNull();
    expect(parseClientMessage({ type: 'FEEDBACK', requestId: 1, kind: 'bug', text: 'x' })).toBeNull();
    expect(parseClientMessage({ type: 'FEEDBACK', requestId: 1, kind: 'bug', text: 'x', context: { ...context, mode: 'admin' } })).toBeNull();
    expect(parseClientMessage({ type: 'FEEDBACK', requestId: 1, kind: 'bug', text: 7, context })).toBeNull();
  });

  it('Kontext: ungültige Angaben werden zu null, lange Angaben gekürzt', () => {
    expect(parseFeedbackContext({ ...context, tick: -3, race: 5, view: '', screen: 'huge' })).toEqual({
      ...context,
      tick: null,
      race: null,
      view: null,
      screen: 'wide',
    });
    expect(parseFeedbackContext({ ...context, version: 'v'.repeat(100) })!.version).toHaveLength(40);
    expect(parseFeedbackContext({ ...context, version: '' })).toBeNull();
  });

  it('bereinigt den Text: Zeilen bleiben, Steuerzeichen und viele Leerzeilen nicht', () => {
    expect(normalizeFeedbackText('  Zeile 1\r\n\r\n\r\n\r\nZeile\t2 ‮ \n')).toBe('Zeile 1\n\nZeile 2');
    expect(normalizeFeedbackText(' \n ')).toBeNull();
    expect(normalizeFeedbackText('x'.repeat(FEEDBACK_MAX_LENGTH))).toHaveLength(FEEDBACK_MAX_LENGTH);
    expect(normalizeFeedbackText('x'.repeat(FEEDBACK_MAX_LENGTH + 1))).toBeNull();
  });

  it('Admin markiert als gelesen; Antworten des Servers sind bekannt', () => {
    expect(parseClientMessage({ type: 'ADMIN_FEEDBACK_READ', upToId: 4 })).toEqual({ type: 'ADMIN_FEEDBACK_READ', upToId: 4 });
    expect(parseClientMessage({ type: 'ADMIN_FEEDBACK_READ', upToId: 'alle' })).toBeNull();
    expect(parseServerMessage({ type: 'FEEDBACK_RESULT', requestId: 1, result: { ok: true } })).not.toBeNull();
    expect(parseServerMessage({ type: 'ADMIN_FEEDBACK', entries: [], unread: 0 })).not.toBeNull();
    expect(FEEDBACK_KINDS).toEqual(['bug', 'idea', 'balance', 'other']);
  });
});

describe('Admin: Details eines Imperiums (Phase 49)', () => {
  it('prüft die Abfrage und kennt die Antwort', () => {
    expect(parseClientMessage({ type: 'ADMIN_EMPIRE_QUERY', requestId: 2, empireId: 'empire-03', extra: 1 })).toEqual({ type: 'ADMIN_EMPIRE_QUERY', requestId: 2, empireId: 'empire-03' });
    expect(parseClientMessage({ type: 'ADMIN_EMPIRE_QUERY', requestId: 'x', empireId: 'empire-03' })).toBeNull();
    expect(parseClientMessage({ type: 'ADMIN_EMPIRE_QUERY', requestId: 2, empireId: 3 })).toBeNull();
    expect(parseServerMessage({ type: 'ADMIN_EMPIRE_DETAIL', requestId: 2, tick: 1, empire: null, chat: [] })).not.toBeNull();
  });
});

describe('Admin: Server-Einstellungen (Phase 100)', () => {
  it('prüft Schlüssel und ganze Zahlen; null setzt zurück', () => {
    expect(parseClientMessage({ type: 'ADMIN_SETTINGS_QUERY', extra: 1 })).toEqual({ type: 'ADMIN_SETTINGS_QUERY' });
    expect(parseClientMessage({ type: 'ADMIN_SETTING_SET', requestId: 1, key: 'tickSeconds', value: 60 })).toEqual({ type: 'ADMIN_SETTING_SET', requestId: 1, key: 'tickSeconds', value: 60 });
    expect(parseClientMessage({ type: 'ADMIN_SETTING_SET', requestId: 1, key: 'tickSeconds', value: null })).toEqual({ type: 'ADMIN_SETTING_SET', requestId: 1, key: 'tickSeconds', value: null });
    expect(parseClientMessage({ type: 'ADMIN_SETTING_SET', requestId: 1, key: 'tickSeconds', value: 1.5 })).toBeNull();
    expect(parseClientMessage({ type: 'ADMIN_SETTING_SET', requestId: 1, key: 'tickSeconds', value: '60' })).toBeNull();
    expect(parseClientMessage({ type: 'ADMIN_SETTING_SET', requestId: 1, key: 'port', value: 80 })).toBeNull();
    expect(parseClientMessage({ type: 'ADMIN_SETTING_SET', requestId: 1, key: 'adminAccounts', value: 1 })).toBeNull();
    expect(parseClientMessage({ type: 'ADMIN_SETTING_SET', key: 'tickSeconds', value: 60 })).toBeNull();
    expect(parseServerMessage({ type: 'TICK_TIMING', tickIntervalMs: 1000, msUntilNextTick: 10 })).not.toBeNull();
    expect(parseServerMessage({ type: 'ADMIN_SETTINGS', settings: { settings: [], history: [] } })).not.toBeNull();
  });
});

describe('Admin: Seasons (Phase 70)', () => {
  it('prüft die Abfragen und kennt die Antworten', () => {
    expect(parseClientMessage({ type: 'ADMIN_SEASONS_QUERY', requestId: 1, extra: 1 })).toEqual({ type: 'ADMIN_SEASONS_QUERY', requestId: 1 });
    expect(parseClientMessage({ type: 'ADMIN_SEASONS_QUERY' })).toBeNull();
    expect(parseClientMessage({ type: 'ADMIN_SEASON_QUERY', requestId: 2, matchId: 'abc' })).toEqual({ type: 'ADMIN_SEASON_QUERY', requestId: 2, matchId: 'abc' });
    expect(parseClientMessage({ type: 'ADMIN_SEASON_QUERY', requestId: 2, matchId: '' })).toBeNull();
    expect(parseClientMessage({ type: 'ADMIN_SEASON_QUERY', requestId: 2, matchId: 'x'.repeat(65) })).toBeNull();
    expect(parseClientMessage({ type: 'ADMIN_SEASON_QUERY', requestId: 2, matchId: 5 })).toBeNull();
    expect(parseClientMessage({ type: 'ADMIN_SEASON_ARCHIVE', requestId: 3 })).toEqual({ type: 'ADMIN_SEASON_ARCHIVE', requestId: 3 });
    expect(parseClientMessage({ type: 'ADMIN_SEASON_ARCHIVE', requestId: 'x' })).toBeNull();
    // Phase 90: Ende ankündigen bzw. aufheben
    expect(parseClientMessage({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 4, endsAt: 1_800_000_000_000 })).toEqual({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 4, endsAt: 1_800_000_000_000 });
    expect(parseClientMessage({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 4, endsAt: null })).toEqual({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 4, endsAt: null });
    for (const endsAt of [undefined, -5, 1.5, 'morgen']) expect(parseClientMessage({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 4, endsAt })).toBeNull();
    // Phase 125: Start der nächsten Season; null bzw. fehlend = sofort beim Ende
    expect(parseClientMessage({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 4, endsAt: 1_800_000_000_000, nextStartsAt: 1_800_000_100_000 })).toEqual({
      type: 'ADMIN_SEASON_SCHEDULE',
      requestId: 4,
      endsAt: 1_800_000_000_000,
      nextStartsAt: 1_800_000_100_000,
    });
    expect(parseClientMessage({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 4, endsAt: 1_800_000_000_000, nextStartsAt: null })).toEqual({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 4, endsAt: 1_800_000_000_000 });
    for (const nextStartsAt of [-5, 1.5, 'später']) expect(parseClientMessage({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 4, endsAt: null, nextStartsAt })).toBeNull();
    expect(parseServerMessage({ type: 'ADMIN_SEASONS', requestId: 1, available: true, current: {}, seasons: [] })).not.toBeNull();
    expect(parseServerMessage({ type: 'ADMIN_SEASON', requestId: 2 })).not.toBeNull();
    expect(parseServerMessage({ type: 'ADMIN_SEASON_ARCHIVED', requestId: 3, season: null })).not.toBeNull();
  });
});

describe('Protokoll der Angriffe und Spionage', () => {
  const q = (over: Record<string, unknown> = {}) => parseClientMessage({ type: 'ADMIN_HOSTILE_QUERY', requestId: 1, filter: {}, ...over });

  it('nimmt Filter, beforeId und limit an', () => {
    expect(q({ filter: { targetId: 'empire-02', actorId: 'empire-01', involvedId: 'empire-03', kind: 'theft' }, beforeId: 40, limit: 20 })).toEqual({
      type: 'ADMIN_HOSTILE_QUERY',
      requestId: 1,
      filter: { targetId: 'empire-02', actorId: 'empire-01', involvedId: 'empire-03', kind: 'theft' },
      beforeId: 40,
      limit: 20,
    });
    expect(q()).toEqual({ type: 'ADMIN_HOSTILE_QUERY', requestId: 1, filter: {} });
    expect(q({ filter: undefined })).toEqual({ type: 'ADMIN_HOSTILE_QUERY', requestId: 1, filter: {} });
  });

  it('verwirft fremde Felder im Filter, ungültige Arten, IDs und Grenzen', () => {
    expect(q({ filter: { targetId: 'empire-02', sql: '1=1' } })).toEqual({ type: 'ADMIN_HOSTILE_QUERY', requestId: 1, filter: { targetId: 'empire-02' } });
    expect(q({ filter: { kind: 'toString' } })).toBeNull();
    expect(q({ filter: { targetId: 2 } })).toBeNull();
    expect(q({ filter: [] })).toBeNull();
    expect(q({ requestId: 'x' })).toBeNull();
    expect(q({ beforeId: 0 })).toBeNull();
    expect(q({ beforeId: 1.5 })).toBeNull();
    expect(q({ limit: 0 })).toBeNull();
    expect(q({ limit: HOSTILE_QUERY_MAX_LIMIT })).not.toBeNull();
    expect(q({ limit: HOSTILE_QUERY_MAX_LIMIT + 1 })).toBeNull();
  });

  it('die Antwort des Servers ist bekannt', () => {
    expect(parseServerMessage({ type: 'ADMIN_HOSTILE_LOG', requestId: 1, entries: [], hasMore: false })).not.toBeNull();
  });
});

describe('Berichtsarchiv (Phase 66)', () => {
  const q = (over: Record<string, unknown> = {}) => parseClientMessage({ type: 'REPORTS_QUERY', requestId: 3, ...over });

  it('nimmt beforeEventId und limit an und verwirft fremde Felder', () => {
    expect(q()).toEqual({ type: 'REPORTS_QUERY', requestId: 3 });
    expect(q({ beforeEventId: 120, limit: 10, empireId: 'empire-02' })).toEqual({ type: 'REPORTS_QUERY', requestId: 3, beforeEventId: 120, limit: 10 });
  });

  it('Filter nach Gegner und Art (Phase 67)', () => {
    expect(q({ opponentId: 'empire-02', reportType: 'SPY_REPORT' })).toEqual({ type: 'REPORTS_QUERY', requestId: 3, opponentId: 'empire-02', reportType: 'SPY_REPORT' });
    expect(q({ opponentId: 2 })).toBeNull();
    expect(q({ reportType: 'SHIPS_COMPLETED' })).toBeNull();
    expect(q({ reportType: 'toString' })).toBeNull();
  });

  it('verwirft ungültige Grenzen', () => {
    expect(q({ requestId: 'x' })).toBeNull();
    expect(q({ beforeEventId: 0 })).toBeNull();
    expect(q({ beforeEventId: '5' })).toBeNull();
    expect(q({ limit: 0 })).toBeNull();
    expect(q({ limit: REPORT_QUERY_MAX_LIMIT })).not.toBeNull();
    expect(q({ limit: REPORT_QUERY_MAX_LIMIT + 1 })).toBeNull();
  });

  it('die Antwort des Servers ist bekannt', () => {
    expect(parseServerMessage({ type: 'REPORTS_PAGE', requestId: 3, events: [], hasMore: false, available: true })).not.toBeNull();
  });
});

describe('Web-Push (Phase 158)', () => {
  const subscription = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: 'BPx-_1', auth: 'aB-_9' };
  const kinds = { attacked: { title: 'Angriff', body: 'Tippe für den Bericht.', hash: '#reports' }, messages: { title: 'DM', body: '{name} schreibt', hash: '#chat' } };

  it('liest Abo und Texte je Art', () => {
    expect(parseClientMessage({ type: 'PUSH_SUBSCRIBE', requestId: 1, subscription, kinds, extra: 1 })).toEqual({ type: 'PUSH_SUBSCRIBE', requestId: 1, subscription, kinds });
    expect(parseClientMessage({ type: 'PUSH_SUBSCRIBE', requestId: 2, subscription, kinds: {} })).toEqual({ type: 'PUSH_SUBSCRIBE', requestId: 2, subscription, kinds: {} });
    expect(parseClientMessage({ type: 'PUSH_UNSUBSCRIBE', endpoint: subscription.endpoint })).toEqual({ type: 'PUSH_UNSUBSCRIBE', endpoint: subscription.endpoint });
  });

  it('lehnt kaputte Abos und Texte ab', () => {
    const bad = [
      { subscription: { ...subscription, p256dh: 'nicht base64url!' }, kinds },
      { subscription: { ...subscription, auth: 'x'.repeat(PUSH_KEY_MAX_LENGTH + 1) }, kinds },
      { subscription: { ...subscription, endpoint: '' }, kinds },
      { subscription: { ...subscription, endpoint: 'h'.repeat(PUSH_ENDPOINT_MAX_LENGTH + 1) }, kinds },
      { subscription, kinds: { reactions: kinds.attacked } },
      { subscription, kinds: { attacked: { ...kinds.attacked, title: ' ' } } },
      { subscription, kinds: { attacked: { ...kinds.attacked, title: 't'.repeat(PUSH_TITLE_MAX_LENGTH + 1) } } },
      { subscription, kinds: { attacked: { ...kinds.attacked, body: 'b'.repeat(PUSH_BODY_MAX_LENGTH + 1) } } },
      { subscription, kinds: { attacked: { ...kinds.attacked, hash: 'https://evil.example' } } },
      { subscription, kinds: { attacked: { ...kinds.attacked, hash: '#reports?x=<script>' } } },
      { subscription, kinds: [] },
    ];
    for (const b of bad) expect(parseClientMessage({ type: 'PUSH_SUBSCRIBE', requestId: 1, ...b })).toBeNull();
    expect(parsePushSubscription(subscription)).toEqual(subscription);
    expect(parsePushTexts({ combat: { title: 'Kampf', body: '', hash: '#reports' } })).toEqual({ combat: { title: 'Kampf', body: '', hash: '#reports' } });
    expect(parseClientMessage({ type: 'PUSH_UNSUBSCRIBE', endpoint: 'x'.repeat(PUSH_ENDPOINT_MAX_LENGTH + 1) })).toBeNull();
  });

  it('Push-Arten: alle Arten außer Reaktionen, Zuordnung der Ereignisse wie im Client', () => {
    expect(PUSH_KINDS).toEqual(NOTIFY_KINDS.filter((k) => k !== 'reactions'));
    expect(isPushKind('reactions')).toBe(false);
    expect(isPushKind('attacked')).toBe(true);
    expect(parseServerMessage({ type: 'PUSH_RESULT', requestId: 1, result: { ok: true } })).not.toBeNull();
  });
});
