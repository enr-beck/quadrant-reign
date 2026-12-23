import { afterEach, describe, expect, it, vi } from 'vitest';
import { AI_ALLIANCE_MAX_MEMBERS_MAX, AI_ALLIANCE_MAX_SHARE_PERCENT, aiAllianceMaxMembers, aiAllianceMaxShare, appendEvents, dmChannel, dormantTicksForInterval, getPlayerView, PROTOCOL_VERSION } from '@quadrant-reign/game-core';
import { HostilityStore } from '../../src/hostility';
import { ServerSettings, settingDefaults } from '../../src/settings';
import { DEFAULT_CONFIG } from '../../src/config';
import { PASSWORD, server, room, saves, start, connect, closeAll } from './helpers';

// Spielserver: Admin (Editor, Details eines Imperiums, Protokoll der Angriffe und Spionage, Server-Einstellungen)
afterEach(closeAll);

describe('Admin', () => {
  const setQuadrants = (requestId: number, targetId: string, quadrants: number) => ({
    type: 'ADMIN_ACTION',
    requestId,
    action: { type: 'ADMIN_SET_EMPIRE', targetId, changes: { quadrants } },
  });

  it('nur konfigurierte Imperien sind Admin und bekommen die Übersicht', async () => {
    await start(60_000, {}, { adminAccounts: ['Cap'] });
    const admin = await connect();
    const adminState = admin.next('ADMIN_STATE');
    expect((await admin.join('Cap', 'collective')).admin).toBe(true);
    expect((await adminState).admin.empires.map((e) => e.id)).toContain('empire-04');

    const player = await connect();
    const newEmpire = admin.next('ADMIN_STATE');
    expect((await player.join('Test')).admin).toBe(false);
    expect((await newEmpire).admin.empires.map((e) => e.id)).toContain('empire-05');

    // Spieler ohne Recht: Fehler, nichts geändert
    const error = player.next('ERROR');
    player.send(setQuadrants(1, 'empire-05', 9999));
    expect((await error).code).toBe('NOT_ADMIN');
    expect(player.messages.some((m) => m.type === 'ADMIN_STATE' || m.type === 'ADMIN_RESULT')).toBe(false);

    // Tick: Übersicht nur an den Admin
    const tickState = admin.next('ADMIN_STATE');
    const playerTick = player.next('TICK_UPDATE');
    server!.tickNow();
    await playerTick;
    expect((await tickState).admin.tick).toBe(1);
    expect(player.messages.some((m) => m.type === 'ADMIN_STATE')).toBe(false);
  });

  it('Phase 147: Admin sieht den Benutzernamen je Imperium, auch nach Beitritt und Löschen eines Kontos', async () => {
    await start(60_000, {}, { adminAccounts: ['Cap'] });
    const admin = await connect();
    const first = admin.next('ADMIN_STATE');
    const own = await admin.join('Cap', 'collective');
    // KI-Imperien haben kein Konto und fehlen
    expect((await first).accounts).toEqual({ [own.playerId]: own.username });

    const player = await connect();
    const joined = admin.next('ADMIN_STATE');
    const other = await player.join('Test');
    expect((await joined).accounts).toEqual({ [own.playerId]: own.username, [other.playerId]: other.username });

    const deleted = admin.next('ADMIN_STATE');
    player.send({ type: 'DELETE_ACCOUNT', requestId: 1, password: PASSWORD });
    expect((await deleted).accounts).toEqual({ [own.playerId]: own.username });
    expect(player.messages.some((m) => m.type === 'ADMIN_STATE')).toBe(false);
  });

  it('Phase 88: öffentliche Season-Übersicht ohne Anmeldung und Beitritt', async () => {
    const endAt = Date.now() + 86_400_000;
    await start(60_000, {}, { seasonEndAt: endAt });
    const player = await connect();
    await player.join('Test');

    // neue Verbindung ohne Beitritt: Antwort mit der laufenden Season, ohne Kennung der Partie
    const guest = await connect();
    const reply = guest.next('SEASONS_INFO');
    guest.send({ type: 'SEASONS_INFO_QUERY', requestId: 5 });
    const info = await reply;
    expect(info.requestId).toBe(5);
    expect(info.current).toMatchObject({ endedAt: null, plannedEndAt: endAt, tick: 0, tickSeconds: 60, humans: 1, empires: 4 });
    expect(info.current.startedAt).toBe(room.startedAt);
    expect(info.past).toEqual([]);
    expect(JSON.stringify(info)).not.toContain(room.matchId);
    expect(guest.messages.some((m) => m.type === 'ERROR')).toBe(false);
  });

  it('Phase 86: alle Spieler erfahren, welche Imperien Admin-Konten gehören', async () => {
    await start(60_000, {}, { adminAccounts: ['Cap'] });
    const player = await connect();
    const playerWelcome = await player.join('Test');
    expect(playerWelcome.adminEmpires).toEqual([]);

    // Admin tritt bei: Spieler bekommt die Liste mit der neuen Sicht
    const admin = await connect();
    const update = player.next('STATE_UPDATE');
    const adminWelcome = await admin.join('Cap', 'collective');
    expect(adminWelcome.adminEmpires).toEqual([adminWelcome.playerId]);
    expect((await update).adminEmpires).toEqual([adminWelcome.playerId]);

    // auch mit jedem Tick, nie das Imperium ohne Admin-Konto
    const tick = player.next('TICK_UPDATE');
    server!.tickNow();
    const tickMessage = await tick;
    expect(tickMessage.adminEmpires).toEqual([adminWelcome.playerId]);
    expect(tickMessage.adminEmpires).not.toContain(playerWelcome.playerId);
  });

  it('Admin ändert ein Imperium: Ergebnis, Speichern, neue Sicht für alle', async () => {
    const logs: string[] = [];
    await start(60_000, {}, { adminAccounts: ['Cap'], log: (m) => logs.push(m) });
    const admin = await connect();
    const first = admin.next('ADMIN_STATE');
    await admin.join('Cap', 'collective');
    await first;
    const player = await connect();
    const joined = admin.next('ADMIN_STATE');
    const before = (await player.join('Test')).view.self.quadrants;
    await joined;
    const savesBefore = saves;

    const result = admin.next('ADMIN_RESULT');
    const adminState = admin.next('ADMIN_STATE');
    const update = player.next('STATE_UPDATE');
    admin.send(setQuadrants(3, 'empire-05', before + 1000));
    expect(await result).toEqual({ type: 'ADMIN_RESULT', requestId: 3, result: { ok: true } });
    expect((await update).view.self.quadrants).toBe(before + 1000);
    const state = await adminState;
    expect(state.admin.empires.find((e) => e.id === 'empire-05')?.quadrants).toBe(before + 1000);
    expect(state.log).toMatchObject([{ id: 1, adminName: 'Cap', targetName: 'Test', fields: [{ field: 'quadrants', after: before + 1000 }] }]);
    // Ergebnis an den Client ohne Protokolleintrag
    expect(admin.messages.find((m) => m.type === 'ADMIN_RESULT')).toEqual({ type: 'ADMIN_RESULT', requestId: 3, result: { ok: true } });
    expect(saves).toBe(savesBefore + 1);
    expect(logs.some((l) => l.includes(`Admin empire-04 ändert empire-05 (#1): quadrants ${before} → ${before + 1000}`))).toBe(true);

    // ungültig: nur Ergebnis
    const rejected = admin.next('ADMIN_RESULT');
    admin.send(setQuadrants(4, 'empire-05', 0));
    expect((await rejected).result).toEqual({ ok: false, reason: 'INVALID_VALUE' });
    expect(saves).toBe(savesBefore + 1);
  });

  it('ohne Konfiguration ist niemand Admin; vor dem Beitritt NOT_JOINED', async () => {
    await start();
    const a = await connect();
    const early = a.next('ERROR');
    a.send(setQuadrants(1, 'empire-01', 5));
    expect((await early).code).toBe('NOT_JOINED');
    expect((await a.join('Cap')).admin).toBe(false);
    const error = a.next('ERROR');
    a.send(setQuadrants(2, 'empire-04', 5));
    expect((await error).code).toBe('NOT_ADMIN');
  });
});

