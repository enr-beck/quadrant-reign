import { afterEach, describe, expect, it } from 'vitest';
import { appendEvents, CLOSE_CODE_ACCOUNT_DELETED, PROTOCOL_VERSION } from '@quadrant-reign/game-core';
import { HostilityStore } from '../../src/hostility';
import { PASSWORD, room, saves, start, connect, closeAll } from './helpers';

// Spielserver: Konten und Kontoverwaltung
afterEach(closeAll);

describe('Konten', () => {
  it('Registrieren, Imperium gründen, auf zweitem Gerät anmelden', async () => {
    await start();
    const a = await connect();
    expect(await a.auth('Cap')).toEqual({ type: 'AUTH_OK', username: 'Cap', session: 'session-1', empireId: null, empireName: null, seasonStartedAt: expect.any(Number) });
    const w = await a.joinOnly('Imperium Cap', 'collective');
    expect(w).toMatchObject({ username: 'Cap', view: { self: { name: 'Imperium Cap', race: 'collective' } } });

    const b = await connect();
    const ok = await b.auth('cap', PASSWORD, 'login');
    expect(ok).toMatchObject({ username: 'Cap', empireId: w.playerId, empireName: 'Imperium Cap' });
    expect(ok.session).not.toBe(a.session);
    // Name und Rasse werden ignoriert: Das Konto hat schon ein Imperium
    expect((await b.joinOnly('Anderes', 'terran')).playerId).toBe(w.playerId);
    expect(Object.keys(room.state.empires)).toHaveLength(4);
  });

  it('Fehler bei Registrierung und Anmeldung', async () => {
    await start();
    const a = await connect();
    await a.auth('Cap');
    const b = await connect();
    const codes: string[] = [];
    for (const [mode, username, password] of [
      ['register', 'Cap', PASSWORD],
      ['register', 'x', PASSWORD],
      ['register', 'Neu', 'kurz'],
      ['login', 'Cap', 'falsches-pw'],
      ['login', 'Niemand', PASSWORD],
    ] as const) {
      const err = b.next('ERROR');
      b.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode, username, password });
      codes.push((await err).code);
    }
    expect(codes).toEqual(['USERNAME_TAKEN', 'INVALID_USERNAME', 'INVALID_PASSWORD', 'BAD_CREDENTIALS', 'BAD_CREDENTIALS']);
    const err = b.next('ERROR');
    b.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'session', session: 'ausgedacht' });
    expect((await err).code).toBe('SESSION_EXPIRED');
  });

  it('während der Prüfung des Passworts sind weitere Nachrichten abgelehnt', async () => {
    await start();
    const a = await connect();
    const ok = a.next('AUTH_OK');
    const err = a.next('ERROR');
    a.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'register', username: 'Cap', password: PASSWORD });
    a.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'Cap', race: 'terran' });
    expect((await err).code).toBe('AUTH_PENDING');
    await ok;
  });

  it('Token-Imperium mit Konto verknüpfen: danach gilt nur noch das Konto', async () => {
    const logs: string[] = [];
    await start(60_000, {}, { log: (m) => logs.push(m) });
    const legacy = room.join('Altreich', 'nyxari');
    if (!legacy.ok || !legacy.token) throw new Error('join');
    const a = await connect();
    await a.auth('Alt');
    const savesBefore = saves;
    const w = await a.joinOnly('', 'terran', legacy.token);
    expect(w).toMatchObject({ playerId: legacy.empireId, username: 'Alt', view: { self: { name: 'Altreich' } } });
    expect(w).not.toHaveProperty('token');
    expect(saves).toBe(savesBefore + 1);
    expect(logs).toContain(`Verknüpft: ${legacy.empireId} mit Konto Alt`);
    expect(room.snapshot().players.find((p) => p.empireId === legacy.empireId)).toEqual({ tokenHash: null, empireId: legacy.empireId, accountId: 1, accountCreatedAt: expect.any(Number) });

    // Altes Token gilt nicht mehr
    const b = await connect();
    const err = b.next('ERROR');
    b.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: '', race: 'terran', token: legacy.token });
    expect((await err).code).toBe('UNKNOWN_TOKEN');
    // Anmelden auf anderem Gerät findet das verknüpfte Imperium
    const c = await connect();
    expect(await c.auth('Alt', PASSWORD, 'login')).toMatchObject({ empireId: legacy.empireId, empireName: 'Altreich' });
  });

  it('Abmelden beendet Sitzung und Verbindung', async () => {
    await start();
    const a = await connect();
    await a.join('Alpha');
    const session = a.session!;
    a.send({ type: 'LOGOUT' });
    expect(await a.closed()).toBe(1000);
    const b = await connect();
    const err = b.next('ERROR');
    b.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'session', session });
    expect((await err).code).toBe('SESSION_EXPIRED');
  });

  it('Admin-Rechte je Konto (ADMIN_ACCOUNTS, ohne Groß-/Kleinschreibung)', async () => {
    await start(60_000, {}, { adminAccounts: ['cap'] });
    const a = await connect();
    const state = a.next('ADMIN_STATE');
    expect((await a.join('Cap')).admin).toBe(true);
    await state;
    const b = await connect();
    expect((await b.join('Test')).admin).toBe(false);
  });

  it('TEST_ALL_ADMINS: jedes Konto ist Admin', async () => {
    await start(60_000, {}, { allAdmins: true });
    const a = await connect();
    const state = a.next('ADMIN_STATE');
    expect((await a.join('Irgendwer')).admin).toBe(true);
    await state;
  });
});

