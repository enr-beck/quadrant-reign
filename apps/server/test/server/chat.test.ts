import { afterEach, describe, expect, it } from 'vitest';
import { CHAT_OLDER_PAGE_SIZE } from '@quadrant-reign/game-core';
import { saves, start, connect, closeAll, resetSaves, room } from './helpers';

// Spielserver: Chat
afterEach(closeAll);

describe('Chat', () => {
  it('Verlauf nach dem Beitritt, neue Nachrichten an alle, Name vom Server', async () => {
    await start();
    const alpha = await connect();
    const alphaHistory = alpha.next('CHAT_HISTORY');
    const { playerId } = await alpha.join('Alpha');
    expect((await alphaHistory).messages).toEqual([]);
    const beta = await connect();
    await beta.join('Beta');

    const toAlpha = alpha.next('CHAT_MESSAGE');
    const toBeta = beta.next('CHAT_MESSAGE');
    resetSaves();
    alpha.send({ type: 'CHAT_SEND', channel: 'general', text: '  Hallo\nGalaxis  ', empireId: 'empire-99', name: 'Fake' });
    const { message } = await toBeta;
    expect(message).toMatchObject({ id: 1, channel: 'general', empireId: playerId, name: 'Alpha', text: 'Hallo Galaxis' });
    expect((await toAlpha).message).toEqual(message);
    // Der Chat liegt in der eigenen Datenbank; der Spielstand wird dafür nicht gespeichert
    expect(saves).toBe(0);

    // Wer später kommt oder neu verbindet, bekommt den Verlauf
    const gamma = await connect();
    const history = gamma.next('CHAT_HISTORY');
    await gamma.join('Gamma');
    expect((await history).messages).toEqual([message]);
  });

  it('lehnt leere und zu lange Nachrichten und Chat vor dem Beitritt ab', async () => {
    await start();
    const c = await connect();
    c.send({ type: 'CHAT_SEND', channel: 'general', text: 'Hi' });
    expect((await c.next('ERROR')).code).toBe('NOT_JOINED');
    await c.join('Alpha');
    c.send({ type: 'CHAT_SEND', channel: 'general', text: '   ' });
    expect((await c.next('ERROR')).code).toBe('INVALID_CHAT');
    c.send({ type: 'CHAT_SEND', channel: 'general', text: 'x'.repeat(301) });
    expect((await c.next('ERROR')).code).toBe('INVALID_CHAT');
    expect(c.messages.some((m) => m.type === 'CHAT_MESSAGE')).toBe(false);
  });

  it('begrenzt Chatnachrichten je Verbindung, ohne zu trennen', async () => {
    await start(60_000, { chatBurst: 2, chatMessagesPerMinute: 1 });
    const c = await connect();
    await c.join('Alpha');
    for (const text of ['eins', 'zwei', 'drei']) c.send({ type: 'CHAT_SEND', channel: 'general', text });
    expect((await c.next('ERROR')).code).toBe('CHAT_RATE_LIMITED');
    // Aktionen laufen weiter
    c.send({ type: 'ACTION', requestId: 1, action: { type: 'ANNEX_QUADRANTS', empireId: 'x', count: 1 } });
    expect((await c.next('ACTION_RESULT')).result.ok).toBe(true);
    expect(c.messages.filter((m) => m.type === 'CHAT_MESSAGE')).toHaveLength(2);
    expect(c.closeCode).toBeNull();
  });

  it('beim Beitritt eigene Räume und Blockierliste', async () => {
    await start();
    const c = await connect();
    const state = c.next('CHAT_STATE');
    await c.join('Alpha');
    expect(await state).toEqual({ type: 'CHAT_STATE', rooms: [], blocked: [] });
  });

  it('Räume: anlegen, beitreten, Nachrichten nur an Mitglieder, verlassen', async () => {
    await start();
    const a = await connect();
    await a.join('Alpha');
    const b = await connect();
    await b.join('Beta');
    const c = await connect();
    await c.join('Gamma');

    const created = a.next('CHAT_RESULT');
    const aState = a.next('CHAT_STATE');
    a.send({ type: 'CHAT_ROOM', requestId: 1, op: 'create', room: '#Bund' });
    expect(await created).toEqual({ type: 'CHAT_RESULT', requestId: 1, result: { ok: true, channel: 'room:bund' } });
    expect((await aState).rooms).toEqual([{ key: 'bund', name: 'Bund', members: 1 }]);

    const toA = a.next('CHAT_MESSAGE');
    a.send({ type: 'CHAT_SEND', channel: 'room:bund', text: 'nur für uns' });
    expect((await toA).message.text).toBe('nur für uns');

    // Beitritt: Verlauf des Raums für den Neuen, neue Mitgliederzahl für die anderen
    const joined = b.next('CHAT_RESULT');
    const roomHistory = b.next('CHAT_HISTORY');
    const aUpdate = a.next('CHAT_STATE');
    b.send({ type: 'CHAT_ROOM', requestId: 2, op: 'join', room: 'bund' });
    expect((await joined).result).toEqual({ ok: true, channel: 'room:bund' });
    const history = await roomHistory;
    expect(history.channel).toBe('room:bund');
    expect(history.messages.map((m) => m.text)).toEqual(['nur für uns']);
    expect((await aUpdate).rooms).toEqual([{ key: 'bund', name: 'Bund', members: 2 }]);

    const toB = b.next('CHAT_MESSAGE');
    const general = c.next('CHAT_MESSAGE');
    a.send({ type: 'CHAT_SEND', channel: 'room:bund', text: 'zweite' });
    expect((await toB).message.text).toBe('zweite');
    c.send({ type: 'CHAT_SEND', channel: 'general', text: 'öffentlich' });
    expect((await general).message.text).toBe('öffentlich');
    expect(c.messages.some((m) => m.type === 'CHAT_MESSAGE' && m.message.channel === 'room:bund')).toBe(false);

    // Wer nicht Mitglied ist, schreibt nicht hinein; unbekannte Räume gibt es nicht
    c.send({ type: 'CHAT_SEND', channel: 'room:bund', text: 'rein?' });
    expect((await c.next('ERROR')).code).toBe('NOT_IN_CHANNEL');
    const missing = c.next('CHAT_RESULT');
    c.send({ type: 'CHAT_ROOM', requestId: 3, op: 'join', room: 'gibtsnicht' });
    expect((await missing).result).toEqual({ ok: false, code: 'ROOM_NOT_FOUND' });

    const left = b.next('CHAT_RESULT');
    const bState = b.next('CHAT_STATE');
    b.send({ type: 'CHAT_ROOM', requestId: 4, op: 'leave', room: 'bund' });
    expect((await left).result).toEqual({ ok: true, channel: 'room:bund' });
    expect((await bState).rooms).toEqual([]);
  });

  it('Direktnachrichten nur an die beiden; Blockieren und neutrale Ablehnung', async () => {
    await start();
    const a = await connect();
    const wa = await a.join('Alpha');
    const b = await connect();
    const wb = await b.join('Beta');
    const c = await connect();
    await c.join('Gamma');
    const dm = wa.playerId < wb.playerId ? `dm:${wa.playerId}:${wb.playerId}` : `dm:${wb.playerId}:${wa.playerId}`;

    const toB = b.next('CHAT_MESSAGE');
    const toA = a.next('CHAT_MESSAGE');
    a.send({ type: 'CHAT_SEND', channel: dm, text: 'psst' });
    expect((await toB).message).toMatchObject({ channel: dm, text: 'psst' });
    await toA;
    expect(c.messages.some((m) => m.type === 'CHAT_MESSAGE')).toBe(false);

    // B blockiert A: neuer Verlauf ohne A, A bekommt nur eine neutrale Ablehnung
    const blocked = b.next('CHAT_RESULT');
    const bState = b.next('CHAT_STATE');
    const bHistory = b.next('CHAT_HISTORY');
    b.send({ type: 'CHAT_BLOCK', requestId: 1, empireId: wa.playerId, block: true });
    expect((await blocked).result).toEqual({ ok: true });
    expect((await bState).blocked).toEqual([{ empireId: wa.playerId, name: 'Alpha' }]);
    const history = await bHistory;
    expect(history.channel).toBeUndefined();
    expect(history.messages).toEqual([]);

    a.send({ type: 'CHAT_SEND', channel: dm, text: 'hallo?' });
    expect((await a.next('ERROR')).code).toBe('DM_REFUSED');
    const toC = c.next('CHAT_MESSAGE');
    a.send({ type: 'CHAT_SEND', channel: 'general', text: 'an alle' });
    expect((await toC).message.text).toBe('an alle');
    expect(b.messages.some((m) => m.type === 'CHAT_MESSAGE' && m.message.text === 'an alle')).toBe(false);

    // Freigeben bringt den Verlauf zurück
    const unblocked = b.next('CHAT_HISTORY');
    b.send({ type: 'CHAT_BLOCK', requestId: 2, empireId: wa.playerId, block: false });
    expect((await unblocked).messages.map((m) => m.text)).toEqual(['psst', 'an alle']);
  });

  it('ältere Nachrichten seitenweise nachladen, ohne Blockierte und nur aus sichtbaren Kanälen (Phase 108)', async () => {
    await start();
    const a = await connect();
    const wa = await a.join('Alpha');
    const b = await connect();
    const wb = await b.join('Beta');
    const c = await connect();
    await c.join('Gamma');
    // 120 Nachrichten direkt über den Dienst (die Ratenbegrenzung je Verbindung gilt hier nicht)
    for (let i = 1; i <= 120; i++) room.chat.send(i % 2 === 1 ? wa.playerId : wb.playerId, 'general', `n${i}`, 1_000 + i);
    const dm = wa.playerId < wb.playerId ? `dm:${wa.playerId}:${wb.playerId}` : `dm:${wb.playerId}:${wa.playerId}`;
    room.chat.send(wa.playerId, dm, 'geheim', 2_000);

    const older = async (client: typeof a, requestId: number, channel: string, beforeId: number) => {
      const page = client.next('CHAT_OLDER_PAGE');
      client.send({ type: 'CHAT_OLDER', requestId, channel, beforeId });
      const msg = await page;
      expect(msg.requestId).toBe(requestId);
      expect(msg.channel).toBe(channel);
      return { ids: msg.messages.map((m) => m.id), next: msg.nextBeforeId };
    };
    const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

    // Seite für Seite bis zum Anfang, älteste zuerst
    expect(CHAT_OLDER_PAGE_SIZE).toBe(50);
    expect(await older(a, 1, 'general', 121)).toEqual({ ids: range(71, 120), next: 71 });
    expect(await older(a, 2, 'general', 71)).toEqual({ ids: range(21, 70), next: 21 });
    expect(await older(a, 3, 'general', 21)).toEqual({ ids: range(1, 20), next: null });
    expect(await older(a, 4, 'general', 1)).toEqual({ ids: [], next: null });

    // Beta blockiert Alpha: Alphas Nachrichten fehlen, geblättert wird trotzdem bis zur kleinsten gelesenen ID
    b.send({ type: 'CHAT_BLOCK', requestId: 5, empireId: wa.playerId, block: true });
    await b.next('CHAT_HISTORY');
    expect(await older(b, 6, 'general', 71)).toEqual({ ids: range(21, 70).filter((id) => id % 2 === 0), next: 21 });

    // Fremde Direktgespräche und Räume ohne Mitgliedschaft bleiben leer
    expect(await older(a, 7, dm, 200)).toEqual({ ids: [121], next: null });
    expect(await older(c, 8, dm, 200)).toEqual({ ids: [], next: null });
    expect(await older(c, 9, 'room:handel', 200)).toEqual({ ids: [], next: null });
  });

  it('Reaktionen: an alle, die die Nachricht sehen, im Verlauf beim Beitritt, Emoji nur aus dem Satz (Phase 118)', async () => {
    await start();
    const a = await connect();
    const wa = await a.join('Alpha');
    const b = await connect();
    const wb = await b.join('Beta');
    const c = await connect();
    await c.join('Gamma');

    const sent = b.next('CHAT_MESSAGE');
    a.send({ type: 'CHAT_SEND', channel: 'general', text: 'Wer kommt mit?' });
    const { message } = await sent;
    await c.next('CHAT_MESSAGE');

    const toA = a.next('CHAT_REACTIONS');
    const toB = b.next('CHAT_REACTIONS');
    const toC = c.next('CHAT_REACTIONS');
    b.send({ type: 'CHAT_REACT', messageId: message.id, emoji: 'like', on: true });
    const update = await toA;
    expect(update).toMatchObject({ messageId: message.id, channel: 'general', reactions: [{ emoji: 'like', by: [{ empireId: wb.playerId, name: 'Beta' }] }] });
    expect((await toC).reactions).toEqual(update.reactions);
    expect((await toB).reactions).toEqual(update.reactions);

    // Emoji außerhalb des Satzes wird schon beim Lesen der Nachricht verworfen
    b.send({ type: 'CHAT_REACT', messageId: message.id, emoji: '💩', on: true });
    expect((await b.next('ERROR')).code).toBe('INVALID_MESSAGE');

    // Grenze je Nachricht und Konto
    const react = async (emoji: 'love' | 'fire', on: boolean) => {
      const own = b.next('CHAT_REACTIONS');
      b.send({ type: 'CHAT_REACT', messageId: message.id, emoji, on });
      return own;
    };
    await react('love', true);
    await react('fire', true);
    b.send({ type: 'CHAT_REACT', messageId: message.id, emoji: 'sad', on: true });
    expect((await b.next('ERROR')).code).toBe('REACTION_LIMIT');

    // Direktgespräch: Unbeteiligte dürfen nicht reagieren und bekommen keine Aktualisierung
    const dm = wa.playerId < wb.playerId ? `dm:${wa.playerId}:${wb.playerId}` : `dm:${wb.playerId}:${wa.playerId}`;
    const dmMsg = b.next('CHAT_MESSAGE');
    a.send({ type: 'CHAT_SEND', channel: dm, text: 'psst' });
    const secret = (await dmMsg).message;
    c.send({ type: 'CHAT_REACT', messageId: secret.id, emoji: 'wow', on: true });
    expect((await c.next('ERROR')).code).toBe('NOT_IN_CHANNEL');
    const dmUpdate = a.next('CHAT_REACTIONS');
    const dmOwn = b.next('CHAT_REACTIONS');
    b.send({ type: 'CHAT_REACT', messageId: secret.id, emoji: 'wow', on: true });
    expect((await dmUpdate).channel).toBe(dm);
    await dmOwn;
    expect(c.messages.some((m) => m.type === 'CHAT_REACTIONS' && m.messageId === secret.id)).toBe(false);

    // Ausschalten
    const off = c.next('CHAT_REACTIONS');
    await react('fire', false);
    expect((await off).reactions.map((r) => r.emoji)).toEqual(['like', 'love']);

    // Wer neu verbindet, bekommt die Reaktionen mit dem Verlauf
    const d = await connect();
    const history = d.next('CHAT_HISTORY');
    await d.join('Delta');
    expect((await history).messages.find((m) => m.id === message.id)?.reactions?.map((r) => r.emoji)).toEqual(['like', 'love']);
  });

  it('Melden: Admins bekommen die Meldung mit Kontext und markieren sie als erledigt', async () => {
    await start(60_000, {}, { adminAccounts: ['Chefin'] });
    const admin = await connect();
    const adminReports = admin.next('ADMIN_CHAT_REPORTS');
    await admin.join('Chefin');
    expect(await adminReports).toEqual({ type: 'ADMIN_CHAT_REPORTS', reports: [], open: 0 });
    const a = await connect();
    await a.join('Alpha');
    const b = await connect();
    const wb = await b.join('Beta');
    const seen = a.next('CHAT_MESSAGE');
    b.send({ type: 'CHAT_SEND', channel: 'general', text: 'böse Worte' });
    await seen;

    const reported = a.next('CHAT_RESULT');
    const update = admin.next('ADMIN_CHAT_REPORTS');
    a.send({ type: 'CHAT_REPORT', requestId: 5, empireId: wb.playerId, reason: 'Beleidigung' });
    expect((await reported).result).toEqual({ ok: true });
    const { reports, open } = await update;
    expect(open).toBe(1);
    expect(reports[0]).toMatchObject({ reporterName: 'Alpha', reportedName: 'Beta', reason: 'Beleidigung', handledAt: null });
    expect(reports[0]!.context.map((m) => m.text)).toEqual(['böse Worte']);
    expect(a.messages.some((m) => m.type === 'ADMIN_CHAT_REPORTS')).toBe(false);

    // Nur Admins dürfen erledigen
    a.send({ type: 'ADMIN_CHAT_REPORT_DONE', id: reports[0]!.id });
    expect((await a.next('ERROR')).code).toBe('NOT_ADMIN');
    const done = admin.next('ADMIN_CHAT_REPORTS');
    admin.send({ type: 'ADMIN_CHAT_REPORT_DONE', id: reports[0]!.id });
    expect((await done).open).toBe(0);

    const invalid = a.next('CHAT_RESULT');
    a.send({ type: 'CHAT_REPORT', requestId: 6, empireId: wb.playerId, reason: '   ' });
    expect((await invalid).result).toEqual({ ok: false, code: 'INVALID_REPORT' });
  });
});