describe('Admin: Details eines Imperiums (Phase 49)', () => {
  it('liefert das vollständige Imperium und nur die Nachrichten im allgemeinen Chat; nur für Admins', async () => {
    await start(60_000, {}, { adminAccounts: ['Cap'] });
    const admin = await connect();
    await admin.join('Cap', 'collective');
    const player = await connect();
    const w = await player.join('Test');

    // allgemein, Raum und Direktnachricht des Spielers
    const general = player.next('CHAT_MESSAGE');
    player.send({ type: 'CHAT_SEND', channel: 'general', text: 'hallo alle' });
    await general;
    const created = player.next('CHAT_RESULT');
    player.send({ type: 'CHAT_ROOM', requestId: 1, op: 'create', room: '#Bund' });
    await created;
    const inRoom = player.next('CHAT_MESSAGE');
    player.send({ type: 'CHAT_SEND', channel: 'room:bund', text: 'geheim im Raum' });
    await inRoom;
    const dm = player.next('CHAT_MESSAGE');
    player.send({ type: 'CHAT_SEND', channel: dmChannel(w.playerId, 'empire-04'), text: 'privat' });
    await dm;

    const detail = admin.next('ADMIN_EMPIRE_DETAIL');
    admin.send({ type: 'ADMIN_EMPIRE_QUERY', requestId: 7, empireId: w.playerId });
    const d = await detail;
    expect(d.requestId).toBe(7);
    expect(d.tick).toBe(room.state.tick);
    expect(d.empire).toEqual(room.state.empires[w.playerId]);
    expect(d.chat.map((m) => m.text)).toEqual(['hallo alle']);

    const unknown = admin.next('ADMIN_EMPIRE_DETAIL');
    admin.send({ type: 'ADMIN_EMPIRE_QUERY', requestId: 8, empireId: 'empire-99' });
    expect(await unknown).toEqual({ type: 'ADMIN_EMPIRE_DETAIL', requestId: 8, tick: room.state.tick, empire: null, chat: [] });

    const denied = player.next('ERROR');
    player.send({ type: 'ADMIN_EMPIRE_QUERY', requestId: 9, empireId: w.playerId });
    expect((await denied).code).toBe('NOT_ADMIN');
  });
});

