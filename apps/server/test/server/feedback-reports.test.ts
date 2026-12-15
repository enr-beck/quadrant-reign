import { afterEach, describe, expect, it } from 'vitest';
import { appendEvents } from '@quadrant-reign/game-core';
import { FeedbackStore } from '../../src/feedback';
import { HostilityStore } from '../../src/hostility';
import { PASSWORD, server, room, start, connect, closeAll } from './helpers';

// Spielserver: Feedback und Berichtsarchiv der Spieler
afterEach(closeAll);

describe('Feedback', () => {
  const context = { version: '0.28.0', mode: 'single', language: 'de', tick: 7, race: 'terran', view: 'market', screen: 'wide' } as const;
  const feedbackMsg = (requestId: number, text: string, kind = 'idea') => ({ type: 'FEEDBACK', requestId, kind, text, context });

  it('Einzelspiel: ohne Anmeldung, gespeichert ohne Konto; der Admin sieht es und markiert es als gelesen', async () => {
    const store = FeedbackStore.open(':memory:');
    const logs: string[] = [];
    const s = await start(60_000, {}, { feedback: store, adminAccounts: ['Cap'], log: (m) => logs.push(m) });
    const admin = await connect();
    const initial = admin.next('ADMIN_FEEDBACK');
    await admin.join('Cap', 'collective');
    expect(await initial).toEqual({ type: 'ADMIN_FEEDBACK', entries: [], unread: 0 });

    const anon = await connect();
    const result = anon.next('FEEDBACK_RESULT');
    const update = admin.next('ADMIN_FEEDBACK');
    anon.send(feedbackMsg(5, '  Mehr Schiffe!\n\n\n\nBitte.  '));
    expect(await result).toEqual({ type: 'FEEDBACK_RESULT', requestId: 5, result: { ok: true } });
    const pushed = await update;
    expect(pushed.unread).toBe(1);
    expect(pushed.entries).toMatchObject([{ id: 1, kind: 'idea', text: 'Mehr Schiffe!\n\nBitte.', context, username: null, empireId: null, read: false }]);
    expect(logs.some((l) => l.startsWith('Feedback #1 (idea, single)'))).toBe(true);

    const read = admin.next('ADMIN_FEEDBACK');
    admin.send({ type: 'ADMIN_FEEDBACK_READ', upToId: 1 });
    expect((await read).unread).toBe(0);
    expect(store.get(1)!.read).toBe(true);

    // Phase 137: Die Kommandozeile schreibt direkt in die Datenbank; der nächste Tick gleicht die Zahl ab
    const second = admin.next('ADMIN_FEEDBACK');
    anon.send(feedbackMsg(6, 'Noch eine Idee'));
    expect((await second).unread).toBe(1);
    store.markRead(2, 0);
    const synced = admin.next('ADMIN_FEEDBACK');
    s.tickNow();
    expect(await synced).toMatchObject({ unread: 0, entries: [{ id: 2, read: true }, { id: 1, read: true }] });
    // Ohne Änderung schickt der Tick nichts
    const before = admin.messages.filter((m) => m.type === 'ADMIN_FEEDBACK').length;
    const adminState = admin.next('ADMIN_STATE');
    s.tickNow();
    await adminState;
    expect(admin.messages.filter((m) => m.type === 'ADMIN_FEEDBACK')).toHaveLength(before);

    // Spieler ohne Admin-Recht dürfen nichts markieren
    const player = await connect();
    await player.join('Test');
    const denied = player.next('ERROR');
    player.send({ type: 'ADMIN_FEEDBACK_READ', upToId: 99 });
    expect((await denied).code).toBe('NOT_ADMIN');
  });

  it('online: Konto und Imperium kommen vom Server; leere oder kaputte Nachrichten werden abgelehnt', async () => {
    const store = FeedbackStore.open(':memory:');
    await start(60_000, {}, { feedback: store });
    const a = await connect();
    const w = await a.join('Alpha');
    const ok = a.next('FEEDBACK_RESULT');
    a.send({ ...feedbackMsg(1, 'Fehler im Markt', 'bug'), context: { ...context, mode: 'online' } });
    expect((await ok).result).toEqual({ ok: true });
    expect(store.get(1)).toMatchObject({ kind: 'bug', username: 'Alpha', empireId: w.playerId, empireName: 'Alpha' });

    const empty = a.next('FEEDBACK_RESULT');
    a.send(feedbackMsg(2, ' \n '));
    expect((await empty).result).toEqual({ ok: false, code: 'INVALID_FEEDBACK' });
    const tooLong = a.next('FEEDBACK_RESULT');
    a.send(feedbackMsg(3, 'x'.repeat(2001)));
    expect((await tooLong).result).toEqual({ ok: false, code: 'INVALID_FEEDBACK' });
    const broken = a.next('ERROR');
    a.send({ ...feedbackMsg(4, 'x'), kind: 'spam' });
    expect((await broken).code).toBe('INVALID_MESSAGE');
    expect(store.list(10)).toHaveLength(1);
  });

  it('Grenzen je Adresse und insgesamt; ohne Speicher lehnt der Server ab', async () => {
    const store = FeedbackStore.open(':memory:');
    await start(60_000, { feedbackPerIpPerHour: 2, feedbackPerHour: 100 }, { feedback: store });
    const a = await connect();
    const codes: string[] = [];
    for (let i = 1; i <= 3; i++) {
      const r = a.next('FEEDBACK_RESULT');
      a.send(feedbackMsg(i, `Nachricht ${i}`));
      const result = (await r).result;
      codes.push(result.ok ? 'ok' : result.code);
    }
    expect(codes).toEqual(['ok', 'ok', 'FEEDBACK_RATE_LIMITED']);
    await server!.close();

    await start(60_000, { feedbackPerIpPerHour: 100, feedbackPerHour: 1 }, { feedback: FeedbackStore.open(':memory:') });
    const b = await connect();
    const first = b.next('FEEDBACK_RESULT');
    b.send(feedbackMsg(1, 'eins'));
    expect((await first).result.ok).toBe(true);
    const second = b.next('FEEDBACK_RESULT');
    b.send(feedbackMsg(2, 'zwei'));
    expect((await second).result).toEqual({ ok: false, code: 'FEEDBACK_RATE_LIMITED' });
    await server!.close();

    await start();
    const c = await connect();
    const none = c.next('FEEDBACK_RESULT');
    c.send(feedbackMsg(1, 'Hallo'));
    expect((await none).result).toEqual({ ok: false, code: 'INVALID_FEEDBACK' });
  });

  it('Datenexport enthält das eigene Feedback; Konto löschen macht es anonym', async () => {
    const store = FeedbackStore.open(':memory:');
    await start(60_000, {}, { feedback: store });
    const a = await connect();
    await a.join('Alpha');
    const sent = a.next('FEEDBACK_RESULT');
    a.send(feedbackMsg(1, 'Meine Idee'));
    await sent;

    const exported = a.next('ACCOUNT_RESULT');
    a.send({ type: 'EXPORT_DATA', requestId: 2 });
    expect((await exported).export!.feedback).toEqual([{ at: expect.any(Number), kind: 'idea', text: 'Meine Idee', context }]);

    const deleted = a.next('ACCOUNT_RESULT');
    a.send({ type: 'DELETE_ACCOUNT', requestId: 3, password: PASSWORD });
    expect((await deleted).result.ok).toBe(true);
    expect(store.get(1)).toMatchObject({ text: 'Meine Idee', username: null, empireId: null, empireName: null });
  });

  it('Admin nur über ADMIN_ACCOUNTS bekommt die Übersicht auch nach einem Tick', async () => {
    await start(60_000, {}, { adminAccounts: ['Boss'] });
    const admin = await connect();
    await admin.auth('Boss');
    const first = admin.next('ADMIN_STATE');
    expect((await admin.joinOnly('Boss')).admin).toBe(true);
    await first;
    const afterTick = admin.next('ADMIN_STATE');
    server!.tickNow();
    expect((await afterTick).admin.tick).toBe(1);
  });
});

