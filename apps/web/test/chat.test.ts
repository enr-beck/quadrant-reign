import { describe, expect, it } from 'vitest';
import type { ChatMessage, ServerMessage } from '@quadrant-reign/game-core';
import {
  CHAT_CLIENT_LIMIT,
  CHAT_CLIENT_MAX,
  CHAT_KEY,
  chatTabs,
  EMPTY_CHAT_PREFS,
  keepJoinedRooms,
  keepOwnAlliance,
  loadChatPrefs,
  markChannelSeen,
  mergeChat,
  saveChatPrefs,
  totalUnread,
  unreadByChannel,
} from '../src/game/chat';
import { parseChatInput, resolvePlayer, type ChatPlayer } from '../src/game/chatCommands';
import { CHAT_NOTIFIED_KEY, chatBaselineAfterHistory, loadChatNotified, saveChatNotified } from '../src/game/chatNotified';
import { INITIAL_ONLINE_STATE, onlineReducer, type OnlineState } from '../src/game/online';
import type { StorageLike } from '../src/game/persistence';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const DM = 'dm:empire-01:empire-02';
const msg = (id: number, empireId = 'empire-02', channel = 'general', text = `Nachricht ${id}`): ChatMessage => ({
  id,
  channel,
  empireId,
  name: empireId,
  text,
  sentAt: id,
});
const ids = (messages: ChatMessage[]) => messages.map((m) => m.id);

describe('Hinweis-Marke des Chats (0.67.1)', () => {
  it('speichert je Partie, ignoriert Ungültiges', () => {
    const storage = memoryStorage();
    expect(loadChatNotified(storage, 'online|ws://a|empire-01')).toBeNull();
    saveChatNotified(storage, 'online|ws://a|empire-01', 12);
    saveChatNotified(storage, 'online|ws://b|empire-01', 3);
    saveChatNotified(storage, '__proto__', 5);
    expect(loadChatNotified(storage, 'online|ws://a|empire-01')).toBe(12);
    expect(loadChatNotified(storage, 'online|ws://b|empire-01')).toBe(3);
    expect(loadChatNotified(storage, '__proto__')).toBe(5);
    storage.setItem(CHAT_NOTIFIED_KEY, '{"x": "7", "y": 1.5, "z": 4}');
    expect([loadChatNotified(storage, 'x'), loadChatNotified(storage, 'y'), loadChatNotified(storage, 'z')]).toEqual([null, null, 4]);
    storage.setItem(CHAT_NOTIFIED_KEY, 'kaputt');
    expect(loadChatNotified(storage, 'z')).toBeNull();
  });

  it('Verlauf: nur Nachrichten nach der Marke sind neu; ohne Marke oder bei neuer Partie keine', () => {
    const history = [msg(3), msg(5, 'empire-02', DM), msg(8, 'empire-02', DM)];
    // während der Abwesenheit kam Nachricht 8 dazu
    expect(chatBaselineAfterHistory(history, 5)).toBe(5);
    // alles schon bekannt
    expect(chatBaselineAfterHistory(history, 8)).toBe(8);
    // erster Besuch in diesem Browser: der ganze Verlauf gilt als bekannt
    expect(chatBaselineAfterHistory(history, null)).toBe(8);
    // neue Partie auf dem Server, Nummern beginnen von vorn
    expect(chatBaselineAfterHistory(history, 40)).toBe(8);
    expect(chatBaselineAfterHistory([], null)).toBe(0);
  });
});