describe('Protokoll der Angriffe und Spionage', () => {
  const spyReport = (attackerId: string, targetId: string) =>
    ({ type: 'SPY_REPORT', report: { attackerId, targetId, mission: 'theft', success: true, spiesSent: 5, spiesLost: 0, stolen: { credits: 100, titanium: 0, nexium: 0 } } }) as const;

  it('erfasst nach jedem Tick und jeder Aktion; nur Admins fragen ab, gefiltert und seitenweise', async () => {
    const store = HostilityStore.open(':memory:');
    const record = vi.spyOn(store, 'record');
    const s = await start(60_000, {}, { hostility: store, adminAccounts: ['Cap'] });
    const admin = await connect();
    await admin.join('Cap', 'collective');
    const player = await connect();
    const w = await player.join('Test');
    record.mockClear();

    s.tickNow();
    expect(record).toHaveBeenCalledWith(room.matchId, room.state, expect.any(Number));
    const result = player.next('ACTION_RESULT');
    player.send({ type: 'ACTION', requestId: 1, action: { type: 'BUILD', empireId: w.playerId, building: 'dock', count: 1 } });
    await result;
    expect(record).toHaveBeenCalledTimes(2);

    // Einträge wie aus der laufenden Partie (Ereignisse kommen sonst aus Spionage und Kämpfen)
    store.record(room.matchId, appendEvents(room.state, [{ empireId: 'empire-01', payload: spyReport('empire-01', 'empire-05') }, { empireId: 'empire-02', payload: spyReport('empire-02', 'empire-04') }]), 1_000);

    const all = admin.next('ADMIN_HOSTILE_LOG');
    admin.send({ type: 'ADMIN_HOSTILE_QUERY', requestId: 3, filter: {} });
    const page = await all;
    expect(page.requestId).toBe(3);
    expect(page.hasMore).toBe(false);
    expect(page.entries.map((e) => [e.actorId, e.targetId])).toEqual([['empire-02', 'empire-04'], ['empire-01', 'empire-05']]);

    const filtered = admin.next('ADMIN_HOSTILE_LOG');
    admin.send({ type: 'ADMIN_HOSTILE_QUERY', requestId: 4, filter: { targetId: 'empire-05' }, limit: 1 });
    expect((await filtered).entries).toMatchObject([{ actorName: expect.any(String), targetName: 'Test', stolen: { credits: 100, titanium: 0, nexium: 0 } }]);

    const older = admin.next('ADMIN_HOSTILE_LOG');
    admin.send({ type: 'ADMIN_HOSTILE_QUERY', requestId: 5, filter: {}, limit: 1, beforeId: page.entries[1]!.id });
    expect(await older).toEqual({ type: 'ADMIN_HOSTILE_LOG', requestId: 5, entries: [], hasMore: false });

    const denied = player.next('ERROR');
    player.send({ type: 'ADMIN_HOSTILE_QUERY', requestId: 6, filter: {} });
    expect((await denied).code).toBe('NOT_ADMIN');
  });

  it('ein Fehler im Protokoll hält den Tick nicht auf und wird geloggt', async () => {
    const store = HostilityStore.open(':memory:');
    vi.spyOn(store, 'record').mockImplementation(() => {
      throw new Error('Platte voll');
    });
    const logs: string[] = [];
    const s = await start(60_000, {}, { hostility: store, log: (m) => logs.push(m) });
    const tick = room.state.tick;
    s.tickNow();
    expect(room.state.tick).toBe(tick + 1);
    expect(saves).toBe(1);
    expect(logs).toContain('Fehler im Protokoll der Angriffe: Error: Platte voll');
  });

  it('ohne Datenbank antwortet die Abfrage mit einer leeren Liste', async () => {
    await start(60_000, {}, { adminAccounts: ['Cap'] });
    const admin = await connect();
    await admin.join('Cap', 'collective');
    const page = admin.next('ADMIN_HOSTILE_LOG');
    admin.send({ type: 'ADMIN_HOSTILE_QUERY', requestId: 1, filter: {} });
    expect(await page).toEqual({ type: 'ADMIN_HOSTILE_LOG', requestId: 1, entries: [], hasMore: false });
  });
});

