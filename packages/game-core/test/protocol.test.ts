import { describe, expect, it } from 'vitest';
import { validateAction } from '../src/actions';
import { MAX_EMPIRE_NAME_LENGTH } from '../src/constants';
import {
  MAX_CHAT_MESSAGE_LENGTH,
  normalizeChatText,
  normalizeEmpireName,
  parseAction,
  parseClientMessage,
  parseServerMessage,
  PROTOCOL_VERSION,
} from '../src/protocol';
import { createInitialState } from '../src/state';
import type { PlayerAction } from '../src/types';

const A = 'empire-01';

describe('parseAction', () => {
  const valid: PlayerAction[] = [
    { type: 'ANNEX_QUADRANTS', empireId: A, count: 2 },
    { type: 'BUILD', empireId: A, building: 'spaceport', count: 1 },
    { type: 'DEMOLISH', empireId: A, building: 'dock', count: 1 },
    { type: 'BUILD_SHIPS', empireId: A, shipType: 'terranFrigate', count: 3 },
    { type: 'START_RESEARCH', empireId: A, research: 'weaponTech' },
    { type: 'LAUNCH_ATTACK', empireId: A, targetId: 'empire-02', ships: { terranFrigate: 1 } },
    { type: 'SPY', empireId: A, targetId: 'empire-02', mission: 'recon', spies: 1 },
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
    { type: 'LAUNCH_ATTACK', empireId: A, targetId: 'empire-02', ships: null },
    { type: 'LAUNCH_ATTACK', empireId: A, targetId: 'empire-02', ships: [1] },
    { type: 'LAUNCH_ATTACK', empireId: A, targetId: 'empire-02', ships: { terranFrigate: '1' } },
    { type: 'LAUNCH_ATTACK', empireId: A, ships: { terranFrigate: 1 } },
    { type: 'SPY', empireId: A, targetId: 'empire-02', mission: 'recon' },
  ])('lehnt Strukturfehler ab: %j', (value) => {
    expect(parseAction(value)).toBeNull();
  });

  it('Schlüssel wie "__proto__" bleiben harmlos und werden von validateAction abgelehnt', () => {
    const raw = JSON.parse(
      `{"type":"LAUNCH_ATTACK","empireId":"${A}","targetId":"empire-02","ships":{"__proto__":{"x":1},"terranFrigate":1}}`,
    );
    // Objekt als Wert → Strukturfehler
    expect(parseAction(raw)).toBeNull();

    const numeric = JSON.parse(`{"type":"LAUNCH_ATTACK","empireId":"${A}","targetId":"empire-02","ships":{"__proto__":1}}`);
    const action = parseAction(numeric)!;
    expect(Object.getPrototypeOf(action.type === 'LAUNCH_ATTACK' ? action.ships : null)).toBe(Object.prototype);
    const state = createInitialState({
      seed: 1,
      players: [
        { name: 'A', race: 'terran', isAI: false },
        { name: 'B', race: 'terran', isAI: false },
      ],
    });
    expect(validateAction({ ...state, tick: 1000 }, action).ok).toBe(false);
  });
});

describe('parseClientMessage', () => {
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
  it('CHAT_SEND: nur der Text, unbekannte Felder fallen weg', () => {
    expect(parseClientMessage({ type: 'CHAT_SEND', text: 'Hallo', empireId: 'empire-02' })).toEqual({ type: 'CHAT_SEND', text: 'Hallo' });
    expect(parseClientMessage({ type: 'CHAT_SEND', text: 42 })).toBeNull();
    expect(parseClientMessage({ type: 'CHAT_SEND' })).toBeNull();
  });

  it('Server-Nachrichten des Chats werden erkannt', () => {
    const message = { id: 1, empireId: 'empire-01', name: 'Alpha', text: 'Hi', sentAt: 0 };
    expect(parseServerMessage({ type: 'CHAT_MESSAGE', message })).toEqual({ type: 'CHAT_MESSAGE', message });
    expect(parseServerMessage({ type: 'CHAT_HISTORY', messages: [message] })?.type).toBe('CHAT_HISTORY');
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