describe('Chat im Browser', () => {
  it('Verlauf: alles ersetzen, einen Kanal ersetzen oder anhängen – ohne Doppelte', () => {
    const current = [msg(1), msg(2, 'empire-02', 'room:handel'), msg(3, 'empire-02', DM)];
    expect(ids(mergeChat(current, [msg(5), msg(4)], { kind: 'all' }))).toEqual([4, 5]);
    expect(ids(mergeChat(current, [msg(3), msg(6)], { kind: 'append' }))).toEqual([1, 2, 3, 6]);
    expect(ids(mergeChat(current, [msg(7, 'empire-02', 'room:handel')], { kind: 'channel', channel: 'room:handel' }))).toEqual([1, 3, 7]);
  });

  it('begrenzt je Kanal, nicht insgesamt', () => {
    const many = Array.from({ length: CHAT_CLIENT_LIMIT + 5 }, (_, i) => msg(i + 1));
    const merged = mergeChat([msg(0, 'empire-02', DM)], many, { kind: 'append' });
    expect(merged).toHaveLength(CHAT_CLIENT_LIMIT + 1);
    expect(merged[0]!.channel).toBe(DM);
    expect(merged[1]!.id).toBe(6);
  });

  it('nachgeladene ältere Nachrichten bleiben bei neuen Nachrichten erhalten, bis CHAT_CLIENT_MAX (Phase 108)', () => {
    const recent = Array.from({ length: CHAT_CLIENT_LIMIT }, (_, i) => msg(1001 + i));
    const page = Array.from({ length: 50 }, (_, i) => msg(951 + i));
    let merged = mergeChat(recent, [...page, msg(1001)], { kind: 'older' });
    expect(merged).toHaveLength(CHAT_CLIENT_LIMIT + 50);
    expect(merged[0]!.id).toBe(951);
    // eine neue Nachricht verdrängt die nachgeladenen nicht
    merged = mergeChat(merged, [msg(2000)], { kind: 'append' });
    expect(merged).toHaveLength(CHAT_CLIENT_LIMIT + 51);
    expect(merged[0]!.id).toBe(951);
    // ein neuer Verlauf des Kanals ersetzt alles und gilt wieder mit CHAT_CLIENT_LIMIT
    expect(mergeChat(merged, merged, { kind: 'channel', channel: 'general' })).toHaveLength(CHAT_CLIENT_LIMIT);
    // höchstens CHAT_CLIENT_MAX je Kanal, die neuesten bleiben
    const full = Array.from({ length: CHAT_CLIENT_MAX }, (_, i) => msg(5001 + i));
    const capped = mergeChat(full, [msg(1)], { kind: 'older' });
    expect(capped).toHaveLength(CHAT_CLIENT_MAX);
    expect(capped[0]!.id).toBe(5001);
    const appended = mergeChat(full, [msg(9999)], { kind: 'append' });
    expect(appended).toHaveLength(CHAT_CLIENT_MAX);
    expect(appended.at(-1)!.id).toBe(9999);
  });

  it('verlassene Räume verschwinden aus dem Verlauf', () => {
    const messages = [msg(1), msg(2, 'empire-02', 'room:alt'), msg(3, 'empire-02', 'room:bleibt'), msg(4, 'empire-02', DM)];
    expect(ids(keepJoinedRooms(messages, [{ key: 'bleibt', name: 'Bleibt', members: 2 }]))).toEqual([1, 3, 4]);
    expect(keepJoinedRooms(messages, [
      { key: 'alt', name: 'Alt', members: 1 },
      { key: 'bleibt', name: 'Bleibt', members: 2 },
    ])).toBe(messages);
  });

  it('ungelesen je Kanal: nur fremde Nachrichten nach der Lesemarke des Kanals', () => {
    const messages = [msg(1, 'empire-01'), msg(2), msg(3, 'empire-03'), msg(4, 'empire-02', DM), msg(5, 'empire-02', 'room:handel')];
    const unread = unreadByChannel(messages, EMPTY_CHAT_PREFS, 'empire-01');
    expect(unread).toEqual({ general: 2, [DM]: 1, 'room:handel': 1 });
    expect(totalUnread(unread)).toBe(4);
    const seen = markChannelSeen(EMPTY_CHAT_PREFS, 'general', messages);
    expect(seen.seen).toEqual({ general: 3 });
    expect(unreadByChannel(messages, seen, 'empire-01')).toEqual({ [DM]: 1, 'room:handel': 1 });
    expect(markChannelSeen(seen, 'general', messages)).toBe(seen);
    expect(markChannelSeen(seen, 'room:leer', messages)).toBe(seen);
    // Neue Partie auf dem Server: Nummern wieder klein, alte Lesemarke gilt nicht
    expect(unreadByChannel([msg(1)], { seen: { general: 50 } }, 'empire-01')).toEqual({ general: 1 });
  });

  it('Allianz-Kanal (Phase 91): Reiter direkt nach „Allgemein“, Nachrichten früherer Allianzen ausgeblendet', () => {
    const alliance = { id: 2, name: 'Sternenbund', tag: 'SB', founderId: 'empire-01', members: ['empire-01', 'empire-02'], invites: [], foundedTick: 1 };
    const tabs = chatTabs([], [{ key: 'alpha', name: 'Alpha', members: 3 }], 'empire-01', () => undefined, [], alliance);
    expect(tabs.slice(0, 3)).toEqual([
      { channel: 'general', kind: 'general' },
      { channel: 'alliance:2', kind: 'alliance', name: 'Sternenbund', tag: 'SB', members: 2 },
      { channel: 'alliance-reports:2', kind: 'allianceReports', name: 'Sternenbund', tag: 'SB' },
    ]);
    const messages = [msg(1, 'empire-02', 'alliance:1'), msg(2, 'empire-02', 'alliance:2'), msg(3)];
    expect(ids(keepOwnAlliance(messages, 2))).toEqual([2, 3]);
    expect(ids(keepOwnAlliance(messages, undefined))).toEqual([3]);
    const reports = [msg(1, '#system', 'alliance-reports:1'), msg(2, '#system', 'alliance-reports:2')];
    expect(ids(keepOwnAlliance(reports, 2))).toEqual([2]);
    const plain = [msg(3)];
    expect(keepOwnAlliance(plain, undefined)).toBe(plain);
  });

  it('Berichte-Kanal (Phase 148): selbst geteilte Berichte zählen nicht als ungelesen', () => {
    const shared = (id: number, by: string) => ({ ...msg(id, '#system', 'alliance-reports:2'), text: `allyReport:${by}:empire-09:12:${id}` });
    expect(unreadByChannel([shared(1, 'empire-01'), shared(2, 'empire-02')], EMPTY_CHAT_PREFS, 'empire-01')).toEqual({ 'alliance-reports:2': 1 });
  });

  it('Reiter: allgemein, Räume nach Namen, Direktgespräche mit aktuellem Namen', () => {
    const messages = [msg(1, 'empire-02', DM), msg(2, 'empire-03', 'general')];
    const names = (id: string) => ({ 'empire-02': 'Liga von Sol' })[id];
    const tabs = chatTabs(
      messages,
      [
        { key: 'zulu', name: 'Zulu', members: 1 },
        { key: 'alpha', name: 'Alpha', members: 3 },
      ],
      'empire-01',
      names,
      ['dm:empire-01:empire-05', DM, 'dm:empire-02:empire-03'],
    );
    expect(tabs).toEqual([
      { channel: 'general', kind: 'general' },
      { channel: 'room:alpha', kind: 'room', name: 'Alpha', members: 3 },
      { channel: 'room:zulu', kind: 'room', name: 'Zulu', members: 1 },
      { channel: DM, kind: 'dm', partnerId: 'empire-02', name: 'Liga von Sol' },
      // gerade geöffnet, noch ohne Nachricht und ohne bekannten Namen
      { channel: 'dm:empire-01:empire-05', kind: 'dm', partnerId: 'empire-05', name: 'empire-05' },
    ]);
  });

  it('Lesemarken je Server im Speicher, Defektes fällt auf leer zurück, alte Einträge werden übernommen', () => {
    const storage = memoryStorage();
    const prefs = { seen: { general: 7, [DM]: 3 } };
    saveChatPrefs(storage, 'ws://a', prefs);
    saveChatPrefs(storage, 'ws://b', EMPTY_CHAT_PREFS);
    expect(loadChatPrefs(storage, 'ws://a')).toEqual(prefs);
    expect(loadChatPrefs(storage, 'ws://b')).toEqual(EMPTY_CHAT_PREFS);
    expect(loadChatPrefs(storage, 'ws://unbekannt')).toEqual(EMPTY_CHAT_PREFS);
    storage.setItem(CHAT_KEY, '{kaputt');
    expect(loadChatPrefs(storage, 'ws://a')).toEqual(EMPTY_CHAT_PREFS);
    storage.setItem(CHAT_KEY, JSON.stringify({ 'ws://a': { seen: { general: 'viele', [DM]: 4 } } }));
    expect(loadChatPrefs(storage, 'ws://a')).toEqual({ seen: { [DM]: 4 } });
    // bis 0.35: lokale Blockierliste (entfällt) und eine Lesemarke für den allgemeinen Chat
    storage.setItem(CHAT_KEY, JSON.stringify({ 'ws://a': { blocked: { 'empire-02': 'Liga' }, seenId: 9 } }));
    expect(loadChatPrefs(storage, 'ws://a')).toEqual({ seen: { general: 9 } });
    // Server-Adresse als Schlüssel: kein Zugriff auf Objekt-Eigenschaften
    expect(loadChatPrefs(storage, '__proto__')).toEqual(EMPTY_CHAT_PREFS);
    saveChatPrefs(storage, '__proto__', prefs);
    expect(loadChatPrefs(storage, '__proto__')).toEqual(prefs);
  });

  it('Reducer: Verlauf, Kanalverlauf, Räume, Blockierliste, Antworten; ein neuer Beitritt beginnt leer', () => {
    const joined: OnlineState = { ...INITIAL_ONLINE_STATE, phase: 'joined' };
    const on = (s: OnlineState, message: ServerMessage) => onlineReducer(s, { type: 'message', message, receivedAt: 0 });
    let s = on(joined, { type: 'CHAT_HISTORY', messages: [msg(1), msg(2, 'empire-02', 'room:handel')] });
    expect(s.chatHistorySeq).toBe(1);
    s = on(s, { type: 'CHAT_MESSAGE', message: msg(3) });
    expect(ids(s.chat)).toEqual([1, 2, 3]);
    // Nur nachgeladene Verläufe zählen (Hinweise behandeln sie als bekannt), einzelne neue Nachrichten nicht
    expect(s.chatHistorySeq).toBe(1);
    // Verlauf eines Raums ersetzt nur diesen
    s = on(s, { type: 'CHAT_HISTORY', channel: 'room:handel', messages: [msg(4, 'empire-02', 'room:handel')] });
    expect(ids(s.chat)).toEqual([1, 3, 4]);
    // Raum verlassen: Nachrichten weg, Räume und Blockierliste vom Server
    s = on(s, { type: 'CHAT_STATE', rooms: [], blocked: [{ empireId: 'empire-03', name: 'Gamma' }] });
    expect(ids(s.chat)).toEqual([1, 3]);
    expect(s.chatBlocked).toEqual([{ empireId: 'empire-03', name: 'Gamma' }]);
    s = on(s, { type: 'CHAT_RESULT', requestId: 7, result: { ok: false, code: 'ROOM_EXISTS' } });
    expect(s.chatResult).toEqual({ requestId: 7, result: { ok: false, code: 'ROOM_EXISTS' } });
    // Wiederverbinden: der Verlauf des Servers ersetzt den bisherigen
    s = on(s, { type: 'CHAT_HISTORY', messages: [msg(3), msg(5)] });
    expect(ids(s.chat)).toEqual([3, 5]);
    expect(s.chatHistorySeq).toBe(3);
    // Chat-Fehler im Spiel: Fehler für den Chat, kein Hinweis in der Statusleiste, keine Trennung
    s = on(s, { type: 'ERROR', code: 'DM_REFUSED' });
    expect(s).toMatchObject({ phase: 'joined', notice: null, chatSendError: { code: 'DM_REFUSED' } });
    // Meldungen nur für Admins
    const report = { id: 1, at: 0, reporterId: 'a', reporterName: 'A', reportedId: 'b', reportedName: 'B', reason: 'x', context: [], handledAt: null };
    expect(on(s, { type: 'ADMIN_CHAT_REPORTS', reports: [report], open: 1 }).adminChatReports).toEqual([]);
    expect(on({ ...s, admin: true }, { type: 'ADMIN_CHAT_REPORTS', reports: [report], open: 1 })).toMatchObject({ adminChatReports: [report], adminChatReportsOpen: 1 });
    const fresh = onlineReducer(s, { type: 'connect', request: { url: 'ws://x', token: 't' } });
    expect(fresh).toMatchObject({ chat: [], chatRooms: [], chatBlocked: [], chatResult: null });
  });

  it('Reducer: ältere Nachrichten je Kanal mit Stand des Nachladens; neuer Verlauf setzt ihn zurück (Phase 108)', () => {
    const joined: OnlineState = { ...INITIAL_ONLINE_STATE, phase: 'joined' };
    const on = (s: OnlineState, message: ServerMessage) => onlineReducer(s, { type: 'message', message, receivedAt: 0 });
    let s = on(joined, { type: 'CHAT_HISTORY', messages: [msg(10), msg(11, 'empire-02', DM)] });
    expect(s.chatOlder).toEqual({});
    s = on(s, { type: 'CHAT_OLDER_PAGE', requestId: 4, channel: 'general', messages: [msg(8), msg(9)], nextBeforeId: 7 });
    expect(ids(s.chat)).toEqual([8, 9, 10, 11]);
    expect(s.chatOlder).toEqual({ general: 7 });
    expect(s.chatOlderLoaded).toEqual({ requestId: 4, channel: 'general' });
    s = on(s, { type: 'CHAT_OLDER_PAGE', requestId: 5, channel: DM, messages: [], nextBeforeId: null });
    expect(s.chatOlder).toEqual({ general: 7, [DM]: null });
    // Kanalverlauf vom Server: nur dieser Kanal beginnt von vorn
    s = on(s, { type: 'CHAT_HISTORY', channel: DM, messages: [msg(11, 'empire-02', DM)] });
    expect(s.chatOlder).toEqual({ general: 7 });
    s = on(s, { type: 'CHAT_HISTORY', messages: [msg(10)] });
    expect(s.chatOlder).toEqual({});
    expect(onlineReducer(s, { type: 'connect', request: { url: 'ws://x', token: 't' } })).toMatchObject({ chatOlder: {}, chatOlderLoaded: null });
  });

  it('Reducer: Reaktionen ersetzen die der Nachricht, leere Liste entfernt sie, Unbekanntes ändert nichts (Phase 118)', () => {
    const joined: OnlineState = { ...INITIAL_ONLINE_STATE, phase: 'joined' };
    const on = (s: OnlineState, message: ServerMessage) => onlineReducer(s, { type: 'message', message, receivedAt: 0 });
    let s = on(joined, { type: 'CHAT_HISTORY', messages: [msg(1), msg(2)] });
    const like = [{ emoji: 'like' as const, by: [{ empireId: 'empire-03', name: 'Gamma' }] }];
    s = on(s, { type: 'CHAT_REACTIONS', messageId: 2, channel: 'general', reactions: like });
    expect(s.chat[1]!.reactions).toEqual(like);
    expect(s.chat[0]).not.toHaveProperty('reactions');
    const before = s.chat;
    s = on(s, { type: 'CHAT_REACTIONS', messageId: 99, channel: 'general', reactions: like });
    expect(s.chat).toBe(before);
    s = on(s, { type: 'CHAT_REACTIONS', messageId: 2, channel: 'general', reactions: [] });
    expect(s.chat[1]).not.toHaveProperty('reactions');
  });
});