describe('Server-Einstellungen im Admin-Bereich (Phase 100)', () => {
  it('nur Admins; Tickdauer gilt sofort für Zeitgeber und Clients, Spielerzahl und KI je Rasse ebenso', async () => {
    const settings = new ServerSettings({ ...settingDefaults(DEFAULT_CONFIG), tickSeconds: 60, maxPlayers: 4 });
    await start(60_000, {}, { adminAccounts: ['Cap'], settings });
    const admin = await connect();
    await admin.join('Cap', 'collective');
    const player = await connect();
    await player.join('Test');

    const denied = player.next('ERROR');
    player.send({ type: 'ADMIN_SETTINGS_QUERY' });
    expect((await denied).code).toBe('NOT_ADMIN');
    let view = admin.next('ADMIN_SETTINGS');
    admin.send({ type: 'ADMIN_SETTINGS_QUERY' });
    expect((await view).settings.settings.find((s) => s.key === 'tickSeconds')).toEqual({ key: 'tickSeconds', value: 60, defaultValue: 60, min: 1, max: 86_400, overridden: false });

    // außerhalb der Grenzen abgelehnt, nichts geändert
    let result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SETTING_SET', requestId: 1, key: 'tickSeconds', value: 0 });
    expect((await result).result).toEqual({ ok: false, reason: 'SETTING_OUT_OF_RANGE' });
    expect(settings.get('tickSeconds')).toBe(60);

    // Tickdauer 120 s: alle bekommen die neue Dauer, der nächste Tick liegt 120 s nach dem letzten
    const before = server!.nextTickAt();
    const timing = player.next('TICK_TIMING');
    view = admin.next('ADMIN_SETTINGS');
    result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SETTING_SET', requestId: 2, key: 'tickSeconds', value: 120 });
    expect((await result).result).toEqual({ ok: true });
    const t = await timing;
    expect(t.tickIntervalMs).toBe(120_000);
    expect(t.msUntilNextTick).toBeGreaterThan(60_000);
    expect(server!.nextTickAt()).toBe(before + 60_000);
    const changed = (await view).settings;
    expect(changed.settings.find((s) => s.key === 'tickSeconds')).toMatchObject({ value: 120, defaultValue: 60, overridden: true });
    expect(changed.history[0]).toMatchObject({ admin: 'Cap', key: 'tickSeconds', before: 60, after: 120, reset: false });
    expect(room.tickChanged).toBe(true);
    expect(room.snapshot().tickChanged).toBe(true);
    // Phase 160: 72 Stunden bis zum Ruhen, umgerechnet in Ticks der neuen Dauer
    expect(room.state.rules?.dormantAfterTicks).toBe(dormantTicksForInterval(120_000));
    expect(dormantTicksForInterval(120_000)).toBe(2_160);
    // neue Spieler bekommen die neue Dauer schon beim Beitritt
    const late = await connect();
    expect((await late.join('Spaet')).tickIntervalMs).toBe(120_000);

    // Höchstzahl Spieler: mit 3 Spielern ist bei 3 Schluss
    result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SETTING_SET', requestId: 3, key: 'maxPlayers', value: 3 });
    expect((await result).result).toEqual({ ok: true });
    const full = await connect();
    await full.auth('Voll');
    const fullError = full.next('ERROR');
    full.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'Voll', race: 'terran' });
    expect((await fullError).code).toBe('GAME_FULL');

    // KI je Rasse erhöhen ergänzt fehlende KI-Imperien sofort
    const aiBefore = room.aiEmpireCount();
    result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SETTING_SET', requestId: 4, key: 'aiPerRace', value: 1 });
    expect((await result).result).toEqual({ ok: true });
    expect(room.aiEmpireCount()).toBeGreaterThan(aiBefore);

    // zurücksetzen: wieder 60 s, Verlauf vermerkt es
    const back = player.next('TICK_TIMING');
    view = admin.next('ADMIN_SETTINGS');
    admin.send({ type: 'ADMIN_SETTING_SET', requestId: 5, key: 'tickSeconds', value: null });
    expect((await back).tickIntervalMs).toBe(60_000);
    expect((await view).settings.history[0]).toMatchObject({ key: 'tickSeconds', before: 120, after: 60, reset: true });
  });

  it('Phase 127: Höchstgröße und Höchstanteil der KI-Allianzen stehen beim Start im Spielstand und folgt jeder Admin-Änderung', async () => {
    const settings = new ServerSettings({ ...settingDefaults(DEFAULT_CONFIG), aiAllianceMaxMembers: 4 });
    await start(60_000, {}, { adminAccounts: ['Cap'], settings });
    // beim Start übernommen
    expect(room.state.rules).toEqual({ aiAllianceMaxMembers: 4, aiAllianceMaxShare: AI_ALLIANCE_MAX_SHARE_PERCENT, dormantAfterTicks: 4_320 });
    expect(aiAllianceMaxMembers(room.state)).toBe(4);
    const admin = await connect();
    await admin.join('Cap', 'collective');

    let result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SETTING_SET', requestId: 1, key: 'aiAllianceMaxMembers', value: AI_ALLIANCE_MAX_MEMBERS_MAX + 1 });
    expect((await result).result).toEqual({ ok: false, reason: 'SETTING_OUT_OF_RANGE' });
    expect(room.state.rules?.aiAllianceMaxMembers).toBe(4);

    const savesBefore = saves;
    result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SETTING_SET', requestId: 2, key: 'aiAllianceMaxMembers', value: 5 });
    expect((await result).result).toEqual({ ok: true });
    expect(room.state.rules?.aiAllianceMaxMembers).toBe(5);
    expect(saves).toBeGreaterThan(savesBefore);

    // zurücksetzen: Standard aus der Konfiguration, wieder im Spielstand
    result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SETTING_SET', requestId: 3, key: 'aiAllianceMaxMembers', value: null });
    expect((await result).result).toEqual({ ok: true });
    expect(room.state.rules?.aiAllianceMaxMembers).toBe(4);

    // Höchstanteil verbündeter KI: 0 % schaltet KI-Allianzen ab, ebenfalls im Spielstand
    result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SETTING_SET', requestId: 4, key: 'aiAllianceMaxShare', value: 0 });
    expect((await result).result).toEqual({ ok: true });
    expect(room.state.rules).toEqual({ aiAllianceMaxMembers: 4, aiAllianceMaxShare: 0, dormantAfterTicks: 4_320 });
    expect(aiAllianceMaxShare(room.state)).toBe(0);
    result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SETTING_SET', requestId: 5, key: 'aiAllianceMaxShare', value: 101 });
    expect((await result).result).toEqual({ ok: false, reason: 'SETTING_OUT_OF_RANGE' });
    // die Spielersicht enthält die Regel-Einstellungen nicht
    expect(getPlayerView(room.state, Object.keys(room.state.empires)[0]!)).not.toHaveProperty('rules');
  });
});

