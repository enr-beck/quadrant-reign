import { afterEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { allianceChannel, CHAT_GENERAL, CHAT_REACTIONS_PER_MESSAGE, dmChannel, roomChannel, type EmpireId } from '@quadrant-reign/game-core';
import { ChatStore } from '../src/chat';
import { ChatService, REPORT_CONTEXT_MESSAGES, type ChatEmpire, type ChatLimits } from '../src/chatService';
import { checkSnapshot, GameRoom, type RoomOptions } from '../src/room';

const options = (chatLimits?: Partial<ChatLimits>, chat?: ChatStore): RoomOptions => {
  let n = 0;
  return {
    maxPlayers: 4,
    createToken: () => `token-${++n}`,
    ...(chatLimits ? { chatLimits } : {}),
    ...(chat ? { chat } : {}),
  };
};

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const tempFile = (name: string): string => {
  const dir = mkdtempSync(join(tmpdir(), 'qr-chat-'));
  dirs.push(dir);
  return join(dir, 'data', name);
};

const A = 'empire-01';
const B = 'empire-02';
const C = 'empire-03';
const AI = 'empire-09';

/** Chat einer Partie mit drei Menschen (A, B, C) und einer KI. */
function service(limits: Partial<ChatLimits> = {}): { chat: ChatService; store: ChatStore; empires: Map<EmpireId, ChatEmpire> } {
  const store = ChatStore.open(':memory:');
  const empires = new Map<EmpireId, ChatEmpire>([
    [A, { name: 'Alpha', isAI: false }],
    [B, { name: 'Beta', isAI: false }],
    [C, { name: 'Gamma', isAI: false }],
    [AI, { name: 'Maschine', isAI: true }],
  ]);
  return { chat: new ChatService(store, 'm1', (id) => empires.get(id) ?? null, limits), store, empires };
}

const texts = (messages: { text: string }[]) => messages.map((m) => m.text);

describe('Chat-Datenbank', () => {
  it('nummeriert fortlaufend, trennt Partien und Kanäle und liefert die letzten n, älteste zuerst', () => {
    const store = ChatStore.open(':memory:');
    store.add('m1', CHAT_GENERAL, A, 'A', 'eins', 1);
    store.add('m1', CHAT_GENERAL, A, 'A', 'zwei', 2);
    store.add('m2', CHAT_GENERAL, A, 'X', 'andere Partie', 3);
    store.add('m1', roomChannel('handel'), A, 'A', 'im Raum', 4);
    const drei = store.add('m1', CHAT_GENERAL, B, 'B', 'drei', 5);
    expect(drei).toEqual({ id: 5, channel: CHAT_GENERAL, empireId: B, name: 'B', text: 'drei', sentAt: 5 });
    expect(store.recent('m1', CHAT_GENERAL, 2).map((m) => [m.id, m.text])).toEqual([
      [2, 'zwei'],
      [5, 'drei'],
    ]);
    expect(store.recent('m1', CHAT_GENERAL, 0)).toEqual([]);
    expect(texts(store.recent('m1', roomChannel('handel'), 10))).toEqual(['im Raum']);
    expect(store.count('m1')).toBe(4);
    expect(store.count()).toBe(5);
    expect(texts(store.fromEmpire('m1', A))).toEqual(['eins', 'zwei', 'im Raum']);
  });

  it('Räume: anlegen, beitreten, verlassen; der letzte nimmt den Raum samt Nachrichten mit', () => {
    const store = ChatStore.open(':memory:');
    expect(store.createRoom('m1', 'handel', 'Handel', A, 1)).toBe(true);
    expect(store.createRoom('m1', 'handel', 'HANDEL', B, 2)).toBe(false);
    expect(store.createRoom('m2', 'handel', 'Handel', B, 2)).toBe(true);
    expect(store.joinRoom('m1', 'handel', B, 3)).toBe('joined');
    expect(store.joinRoom('m1', 'handel', B, 3)).toBe('already');
    expect(store.joinRoom('m1', 'gibtsnicht', B, 3)).toBe('not_found');
    expect(store.roomsOf('m1', A)).toEqual([{ key: 'handel', name: 'Handel', members: 2 }]);
    expect(store.members('m1', 'handel').sort()).toEqual([A, B]);
    store.add('m1', roomChannel('handel'), A, 'A', 'geheim', 4);

    expect(store.leaveRoom('m1', 'handel', A)).toBe(true);
    expect(store.leaveRoom('m1', 'handel', A)).toBe(false);
    expect(store.isMember('m1', 'handel', A)).toBe(false);
    expect(store.recent('m1', roomChannel('handel'), 10)).toHaveLength(1);
    expect(store.leaveRoom('m1', 'handel', B)).toBe(true);
    expect(store.recent('m1', roomChannel('handel'), 10)).toEqual([]);
    expect(store.joinRoom('m1', 'handel', B, 5)).toBe('not_found');
    // Ein neuer Raum gleichen Namens beginnt leer; die andere Partie ist unberührt
    expect(store.createRoom('m1', 'handel', 'Handel', C, 6)).toBe(true);
    expect(store.recent('m1', roomChannel('handel'), 10)).toEqual([]);
    expect(store.isMember('m2', 'handel', B)).toBe(true);
  });

  it('Konto löschen: Nachrichten, Mitgliedschaften und Blockierungen in beide Richtungen weg, Meldungen ohne Melder-Namen', () => {
    const store = ChatStore.open(':memory:');
    store.add('m1', CHAT_GENERAL, A, 'A', 'eins', 1);
    store.add('m2', CHAT_GENERAL, A, 'A', 'woanders', 2);
    store.add('m1', CHAT_GENERAL, B, 'B', 'zwei', 3);
    store.createRoom('m1', 'solo', 'Solo', A, 1);
    store.createRoom('m1', 'zwei', 'Zwei', A, 1);
    store.joinRoom('m1', 'zwei', B, 1);
    store.block('m1', A, B, 1);
    store.block('m1', B, A, 1);
    store.block('m1', C, B, 1);
    const id = store.addReport('m1', { at: 1, reporterId: A, reporterName: 'A', reportedId: B, reportedName: 'B', reason: 'Spam', context: [] });

    store.removeEmpire('m1', A);
    expect(texts(store.recent('m1', CHAT_GENERAL, 10))).toEqual(['zwei']);
    expect(texts(store.recent('m2', CHAT_GENERAL, 10))).toEqual(['woanders']);
    expect(store.joinRoom('m1', 'solo', B, 2)).toBe('not_found');
    expect(store.roomsOf('m1', B)).toEqual([{ key: 'zwei', name: 'Zwei', members: 1 }]);
    expect(store.blockedBy('m1', B)).toEqual([]);
    expect(store.blockedBy('m1', C)).toEqual([B]);
    expect(store.reports('m1', 10)).toMatchObject([{ id, reporterId: A, reporterName: null, reportedName: 'B' }]);
    // Nummerierung läuft weiter
    expect(store.add('m1', CHAT_GENERAL, B, 'B', 'drei', 4).id).toBe(4);
  });

  it('Meldungen: neueste zuerst, offene zählen, erledigt markieren', () => {
    const store = ChatStore.open(':memory:');
    const context = [{ id: 1, channel: CHAT_GENERAL, empireId: B, name: 'B', text: 'böse', sentAt: 1 }];
    const first = store.addReport('m1', { at: 10, reporterId: A, reporterName: 'A', reportedId: B, reportedName: 'B', reason: 'eins', context });
    const second = store.addReport('m1', { at: 20, reporterId: A, reporterName: 'A', reportedId: C, reportedName: 'C', reason: 'zwei', context: [] });
    store.addReport('m2', { at: 30, reporterId: A, reporterName: 'A', reportedId: C, reportedName: 'C', reason: 'woanders', context: [] });
    expect(store.reports('m1', 10).map((r) => r.id)).toEqual([second, first]);
    expect(store.reports('m1', 10)[1]).toEqual({
      id: first,
      at: 10,
      reporterId: A,
      reporterName: 'A',
      reportedId: B,
      reportedName: 'B',
      reason: 'eins',
      context,
      handledAt: null,
    });
    expect(store.openReports('m1')).toBe(2);
    expect(store.reportsSince('m1', A, 15)).toBe(1);
    expect(store.reportsBy('m1', A)).toEqual([
      { at: 10, reportedName: 'B', reason: 'eins' },
      { at: 20, reportedName: 'C', reason: 'zwei' },
    ]);
    expect(store.markHandled('m1', first, 50)).toBe(true);
    expect(store.markHandled('m1', first, 60)).toBe(false);
    expect(store.markHandled('m2', second, 60)).toBe(false);
    expect(store.openReports('m1')).toBe(1);
    expect(store.reports('m1', 10)[1]!.handledAt).toBe(50);
  });

  it('räumt alte Nachrichten und alte Meldungen auf, auch unerledigte (Phase 138)', () => {
    const store = ChatStore.open(':memory:');
    store.add('m1', CHAT_GENERAL, A, 'A', 'alt', 100);
    store.add('m1', CHAT_GENERAL, A, 'A', 'neu', 200);
    const done = store.addReport('m1', { at: 100, reporterId: A, reporterName: 'A', reportedId: B, reportedName: 'B', reason: 'x', context: [] });
    store.addReport('m1', { at: 100, reporterId: A, reporterName: 'A', reportedId: B, reportedName: 'B', reason: 'offen', context: [] });
    store.markHandled('m1', done, 120);
    store.addReport('m1', { at: 160, reporterId: A, reporterName: 'A', reportedId: B, reportedName: 'B', reason: 'frisch', context: [] });
    expect(store.prune(150)).toBe(1);
    expect(texts(store.recent('m1', CHAT_GENERAL, 10))).toEqual(['neu']);
    expect(store.reports('m1', 10).map((r) => r.reason)).toEqual(['frisch']);
  });

  it('Phase 138: auch abgeschlossene Seasons verlieren ihren Chat nach der Frist', () => {
    const store = ChatStore.open(':memory:');
    store.add('alt', CHAT_GENERAL, A, 'A', 'archiviert', 100);
    store.add('m1', CHAT_GENERAL, A, 'A', 'abgelaufen', 100);
    store.addReport('alt', { at: 100, reporterId: A, reporterName: 'A', reportedId: B, reportedName: 'B', reason: 'x', context: [] });
    expect(store.prune(150)).toBe(2);
    expect(texts(store.recent('alt', CHAT_GENERAL, 10))).toEqual([]);
    expect(texts(store.recent('m1', CHAT_GENERAL, 10))).toEqual([]);
    expect(store.reports('alt', 10)).toEqual([]);
  });

  it('bleibt in der Datei über einen Neustart erhalten', () => {
    const file = tempFile('chat.db');
    const first = ChatStore.open(file);
    first.add('m1', CHAT_GENERAL, A, 'A', 'bleibt', 1);
    first.createRoom('m1', 'handel', 'Handel', A, 1);
    first.close();
    const second = ChatStore.open(file);
    expect(texts(second.recent('m1', CHAT_GENERAL, 10))).toEqual(['bleibt']);
    expect(second.isMember('m1', 'handel', A)).toBe(true);
    second.close();
  });

  it('übernimmt eine Datenbank aus Phase 35: alte Nachrichten gehören zum allgemeinen Chat', () => {
    const file = tempFile('chat.db');
    mkdirSync(dirname(file), { recursive: true });
    const old = new DatabaseSync(file);
    old.exec(`
      CREATE TABLE chat (id INTEGER PRIMARY KEY AUTOINCREMENT, match_id TEXT NOT NULL, empire_id TEXT NOT NULL,
        name TEXT NOT NULL, text TEXT NOT NULL, sent_at INTEGER NOT NULL);
      INSERT INTO chat (match_id, empire_id, name, text, sent_at) VALUES ('m1', 'empire-01', 'A', 'von früher', 1);
      PRAGMA user_version = 1;
    `);
    old.close();
    const store = ChatStore.open(file);
    expect(store.recent('m1', CHAT_GENERAL, 10)).toEqual([{ id: 1, channel: CHAT_GENERAL, empireId: A, name: 'A', text: 'von früher', sentAt: 1 }]);
    expect(store.add('m1', CHAT_GENERAL, A, 'A', 'neu', 2).id).toBe(2);
    store.close();
  });
});

describe('Chat-Dienst', () => {
  it('Sichtbarkeit: allgemein für alle, Räume nur für Mitglieder, Direktnachrichten nur für die beiden', () => {
    const { chat } = service();
    expect(chat.room(A, 'create', '#Handel', 1)).toEqual({ ok: true, channel: 'room:handel' });
    const general = chat.send(A, CHAT_GENERAL, 'an alle', 2);
    const inRoom = chat.send(A, 'room:handel', 'im Raum', 3);
    const dm = chat.send(A, dmChannel(A, B), 'privat', 4);
    if (!general.ok || !inRoom.ok || !dm.ok) throw new Error('senden');
    expect(dm.message).toMatchObject({ channel: 'dm:empire-01:empire-02', name: 'Alpha', text: 'privat' });

    expect([A, B, C].map((v) => chat.canSee(v, general.message))).toEqual([true, true, true]);
    expect([A, B, C].map((v) => chat.canSee(v, inRoom.message))).toEqual([true, false, false]);
    expect([A, B, C].map((v) => chat.canSee(v, dm.message))).toEqual([true, true, false]);
    expect(texts(chat.history(A))).toEqual(['an alle', 'im Raum', 'privat']);
    expect(texts(chat.history(B))).toEqual(['an alle', 'privat']);
    expect(texts(chat.history(C))).toEqual(['an alle']);
    expect(chat.channelHistory(C, 'room:handel')).toEqual([]);
    expect(chat.channelHistory(C, dmChannel(A, B))).toEqual([]);

    // Nach dem Beitritt sieht C den bisherigen Verlauf des Raums
    expect(chat.room(C, 'join', 'HANDEL', 5)).toEqual({ ok: true, channel: 'room:handel' });
    expect(texts(chat.channelHistory(C, 'room:handel'))).toEqual(['im Raum']);
    expect(chat.state(C).rooms).toEqual([{ key: 'handel', name: 'Handel', members: 2 }]);
  });

  it('Senden nur in eigene Kanäle; Direktnachrichten nur an andere Menschen', () => {
    const { chat } = service();
    expect(chat.send(A, CHAT_GENERAL, '   ', 1)).toEqual({ ok: false, code: 'INVALID_CHAT' });
    expect(chat.send('empire-99', CHAT_GENERAL, 'Hi', 1)).toEqual({ ok: false, code: 'INVALID_CHAT' });
    expect(chat.send(A, 'kanal', 'Hi', 1)).toEqual({ ok: false, code: 'NOT_IN_CHANNEL' });
    expect(chat.send(A, 'room:handel', 'Hi', 1)).toEqual({ ok: false, code: 'NOT_IN_CHANNEL' });
    expect(chat.send(C, dmChannel(A, B), 'Hi', 1)).toEqual({ ok: false, code: 'NOT_IN_CHANNEL' });
    expect(chat.send(A, dmChannel(A, AI), 'Hi', 1)).toEqual({ ok: false, code: 'INVALID_TARGET' });
    expect(chat.send(A, dmChannel(A, 'empire-99'), 'Hi', 1)).toEqual({ ok: false, code: 'INVALID_TARGET' });
    const sent = chat.send(A, CHAT_GENERAL, ' Hallo‮ Welt ', 99);
    expect(sent).toEqual({ ok: true, message: { id: 1, channel: CHAT_GENERAL, empireId: A, name: 'Alpha', text: 'Hallo Welt', sentAt: 99 } });
  });

  it('Blockieren: Nachrichten des Blockierten verschwinden überall, Direktnachrichten von ihm werden neutral abgelehnt', () => {
    const { chat } = service();
    chat.room(A, 'create', 'handel', 1);
    chat.room(B, 'join', 'handel', 1);
    chat.send(B, CHAT_GENERAL, 'B allgemein', 2);
    chat.send(B, 'room:handel', 'B im Raum', 3);
    chat.send(B, dmChannel(A, B), 'B privat', 4);
    chat.send(A, dmChannel(A, B), 'A privat', 5);

    expect(chat.block(A, B, true, 6)).toEqual({ ok: true });
    expect(chat.state(A).blocked).toEqual([{ empireId: B, name: 'Beta' }]);
    expect(texts(chat.history(A))).toEqual(['A privat']);
    const later = chat.send(B, CHAT_GENERAL, 'später', 7);
    if (!later.ok) throw new Error('senden');
    expect(chat.canSee(A, later.message)).toBe(false);
    expect(chat.canSee(C, later.message)).toBe(true);
    // B erfährt nichts vom Blockieren außer der neutralen Ablehnung; A muss erst freigeben
    expect(chat.send(B, dmChannel(A, B), 'Hallo?', 8)).toEqual({ ok: false, code: 'DM_REFUSED' });
    expect(chat.send(A, dmChannel(A, B), 'doch', 8)).toEqual({ ok: false, code: 'TARGET_BLOCKED' });
    expect(chat.state(B).blocked).toEqual([]);
    // Raumnachrichten von B gehen weiter an andere
    expect(chat.send(B, 'room:handel', 'weiter', 9).ok).toBe(true);

    expect(chat.block(A, B, false, 10)).toEqual({ ok: true });
    expect(texts(chat.history(A))).toEqual(['B allgemein', 'B im Raum', 'B privat', 'A privat', 'später', 'weiter']);
    expect(chat.block(A, A, true, 11)).toEqual({ ok: false, code: 'INVALID_TARGET' });
    expect(chat.block(A, 'empire-99', true, 11)).toEqual({ ok: false, code: 'INVALID_TARGET' });
  });

  it('Räume: Fehlerfälle und Grenze je Spieler', () => {
    const { chat } = service({ roomsPerPlayer: 2 });
    expect(chat.room(A, 'create', 'x', 1)).toEqual({ ok: false, code: 'INVALID_ROOM' });
    expect(chat.room(A, 'create', 'zwei Wörter', 1)).toEqual({ ok: false, code: 'INVALID_ROOM' });
    expect(chat.room(A, 'join', 'leer', 1)).toEqual({ ok: false, code: 'ROOM_NOT_FOUND' });
    expect(chat.room(A, 'leave', 'leer', 1)).toEqual({ ok: false, code: 'NOT_IN_CHANNEL' });
    expect(chat.room(A, 'create', 'eins', 1).ok).toBe(true);
    expect(chat.room(B, 'create', 'Eins', 1)).toEqual({ ok: false, code: 'ROOM_EXISTS' });
    expect(chat.room(A, 'create', 'zwei', 1).ok).toBe(true);
    expect(chat.room(A, 'create', 'drei', 1)).toEqual({ ok: false, code: 'ROOM_LIMIT' });
    // Schon Mitglied: nochmal beitreten zählt nicht gegen die Grenze
    expect(chat.room(A, 'join', 'eins', 1)).toEqual({ ok: true, channel: 'room:eins' });
    expect(chat.room(A, 'leave', 'eins', 1)).toEqual({ ok: true, channel: 'room:eins' });
    expect(chat.room(A, 'create', 'drei', 1).ok).toBe(true);
    expect(chat.roomMembers('drei')).toEqual([A]);
  });

  it('Melden: Grund nötig, Kontext aus dem, was der Melder sehen konnte, Grenze je Stunde', () => {
    const { chat } = service({ reportsPerHour: 2 });
    chat.room(B, 'create', 'geheim', 1);
    chat.send(B, CHAT_GENERAL, 'öffentlich', 2);
    chat.send(B, 'room:geheim', 'nur im Raum', 3);
    chat.send(B, dmChannel(B, C), 'an Gamma', 4);
    chat.send(B, dmChannel(A, B), 'an Alpha', 5);

    expect(chat.report(A, B, '   ', 10)).toEqual({ ok: false, code: 'INVALID_REPORT' });
    expect(chat.report(A, A, 'ich', 10)).toEqual({ ok: false, code: 'INVALID_TARGET' });
    expect(chat.report(A, 'empire-99', 'wer', 10)).toEqual({ ok: false, code: 'INVALID_TARGET' });
    const first = chat.report(A, B, ' Beleidigung ', 10);
    expect(first).toMatchObject({ ok: true });
    const [report] = chat.reports();
    expect(report).toMatchObject({ reporterId: A, reporterName: 'Alpha', reportedId: B, reportedName: 'Beta', reason: 'Beleidigung', handledAt: null });
    expect(texts(report!.context)).toEqual(['öffentlich', 'an Alpha']);
    expect(chat.openReports()).toBe(1);

    expect(chat.report(A, C, 'zwei', 20).ok).toBe(true);
    expect(chat.report(A, C, 'drei', 30)).toEqual({ ok: false, code: 'REPORT_RATE_LIMITED' });
    expect(chat.report(B, C, 'anderer Melder', 30).ok).toBe(true);
    expect(chat.report(A, C, 'eine Stunde später', 10 + 60 * 60 * 1000 + 1).ok).toBe(true);

    expect(chat.markHandled(first.ok ? first.id! : 0, 40)).toBe(true);
    expect(chat.openReports()).toBe(3);
  });

  it('Kontext einer Meldung ist auf die letzten Nachrichten begrenzt', () => {
    const { chat } = service();
    for (let i = 1; i <= REPORT_CONTEXT_MESSAGES + 5; i++) chat.send(B, CHAT_GENERAL, `n${i}`, i);
    chat.report(A, B, 'Spam', 100);
    const context = chat.reports()[0]!.context;
    expect(context).toHaveLength(REPORT_CONTEXT_MESSAGES);
    expect(context.at(-1)!.text).toBe(`n${REPORT_CONTEXT_MESSAGES + 5}`);
  });

  it('Verlauf je Kanal nach der Grenze CHAT_HISTORY; 0 schickt keinen Verlauf', () => {
    const { chat } = service({ history: 2 });
    for (const text of ['a', 'b', 'c']) chat.send(A, CHAT_GENERAL, text, 1);
    chat.send(A, dmChannel(A, B), 'privat', 2);
    expect(texts(chat.history(B))).toEqual(['b', 'c', 'privat']);
    expect(service({ history: 0 }).chat.history(A)).toEqual([]);
  });

  it('Export: eigene Nachrichten, Räume, Blockierliste und Meldungen', () => {
    const { chat } = service();
    chat.room(A, 'create', 'Handel', 1);
    chat.send(A, CHAT_GENERAL, 'hallo', 2);
    chat.send(B, CHAT_GENERAL, 'fremd', 3);
    chat.block(A, C, true, 4);
    chat.report(A, B, 'Spam', 5);
    expect(chat.exportFor(A)).toMatchObject({
      chat: [{ text: 'hallo' }],
      chatRooms: ['Handel'],
      chatBlocked: [{ empireId: C, name: 'Gamma' }],
      chatReports: [{ at: 5, reportedName: 'Beta', reason: 'Spam' }],
    });
  });
});

describe('Allianz-Kanal (Phase 91)', () => {
  it('nur Mitglieder laut Spielstand schreiben und lesen; der Verlauf beim Beitritt enthält ihn', () => {
    const { chat, empires } = service();
    empires.set(A, { name: 'Alpha', isAI: false, allianceId: 1 });
    empires.set(B, { name: 'Beta', isAI: false, allianceId: 1 });
    const channel = allianceChannel(1);
    const sent = chat.send(A, channel, 'Nur für uns', 1);
    if (!sent.ok) throw new Error('Senden');
    expect(chat.send(C, channel, 'Darf ich?', 2)).toEqual({ ok: false, code: 'NOT_IN_CHANNEL' });
    expect(chat.canSee(B, sent.message)).toBe(true);
    expect(chat.canSee(C, sent.message)).toBe(false);
    expect(texts(chat.history(B))).toEqual(['Nur für uns']);
    expect(chat.history(C)).toEqual([]);
    expect(chat.allianceChannelOf(A)).toBe(channel);
    expect(chat.allianceChannelOf(C)).toBeNull();
    // Wer die Allianz verlässt, sieht den Kanal nicht mehr
    empires.set(B, { name: 'Beta', isAI: false });
    expect(chat.canSee(B, sent.message)).toBe(false);
  });
});

describe('Chat im Raum', () => {
  it('der Allianz-Kanal folgt den Allianzen im Spielstand', () => {
    const room = GameRoom.create(1, 3, options());
    const a = room.join('Alpha', 'terran');
    const b = room.join('Beta', 'terran');
    if (!a.ok || !b.ok) throw new Error('Beitritt');
    expect(room.act(a.empireId, { type: 'ALLIANCE_FOUND', empireId: a.empireId, name: 'Sternenbund', tag: 'SB' }).ok).toBe(true);
    expect(room.chat.send(a.empireId, allianceChannel(1), 'Willkommen', 1).ok).toBe(true);
    expect(room.chat.send(b.empireId, allianceChannel(1), 'Hallo', 2).ok).toBe(false);
    room.act(a.empireId, { type: 'ALLIANCE_INVITE', empireId: a.empireId, targetId: b.empireId });
    room.act(b.empireId, { type: 'ALLIANCE_ACCEPT', empireId: b.empireId, allianceId: 1 });
    expect(texts(room.chat.channelHistory(b.empireId, allianceChannel(1)))).toEqual(['Willkommen']);
  });

  it('Namen kommen aus dem Spielstand; KI-Imperien bekommen keine Direktnachrichten', () => {
    const room = GameRoom.create(1, 3, options());
    const joined = room.join('Alpha', 'terran');
    if (!joined.ok) throw new Error('Beitritt');
    expect(room.chat.send(joined.empireId, CHAT_GENERAL, 'Hallo', 1)).toMatchObject({ ok: true, message: { name: 'Alpha' } });
    expect(room.chat.send(joined.empireId, dmChannel(joined.empireId, 'empire-01'), 'Hi', 1)).toEqual({ ok: false, code: 'INVALID_TARGET' });
  });

  it('Spielstand enthält keinen Chat; der Chat liegt in der Datenbank der Partie', () => {
    const store = ChatStore.open(':memory:');
    const room = GameRoom.create(1, 3, options({ history: 10 }, store));
    const joined = room.join('Alpha', 'terran');
    if (!joined.ok) throw new Error('Beitritt');
    room.chat.send(joined.empireId, CHAT_GENERAL, 'gespeichert', 5);
    const snapshot = room.snapshot();
    expect(snapshot).not.toHaveProperty('chat');
    expect(texts(store.recent(room.matchId, CHAT_GENERAL, 10))).toEqual(['gespeichert']);
    const checked = checkSnapshot(JSON.parse(JSON.stringify(snapshot)));
    if (!checked.ok) throw new Error('Speicherdatei');
    const loaded = GameRoom.fromSnapshot(checked.snapshot, options({ history: 10 }, store));
    expect(texts(loaded.chat.history(joined.empireId))).toEqual(['gespeichert']);
  });

  it('Spielstand bis Phase 34 mit Chat lädt weiter; der alte Chat wird ignoriert', () => {
    const room = GameRoom.create(1, 3, options());
    const old = {
      ...JSON.parse(JSON.stringify(room.snapshot())),
      chat: [{ id: 1, empireId: 'empire-01', name: 'A', text: 'von früher', sentAt: 1 }],
    };
    const checked = checkSnapshot(old);
    if (!checked.ok) throw new Error('Speicherdatei');
    expect(checked.snapshot).not.toHaveProperty('chat');
    const store = ChatStore.open(':memory:');
    const loaded = GameRoom.fromSnapshot(checked.snapshot, options({}, store));
    expect(loaded.state.tick).toBe(room.state.tick);
    expect(store.count()).toBe(0);
    expect(loaded.snapshot()).not.toHaveProperty('chat');
  });
});

describe('Reaktionen (Phase 118)', () => {
  const send = (chat: ChatService, from: EmpireId, channel: string, text: string, at: number) => {
    const sent = chat.send(from, channel, text, at);
    if (!sent.ok) throw new Error(`Senden: ${sent.code}`);
    return sent.message;
  };

  it('setzen und entfernen, Reihenfolge des Satzes, Namen aus dem Spielstand, Grenze je Nachricht und Konto', () => {
    const { chat, empires } = service();
    const msg = send(chat, A, CHAT_GENERAL, 'Angriff um 20 Uhr', 1);
    expect(chat.react(B, msg.id, 'fire', true, 2)).toMatchObject({ ok: true, changed: true });
    expect(chat.react(C, msg.id, 'like', true, 3)).toMatchObject({ ok: true, changed: true });
    expect(chat.react(B, msg.id, 'like', true, 4)).toMatchObject({ ok: true, changed: true });
    // doppelt setzen ändert nichts
    expect(chat.react(B, msg.id, 'like', true, 5)).toMatchObject({ ok: true, changed: false });
    expect(chat.reactionsOf(A, msg.id)).toEqual([
      { emoji: 'like', by: [{ empireId: C, name: 'Gamma' }, { empireId: B, name: 'Beta' }] },
      { emoji: 'fire', by: [{ empireId: B, name: 'Beta' }] },
    ]);
    // Umbenennung erscheint sofort
    empires.set(B, { name: 'Beta Prime', isAI: false });
    expect(chat.reactionsOf(A, msg.id)[1]!.by[0]!.name).toBe('Beta Prime');

    expect(chat.react(B, msg.id, 'wow', true, 6)).toMatchObject({ ok: true, changed: true });
    expect(CHAT_REACTIONS_PER_MESSAGE).toBe(3);
    expect(chat.react(B, msg.id, 'sad', true, 7)).toEqual({ ok: false, code: 'REACTION_LIMIT' });
    expect(chat.react(B, msg.id, 'fire', false, 8)).toMatchObject({ ok: true, changed: true });
    expect(chat.react(B, msg.id, 'fire', false, 9)).toMatchObject({ ok: true, changed: false });
    expect(chat.react(B, msg.id, 'sad', true, 10)).toMatchObject({ ok: true, changed: true });
    expect(chat.reactionsOf(C, msg.id).map((r) => r.emoji)).toEqual(['like', 'wow', 'sad']);

    // Verlauf und Nachladen liefern die Reaktionen mit; Nachrichten ohne Reaktionen bleiben ohne Feld
    const plain = send(chat, B, CHAT_GENERAL, 'ok', 11);
    const history = chat.channelHistory(C, CHAT_GENERAL);
    expect(history.find((m) => m.id === msg.id)?.reactions?.map((r) => r.emoji)).toEqual(['like', 'wow', 'sad']);
    expect(history.find((m) => m.id === plain.id)).not.toHaveProperty('reactions');
    expect(chat.older(C, CHAT_GENERAL, plain.id).messages[0]!.reactions).toHaveLength(3);
  });

  it('nur auf sichtbare Nachrichten: Direktgespräche, Räume und Allianz-Kanal', () => {
    const { chat, empires } = service();
    const dm = send(chat, A, dmChannel(A, B), 'psst', 1);
    expect(chat.react(B, dm.id, 'love', true, 2)).toMatchObject({ ok: true });
    expect(chat.react(C, dm.id, 'love', true, 3)).toEqual({ ok: false, code: 'NOT_IN_CHANNEL' });
    expect(chat.react(C, 999, 'love', true, 3)).toEqual({ ok: false, code: 'NOT_IN_CHANNEL' });

    chat.room(A, 'create', 'Handel', 4);
    const inRoom = send(chat, A, roomChannel('handel'), 'Erz gegen Kristall', 5);
    expect(chat.react(B, inRoom.id, 'like', true, 6)).toEqual({ ok: false, code: 'NOT_IN_CHANNEL' });
    chat.room(B, 'join', 'Handel', 7);
    expect(chat.react(B, inRoom.id, 'like', true, 8)).toMatchObject({ ok: true });

    empires.set(A, { name: 'Alpha', isAI: false, allianceId: 1 });
    empires.set(B, { name: 'Beta', isAI: false, allianceId: 1 });
    const ally = send(chat, A, allianceChannel(1), 'Nur für uns', 9);
    expect(chat.react(B, ally.id, 'laugh', true, 10)).toMatchObject({ ok: true });
    expect(chat.react(C, ally.id, 'laugh', true, 11)).toEqual({ ok: false, code: 'NOT_IN_CHANNEL' });
    expect(chat.history(B).find((m) => m.id === ally.id)?.reactions).toEqual([{ emoji: 'laugh', by: [{ empireId: B, name: 'Beta' }] }]);
  });

  it('Reaktionen Blockierter zählen für den Blockierenden nicht', () => {
    const { chat } = service();
    const msg = send(chat, A, CHAT_GENERAL, 'hallo', 1);
    chat.react(B, msg.id, 'like', true, 2);
    chat.react(C, msg.id, 'like', true, 3);
    chat.block(A, C, true, 4);
    expect(chat.reactionsOf(A, msg.id)).toEqual([{ emoji: 'like', by: [{ empireId: B, name: 'Beta' }] }]);
    expect(chat.reactionsOf(B, msg.id)[0]!.by).toHaveLength(2);
    chat.react(B, msg.id, 'like', false, 5);
    expect(chat.reactionsOf(A, msg.id)).toEqual([]);
  });

  it('verschwinden mit ihrer Nachricht: leerer Raum, gelöschtes Konto, Aufräumen; Export enthält die eigenen', () => {
    const { chat, store } = service();
    chat.room(A, 'create', 'Handel', 1);
    const inRoom = send(chat, A, roomChannel('handel'), 'weg', 2);
    chat.react(A, inRoom.id, 'like', true, 3);
    const fromB = send(chat, B, CHAT_GENERAL, 'von Beta', 4);
    const fromC = send(chat, C, CHAT_GENERAL, 'von Gamma', 5);
    chat.react(A, fromB.id, 'love', true, 6);
    chat.react(C, fromB.id, 'love', true, 7);
    chat.react(B, fromC.id, 'wow', true, 8);
    expect(chat.exportFor(B).chatReactions).toEqual([{ at: 8, messageId: fromC.id, emoji: 'wow' }]);

    chat.room(A, 'leave', 'Handel', 9);
    expect(store.reactions('m1', [inRoom.id])).toEqual([]);

    // Beta löscht sein Konto: Reaktionen auf seine Nachricht und seine eigenen sind weg
    chat.removeEmpire(B);
    expect(store.reactions('m1', [fromB.id, fromC.id])).toEqual([]);

    chat.react(A, fromC.id, 'fire', true, 10);
    store.prune(6);
    expect(store.reactions('m1', [fromC.id])).toEqual([]);
  });
});