describe('Kontoverwaltung', () => {
  it('Passwort ändern: altes Passwort nötig, andere Sitzungen enden, die eigene bleibt', async () => {
    await start();
    const a = await connect();
    await a.join('Alpha');
    const b = await connect();
    await b.auth('Alpha', PASSWORD, 'login');
    const bClosed = b.closed();

    const wrong = a.next('ACCOUNT_RESULT');
    a.send({ type: 'CHANGE_PASSWORD', requestId: 1, currentPassword: 'falsch-123', newPassword: 'neues-pw-1' });
    expect(await wrong).toEqual({ type: 'ACCOUNT_RESULT', requestId: 1, request: 'changePassword', result: { ok: false, code: 'BAD_CREDENTIALS' } });
    const short = a.next('ACCOUNT_RESULT');
    a.send({ type: 'CHANGE_PASSWORD', requestId: 2, currentPassword: PASSWORD, newPassword: 'kurz' });
    expect((await short).result).toEqual({ ok: false, code: 'INVALID_PASSWORD' });

    const ok = a.next('ACCOUNT_RESULT');
    a.send({ type: 'CHANGE_PASSWORD', requestId: 3, currentPassword: PASSWORD, newPassword: 'neues-pw-1' });
    expect((await ok).result).toEqual({ ok: true });
    expect(await bClosed).toBe(1000);

    // Die Sitzung von b gilt nicht mehr, die von a schon
    const c = await connect();
    const expired = c.next('ERROR');
    c.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'session', session: b.session });
    expect((await expired).code).toBe('SESSION_EXPIRED');
    expect((await (await connect()).resume(a.session!)).username).toBe('Alpha');
    // Altes Passwort falsch, neues richtig
    await expect((await connect()).auth('Alpha', PASSWORD, 'login')).rejects.toThrow('BAD_CREDENTIALS');
    expect((await (await connect()).auth('Alpha', 'neues-pw-1', 'login')).username).toBe('Alpha');
  });

  it('ohne Konto (Token-Imperium oder nicht angemeldet) NOT_AUTHENTICATED', async () => {
    await start();
    const a = await connect();
    for (const [requestId, msg] of [
      [1, { type: 'CHANGE_PASSWORD', requestId: 1, currentPassword: PASSWORD, newPassword: 'neues-pw-1' }],
      [2, { type: 'EXPORT_DATA', requestId: 2 }],
      [3, { type: 'DELETE_ACCOUNT', requestId: 3, password: PASSWORD }],
    ] as const) {
      const result = a.next('ACCOUNT_RESULT');
      a.send(msg);
      expect(await result).toMatchObject({ requestId, result: { ok: false, code: 'NOT_AUTHENTICATED' } });
    }
  });

  it('falsche Passwörter zählen wie fehlgeschlagene Anmeldungen', async () => {
    await start(60_000, { loginAttemptsPerIpPerHour: 2 });
    const a = await connect();
    await a.join('Alpha');
    const codes: string[] = [];
    for (let i = 1; i <= 3; i++) {
      const result = a.next('ACCOUNT_RESULT');
      a.send({ type: 'DELETE_ACCOUNT', requestId: i, password: 'falsch-123' });
      const r = (await result).result;
      codes.push(r.ok ? 'ok' : r.code);
    }
    expect(codes).toEqual(['BAD_CREDENTIALS', 'BAD_CREDENTIALS', 'AUTH_RATE_LIMITED']);
  });

  it('Datenexport: Konto, Sitzungen, Imperium, eigene Chatnachrichten und Berichtsarchiv, ohne Geheimnisse', async () => {
    const store = HostilityStore.open(':memory:');
    await start(60_000, {}, { hostility: store });
    const a = await connect();
    const w = await a.join('Alpha');
    const spy = (attackerId: string, targetId: string) =>
      ({ type: 'SPY_REPORT', report: { attackerId, targetId, mission: 'recon', success: false, spiesSent: 2, spiesLost: 2 } }) as const;
    store.record(room.matchId, appendEvents(room.state, [{ empireId: w.playerId, payload: spy(w.playerId, 'empire-01') }, { empireId: 'empire-01', payload: spy('empire-01', w.playerId) }]), 1_000);
    const b = await connect();
    await b.join('Beta');
    const chatA = b.next('CHAT_MESSAGE');
    a.send({ type: 'CHAT_SEND', channel: 'general', text: 'Hallo von Alpha' });
    await chatA;
    const chatB = a.next('CHAT_MESSAGE');
    b.send({ type: 'CHAT_SEND', channel: 'general', text: 'Hallo von Beta' });
    await chatB;

    const result = a.next('ACCOUNT_RESULT');
    a.send({ type: 'EXPORT_DATA', requestId: 9 });
    const msg = await result;
    expect(msg).toMatchObject({ requestId: 9, request: 'exportData', result: { ok: true } });
    const data = msg.export!;
    expect(data.format).toBe(7);
    expect(data.reports).toHaveLength(1);
    expect(data.reports[0]).toMatchObject({ empireId: w.playerId, type: 'SPY_REPORT' });
    expect(data).toMatchObject({ chatRooms: [], chatBlocked: [], chatReports: [] });
    expect(data.feedback).toEqual([]);
    expect(data.account.username).toBe('Alpha');
    expect(data.sessions).toEqual([expect.objectContaining({ current: true })]);
    expect(data.empire?.self).toMatchObject({ id: w.playerId, name: 'Alpha' });
    expect(data.chat.map((m) => m.text)).toEqual(['Hallo von Alpha']);
    const text = JSON.stringify(data);
    expect(text).not.toContain(a.session!);
    expect(text).not.toContain('scrypt$');
  });

  it('Konto löschen: KI übernimmt das Imperium unter KI-Namen, Chat verschwindet, Konto ist weg', async () => {
    const logs: string[] = [];
    await start(60_000, {}, { log: (m) => logs.push(m) });
    const a = await connect();
    const w = await a.join('Alpha');
    const other = await connect();
    await other.auth('Alpha', PASSWORD, 'login');
    const otherClosed = other.closed();
    const b = await connect();
    await b.join('Beta');
    const chat = b.next('CHAT_MESSAGE');
    a.send({ type: 'CHAT_SEND', channel: 'general', text: 'Bin gleich weg' });
    await chat;

    const wrong = a.next('ACCOUNT_RESULT');
    a.send({ type: 'DELETE_ACCOUNT', requestId: 1, password: 'falsch-123' });
    expect((await wrong).result).toEqual({ ok: false, code: 'BAD_CREDENTIALS' });
    expect(room.state.empires[w.playerId]!.isAI).toBe(false);

    const savesBefore = saves;
    const update = b.next('STATE_UPDATE');
    const done = a.next('ACCOUNT_RESULT');
    a.send({ type: 'DELETE_ACCOUNT', requestId: 2, password: PASSWORD });
    expect(await done).toEqual({ type: 'ACCOUNT_RESULT', requestId: 2, request: 'deleteAccount', result: { ok: true } });
    expect(await a.closed()).toBe(1000);
    expect(await otherClosed).toBe(CLOSE_CODE_ACCOUNT_DELETED);

    const empire = room.state.empires[w.playerId]!;
    expect(empire.isAI).toBe(true);
    expect(empire.name).not.toBe('Alpha');
    expect((await update).view.empires[w.playerId]?.name).toBe(empire.name);
    expect(room.playerIds()).not.toContain(w.playerId);
    expect(room.chat.exportFor(w.playerId).chat).toEqual([]);
    expect(saves).toBeGreaterThan(savesBefore);
    expect(logs.some((l) => l.startsWith(`Konto gelöscht: Alpha (Imperium ${w.playerId} an die KI)`))).toBe(true);

    // Anmelden geht nicht mehr, der Name ist wieder frei
    await expect((await connect()).auth('Alpha', PASSWORD, 'login')).rejects.toThrow('BAD_CREDENTIALS');
    const again = await connect();
    expect(await again.auth('Alpha')).toMatchObject({ empireId: null });
  });
});