describe('Admin: Passwort zurücksetzen (Phase 112)', () => {
  it('nur Admins; Übergangspasswort für den Admin, alte Sitzung ungültig, offene Verbindungen getrennt', async () => {
    await start(60_000, {}, { adminAccounts: ['Cap'] });
    const admin = await connect();
    await admin.join('Cap', 'collective');
    const player = await connect();
    await player.join('Pilot');
    const oldSession = player.session!;
    // Zweites Gerät desselben Kontos, ohne Imperium-Beitritt
    const second = await connect();
    await second.resume(oldSession);

    // Spieler ohne Recht
    const error = player.next('ERROR');
    player.send({ type: 'ADMIN_RESET_PASSWORD', requestId: 1, username: 'Cap' });
    expect((await error).code).toBe('NOT_ADMIN');

    // Unbekanntes Konto
    const unknown = admin.next('ADMIN_PASSWORD_RESET');
    admin.send({ type: 'ADMIN_RESET_PASSWORD', requestId: 2, username: 'niemand' });
    expect(await unknown).toMatchObject({ requestId: 2, username: null, password: null });

    const reset = admin.next('ADMIN_PASSWORD_RESET');
    const playerClosed = player.closed();
    const secondClosed = second.closed();
    admin.send({ type: 'ADMIN_RESET_PASSWORD', requestId: 3, username: 'pilot' });
    const answer = await reset;
    expect(answer.requestId).toBe(3);
    expect(answer.username).toBe('Pilot');
    expect(answer.password).toMatch(/^[\w-]{8,}$/);
    expect(await playerClosed).toBe(1000);
    expect(await secondClosed).toBe(1000);

    // Alte Sitzung gilt nicht mehr, das Übergangspasswort schon
    const again = await connect();
    const expired = again.next('ERROR');
    again.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'session', session: oldSession });
    expect((await expired).code).toBe('SESSION_EXPIRED');
    const fresh = await connect();
    expect((await fresh.auth('Pilot', answer.password!, 'login')).empireId).not.toBeNull();
  });
});