describe('Chat-Befehle', () => {
  const players: ChatPlayer[] = [
    { id: 'empire-01', name: 'Ich', isAI: false },
    { id: 'empire-02', name: 'Liga von Sol', isAI: false },
    { id: 'empire-03', name: 'Liga', isAI: false },
    { id: 'empire-04', name: 'Nachtwache', isAI: false },
    { id: 'empire-05', name: 'Nebelkrone', isAI: true },
  ];
  const parse = (input: string) => parseChatInput(input, players, 'empire-01');

  it('normale Nachrichten und // für einen Schrägstrich am Anfang', () => {
    expect(parse('Hallo /alle')).toEqual({ kind: 'send', text: 'Hallo /alle' });
    expect(parse('//create ist ein Befehl')).toEqual({ kind: 'send', text: '/create ist ein Befehl' });
  });

  it('Räume', () => {
    expect(parse('/create #Handel')).toEqual({ kind: 'create', room: '#Handel' });
    expect(parse('/JOIN handel')).toEqual({ kind: 'join', room: 'handel' });
    expect(parse('/leave')).toEqual({ kind: 'leave', room: null });
    expect(parse('/leave handel')).toEqual({ kind: 'leave', room: 'handel' });
    expect(parse('/create')).toEqual({ kind: 'error', error: 'usage', command: 'create' });
    expect(parse('/join zwei Wörter')).toEqual({ kind: 'error', error: 'usage', command: 'join' });
    expect(parse('/help')).toEqual({ kind: 'help' });
    expect(parse('/tanz')).toEqual({ kind: 'error', error: 'unknown', command: 'tanz' });
  });

  it('Spieler: Anführungszeichen, ganzer Name mit Leerzeichen, eindeutiger Anfang', () => {
    const sol = players[1]!;
    const liga = players[2]!;
    expect(parse('/msg "Liga von Sol" Hallo du')).toEqual({ kind: 'msg', target: sol, text: 'Hallo du' });
    expect(parse('/msg Liga von Sol Hallo')).toEqual({ kind: 'msg', target: sol, text: 'Hallo' });
    expect(parse('/msg liga Hallo')).toEqual({ kind: 'msg', target: liga, text: 'Hallo' });
    expect(parse('/msg nacht')).toEqual({ kind: 'msg', target: players[3], text: '' });
    expect(parse('/msg Li Hallo')).toEqual({ kind: 'error', error: 'ambiguous', name: 'Li' });
    expect(parse('/msg Niemand Hallo')).toEqual({ kind: 'error', error: 'notFound', name: 'Niemand' });
    expect(parse('/msg')).toEqual({ kind: 'error', error: 'usage', command: 'msg' });
    expect(resolvePlayer('"Liga von Sol', players)).toEqual({ ok: true, player: sol, rest: '' });
  });

  it('nicht mit sich selbst, keine Direktnachrichten an KI-Imperien', () => {
    expect(parse('/msg Ich Hallo')).toEqual({ kind: 'error', error: 'self', command: 'msg' });
    expect(parse('/block ich')).toEqual({ kind: 'error', error: 'self', command: 'block' });
    expect(parse('/msg Nebel Hallo')).toEqual({ kind: 'error', error: 'ai', command: 'msg' });
    expect(parse('/report Nebel Spam')).toEqual({ kind: 'report', target: players[4], reason: 'Spam' });
  });

  it('Blockieren, Freigeben und Melden', () => {
    expect(parse('/block Nachtwache')).toEqual({ kind: 'block', target: players[3] });
    expect(parse('/unblock "Nachtwache"')).toEqual({ kind: 'unblock', target: players[3] });
    expect(parse('/block Nachtwache sofort')).toEqual({ kind: 'error', error: 'usage', command: 'block' });
    expect(parse('/report "Liga von Sol" beleidigt andere')).toEqual({ kind: 'report', target: players[1], reason: 'beleidigt andere' });
    // ohne Grund öffnet die Ansicht das Meldeformular
    expect(parse('/report Nachtwache')).toEqual({ kind: 'report', target: players[3], reason: '' });
  });
});