describe('Berichtsarchiv der Spieler (Phase 66)', () => {
  const spyReport = (attackerId: string, targetId: string) =>
    ({ type: 'SPY_REPORT', report: { attackerId, targetId, mission: 'recon', success: false, spiesSent: 5, spiesLost: 5 } }) as const;

  it('liefert nur eigene Berichte, neueste zuerst und seitenweise', async () => {
    const store = HostilityStore.open(':memory:');
    await start(60_000, {}, { hostility: store });
    const player = await connect();
    const w = await player.join('Test');
    store.record(
      room.matchId,
      appendEvents(room.state, [
        { empireId: w.playerId, payload: spyReport(w.playerId, 'empire-01') },
        { empireId: 'empire-02', payload: spyReport('empire-02', 'empire-03') },
        { empireId: w.playerId, payload: spyReport(w.playerId, 'empire-03') },
      ]),
      1_000,
    );

    const first = player.next('REPORTS_PAGE');
    player.send({ type: 'REPORTS_QUERY', requestId: 2, limit: 1 });
    const page = await first;
    expect(page).toMatchObject({ requestId: 2, hasMore: true, available: true });
    expect(page.events).toHaveLength(1);
    expect(page.events[0]).toMatchObject({ empireId: w.playerId, type: 'SPY_REPORT', report: { targetId: 'empire-03' } });

    const rest = player.next('REPORTS_PAGE');
    player.send({ type: 'REPORTS_QUERY', requestId: 3, beforeEventId: page.events[0]!.id });
    const older = await rest;
    expect(older.hasMore).toBe(false);
    expect(older.events.map((e) => e.empireId)).toEqual([w.playerId]);
    expect(older.events[0]).toMatchObject({ report: { targetId: 'empire-01' } });
  });

  it('Verlauf je Ziel: Filter nach Gegner und Art (Phase 66)', async () => {
    const store = HostilityStore.open(':memory:');
    await start(60_000, {}, { hostility: store });
    const player = await connect();
    const w = await player.join('Test');
    store.record(
      room.matchId,
      appendEvents(room.state, [
        { empireId: w.playerId, payload: spyReport(w.playerId, 'empire-01') },
        { empireId: w.playerId, payload: spyReport(w.playerId, 'empire-03') },
        { empireId: w.playerId, payload: spyReport(w.playerId, 'empire-01') },
      ]),
      1_000,
    );
    const page = player.next('REPORTS_PAGE');
    player.send({ type: 'REPORTS_QUERY', requestId: 4, opponentId: 'empire-01', reportType: 'SPY_REPORT' });
    const result = await page;
    expect(result.events).toHaveLength(2);
    expect(result.events.every((e) => e.type === 'SPY_REPORT' && e.report.targetId === 'empire-01')).toBe(true);
  });

  it('ohne Datenbank: leere Seite mit available false', async () => {
    await start(60_000);
    const player = await connect();
    await player.join('Test');
    const page = player.next('REPORTS_PAGE');
    player.send({ type: 'REPORTS_QUERY', requestId: 1 });
    expect(await page).toEqual({ type: 'REPORTS_PAGE', requestId: 1, events: [], hasMore: false, available: false });
  });
});
