import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLOSE_CODE_NEW_SEASON, PROTOCOL_VERSION, SEASON_VICTORY_HOLD_TICKS, SEASON_VICTORY_MIN_TICK } from '@quadrant-reign/game-core';
import { DEFAULT_CONFIG } from '../../src/config';
import { ServerSettings, settingDefaults } from '../../src/settings';
import { SEASON_SERIES_TOP } from '../../src/seasonAdmin';
import { SeasonStore } from '../../src/seasons';
import { checkSnapshot, GameRoom } from '../../src/room';
import { server, room, start, connect, closeAll, stopServer } from './helpers';

// Spielserver: Seasons im Admin-Bereich und Season-Ende
afterEach(closeAll);

describe('Admin: Seasons (Phase 70)', () => {
  it('zeigt laufende Partie und Archiv, liefert Details und archiviert einen Zwischenstand; nur für Admins', async () => {
    const store = SeasonStore.open(':memory:');
    const tmp = mkdtempSync(join(tmpdir(), 'qr-seasons-'));
    const rawDir = join(tmp, 'seasons');
    await start(60_000, {}, { adminAccounts: ['Cap'], version: '9.9.9', seasons: { store, rawDir, sampleEvery: 100 } });
    const admin = await connect();
    await admin.join('Cap', 'collective');
    const player = await connect();
    await player.join('Test');
    store.addCurrentSamples(room.matchId, room);
    const empires = Object.keys(room.state.empires).length;

    const overview = admin.next('ADMIN_SEASONS');
    admin.send({ type: 'ADMIN_SEASONS_QUERY', requestId: 1 });
    expect(await overview).toEqual({
      type: 'ADMIN_SEASONS',
      requestId: 1,
      available: true,
      current: { matchId: room.matchId, tick: room.state.tick, tickSeconds: 60, tickChanged: false, version: '9.9.9', empires, humans: 2, samples: empires, lastSampleTick: room.state.tick, archivedAt: null },
      seasons: [],
    });

    const live = admin.next('ADMIN_SEASON');
    admin.send({ type: 'ADMIN_SEASON_QUERY', requestId: 2, matchId: room.matchId });
    const d = await live;
    expect(d).toMatchObject({ requestId: 2, matchId: room.matchId, live: true, season: null });
    expect(d.standings).toHaveLength(empires);
    expect(d.standings[0]!.rank).toBe(1);
    expect(d.standings[0]).not.toHaveProperty('stats');
    expect(d.races.reduce((sum, r) => sum + r.count, 0)).toBe(empires);
    expect(d.series).toHaveLength(Math.min(SEASON_SERIES_TOP, empires));
    expect(d.series[0]!.samples).toEqual([{ tick: room.state.tick, points: expect.any(Number), rank: expect.any(Number) }]);

    const archived = admin.next('ADMIN_SEASON_ARCHIVED');
    admin.send({ type: 'ADMIN_SEASON_ARCHIVE', requestId: 3 });
    const a = await archived;
    expect(a.requestId).toBe(3);
    expect(a.season).toMatchObject({ matchId: room.matchId, tick: room.state.tick, endedAt: null, version: '9.9.9', empires, humans: 2 });
    expect(existsSync(join(rawDir, `${room.matchId}.json`))).toBe(true);
    expect(store.get(room.matchId)?.endedAt).toBeNull();

    const after = admin.next('ADMIN_SEASONS');
    admin.send({ type: 'ADMIN_SEASONS_QUERY', requestId: 4 });
    const o = await after;
    expect(o.seasons).toEqual([a.season]);
    expect(o.seasons[0]).not.toHaveProperty('rawFile');
    expect(o.current.archivedAt).toBe(a.season!.archivedAt);

    const unknown = admin.next('ADMIN_SEASON');
    admin.send({ type: 'ADMIN_SEASON_QUERY', requestId: 5, matchId: 'gibt-es-nicht' });
    expect(await unknown).toEqual({ type: 'ADMIN_SEASON', requestId: 5, matchId: 'gibt-es-nicht', live: false, season: null, standings: [], races: [], series: [] });

    for (const msg of [
      { type: 'ADMIN_SEASONS_QUERY', requestId: 6 },
      { type: 'ADMIN_SEASON_QUERY', requestId: 7, matchId: room.matchId },
      { type: 'ADMIN_SEASON_ARCHIVE', requestId: 8 },
    ] as const) {
      const denied = player.next('ERROR');
      player.send(msg);
      expect((await denied).code).toBe('NOT_ADMIN');
    }
    store.close();
    rmSync(tmp, { recursive: true, force: true });
  });

  it('meldet ohne Archiv-Datenbank „nicht verfügbar“ und archiviert nichts', async () => {
    await start(60_000, {}, { adminAccounts: ['Cap'] });
    const admin = await connect();
    await admin.join('Cap', 'collective');
    const overview = admin.next('ADMIN_SEASONS');
    admin.send({ type: 'ADMIN_SEASONS_QUERY', requestId: 1 });
    const o = await overview;
    expect(o.available).toBe(false);
    expect(o.seasons).toEqual([]);
    expect(o.current).toMatchObject({ matchId: room.matchId, samples: 0, lastSampleTick: null, archivedAt: null });
    const live = admin.next('ADMIN_SEASON');
    admin.send({ type: 'ADMIN_SEASON_QUERY', requestId: 2, matchId: room.matchId });
    const d = await live;
    expect(d.live).toBe(true);
    expect(d.standings.length).toBeGreaterThan(0);
    expect(d.series.every((s) => s.samples.length === 0)).toBe(true);
    const archived = admin.next('ADMIN_SEASON_ARCHIVED');
    admin.send({ type: 'ADMIN_SEASON_ARCHIVE', requestId: 3 });
    expect(await archived).toEqual({ type: 'ADMIN_SEASON_ARCHIVED', requestId: 3, season: null });
  });
});

describe('Season-Ende (Phase 90)', () => {
  it('Admin kündigt das Ende an; zum Termin ruht die Welt, die Season ist archiviert und Aktionen werden abgelehnt', async () => {
    const store = SeasonStore.open(':memory:');
    const tmp = mkdtempSync(join(tmpdir(), 'qr-season-end-'));
    const rawDir = join(tmp, 'seasons');
    await start(60_000, {}, { adminAccounts: ['Cap'], seasons: { store, rawDir, sampleEvery: 100 } });
    const admin = await connect();
    const adminWelcome = await admin.join('Cap', 'collective');
    expect(adminWelcome.season).toMatchObject({ endsAt: null, endedAt: null });
    const player = await connect();
    await player.join('Test');

    // nur Admins, kein Termin in der Vergangenheit oder zu weit in der Zukunft
    const denied = player.next('ERROR');
    player.send({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 1, endsAt: Date.now() + 60_000 });
    expect((await denied).code).toBe('NOT_ADMIN');
    let result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 2, endsAt: Date.now() - 1000 });
    expect((await result).result).toEqual({ ok: false, reason: 'SEASON_END_IN_PAST' });
    result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 3, endsAt: Date.now() + 400 * 86_400_000 });
    expect((await result).result).toEqual({ ok: false, reason: 'SEASON_END_TOO_FAR' });

    // ankündigen: alle erfahren es, die öffentliche Übersicht zeigt es
    const far = Date.now() + 86_400_000;
    let update = player.next('SEASON_UPDATE');
    result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 4, endsAt: far });
    expect((await result).result).toEqual({ ok: true });
    expect((await update).season).toMatchObject({ endsAt: far, endedAt: null });
    const guest = await connect();
    const info = guest.next('SEASONS_INFO');
    guest.send({ type: 'SEASONS_INFO_QUERY', requestId: 9 });
    expect((await info).current).toMatchObject({ plannedEndAt: far, endedAt: null });

    // aufheben
    update = player.next('SEASON_UPDATE');
    admin.send({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 5, endsAt: null });
    expect((await update).season).toMatchObject({ endsAt: null, endedAt: null });

    // kurz vor dem Ende: der Zeitgeber beendet die Season ohne weiteren Tick (mit Pause bis zur nächsten Season, Phase 125)
    const soon = Date.now() + 150;
    const nextStart = soon + 86_400_000;
    update = player.next('SEASON_UPDATE');
    admin.send({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 6, endsAt: soon, nextStartsAt: nextStart });
    expect((await update).season.endedAt).toBeNull();
    const ended = await player.next('SEASON_UPDATE');
    expect(ended.season.endsAt).toBe(soon);
    expect(ended.season.endedAt).toBeGreaterThanOrEqual(soon);
    expect(ended.season.nextStartsAt).toBe(nextStart);
    expect(room.ended).toBe(true);
    expect(store.get(room.matchId)?.endedAt).toBe(ended.season.endedAt);
    expect(existsSync(join(rawDir, `${room.matchId}.json`))).toBe(true);

    // eingefroren: kein Tick, keine Aktion, kein neues Imperium, kein neuer Termin; Wiederverbinden geht
    server!.tickNow();
    expect(room.state.tick).toBe(0);
    const rejected = player.next('ACTION_RESULT');
    player.send({ type: 'ACTION', requestId: 7, action: { type: 'END_PROTECTION', empireId: 'x' } });
    expect((await rejected).result).toEqual({ ok: false, reason: 'SEASON_ENDED' });
    result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 8, endsAt: Date.now() + 60_000 });
    expect((await result).result).toEqual({ ok: false, reason: 'SEASON_ENDED' });
    const late = await connect();
    await late.auth('Spaet');
    const lateError = late.next('ERROR');
    late.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'Spät', race: 'terran' });
    expect((await lateError).code).toBe('SEASON_ENDED');
    const again = await connect();
    await again.resume(admin.session!);
    const welcome = again.next('WELCOME');
    again.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'Cap', race: 'collective' });
    expect((await welcome).season).toEqual(ended.season);

    // /health bleibt „ok“, obwohl keine Ticks mehr laufen
    const health = await fetch(`http://127.0.0.1:${server!.port}/health`);
    expect(health.status).toBe(200);
    store.close();
    rmSync(tmp, { recursive: true, force: true });
  });

  it('übernimmt SEASON_END_AT nur als Vorgabe für ein künftiges Ende', async () => {
    const preset = Date.now() + 86_400_000;
    await start(60_000, {}, { seasonEndAt: preset });
    expect(room.season).toMatchObject({ endsAt: preset, endedAt: null });
    await stopServer();
    await start(60_000, {}, { seasonEndAt: Date.now() - 1000 });
    expect(room.season).toMatchObject({ endsAt: null, endedAt: null });
  });
});

describe('Neue Season und Siegbedingung (Phase 125)', () => {
  it('Admin startet eine neue Season: alte wird archiviert, neue Partie, alle Verbindungen getrennt, „Meine Seasons“ zeigt die alte', async () => {
    const store = SeasonStore.open(':memory:');
    const tmp = mkdtempSync(join(tmpdir(), 'qr-season-new-'));
    await start(60_000, {}, { adminAccounts: ['Cap'], seasons: { store, rawDir: join(tmp, 'seasons'), sampleEvery: 100 } });
    const admin = await connect();
    await admin.join('Cap', 'collective');
    const player = await connect();
    await player.join('Test');
    const oldMatch = room.matchId;
    server!.tickNow();

    // nur Admins
    const denied = player.next('ERROR');
    player.send({ type: 'ADMIN_SEASON_NEW', requestId: 1 });
    expect((await denied).code).toBe('NOT_ADMIN');
    expect(room.matchId).toBe(oldMatch);

    const result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SEASON_NEW', requestId: 2 });
    expect((await result).result).toEqual({ ok: true });
    await new Promise((r) => setTimeout(r, 50));
    expect(admin.closeCode).toBe(CLOSE_CODE_NEW_SEASON);
    expect(player.closeCode).toBe(CLOSE_CODE_NEW_SEASON);
    expect(room.matchId).not.toBe(oldMatch);
    expect(room.ended).toBe(false);
    expect(room.state.tick).toBe(0);
    expect(room.playerIds()).toEqual([]);
    expect(Object.values(room.state.empires).every((e) => e.isAI)).toBe(true);
    expect(store.get(oldMatch)?.endedAt).not.toBeNull();

    // mit Sitzung neu verbinden: kein Imperium mehr, „Meine Seasons“ zeigt die beendete
    const again = await connect();
    expect((await again.resume(admin.session!)).empireId).toBeNull();
    const seasons = again.next('ACCOUNT_SEASONS');
    again.send({ type: 'ACCOUNT_SEASONS_QUERY', requestId: 3 });
    const mine = await seasons;
    expect(mine.available).toBe(true);
    expect(mine.seasons).toHaveLength(1);
    expect(mine.seasons[0]).toMatchObject({ name: 'Cap', race: 'collective' });
    // ohne Konto: Fehler
    const guest = await connect();
    const err = guest.next('ERROR');
    guest.send({ type: 'ACCOUNT_SEASONS_QUERY', requestId: 4 });
    expect((await err).code).toBe('NOT_AUTHENTICATED');
    store.close();
    rmSync(tmp, { recursive: true, force: true });
  });

  /** Obergrenze der Ticks bis zum Sieg in den Tests (Führungswechsel verschieben ihn um höchstens einige Haltedauern). */
  const MAX_VICTORY_TICKS = SEASON_VICTORY_MIN_TICK + 10 * SEASON_VICTORY_HOLD_TICKS;

  it('Siegbedingung: Wer den Anteil lange genug hält, beendet die Season als Sieger', async () => {
    const settings = new ServerSettings({ ...settingDefaults(DEFAULT_CONFIG), seasonVictoryShare: 1 });
    await start(60_000, {}, { settings });
    const player = await connect();
    const welcome = await player.join('Test');
    expect(welcome.season.victoryShare).toBe(1);
    // mit Pause bis zur nächsten Season (sonst startet sie sofort, siehe unten)
    const nextStart = Date.now() + 2 * 86_400_000;
    room.scheduleEnd(Date.now() + 86_400_000, nextStart);
    // 1 % erreicht jeder Führende sofort; erst ab SEASON_VICTORY_MIN_TICK und nach der Haltedauer ist die Season gewonnen
    // (wechselt die Führung kurz davor, später; Tick-genaue Regeln prüft victory.test.ts in game-core)
    for (let i = 0; i < MAX_VICTORY_TICKS && !room.ended; i++) server!.tickNow();
    expect(room.ended).toBe(true);
    expect(room.state.tick).toBeGreaterThanOrEqual(SEASON_VICTORY_MIN_TICK);
    expect(room.season.winnerId).toBeDefined();
    expect(room.snapshot().winnerId).toBe(room.season.winnerId);
    expect(room.season.nextStartsAt).toBe(nextStart);
  });

  it('Siegbedingung ohne Pause: die nächste Season startet sofort, die alte ist mit Sieger archiviert', async () => {
    const store = SeasonStore.open(':memory:');
    const tmp = mkdtempSync(join(tmpdir(), 'qr-season-win-'));
    const settings = new ServerSettings({ ...settingDefaults(DEFAULT_CONFIG), seasonVictoryShare: 1 });
    await start(60_000, {}, { settings, seasons: { store, rawDir: join(tmp, 'seasons'), sampleEvery: 1000 } });
    const player = await connect();
    await player.join('Test');
    const oldMatch = room.matchId;
    for (let i = 0; i < MAX_VICTORY_TICKS && room.matchId === oldMatch; i++) server!.tickNow();
    expect(room.matchId).not.toBe(oldMatch);
    expect(room.ended).toBe(false);
    expect(room.state.tick).toBe(0);
    expect(store.get(oldMatch)?.endedAt).not.toBeNull();
    await expect.poll(() => player.closeCode).toBe(CLOSE_CODE_NEW_SEASON);
    store.close();
    rmSync(tmp, { recursive: true, force: true });
  });
});

describe('Automatischer Start der nächsten Season (Phase 125)', () => {
  it('Ende ohne Startzeitpunkt: archivieren und sofort die nächste Season starten; neue Anmeldung meldet den neuen Start', async () => {
    const store = SeasonStore.open(':memory:');
    const tmp = mkdtempSync(join(tmpdir(), 'qr-season-auto-'));
    await start(60_000, {}, { adminAccounts: ['Cap'], seasons: { store, rawDir: join(tmp, 'seasons'), sampleEvery: 100 } });
    const admin = await connect();
    const welcome = await admin.join('Cap', 'collective');
    expect(welcome.season.startedAt).toBe(room.startedAt);
    const oldMatch = room.matchId;
    const oldStart = room.startedAt;
    const result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 1, endsAt: Date.now() + 100 });
    expect((await result).result).toEqual({ ok: true });
    await expect.poll(() => admin.closeCode).toBe(CLOSE_CODE_NEW_SEASON);
    expect(room.matchId).not.toBe(oldMatch);
    expect(room.ended).toBe(false);
    expect(room.season).toMatchObject({ endsAt: null, endedAt: null });
    expect(store.get(oldMatch)?.endedAt).not.toBeNull();
    // Konto meldet sich neu an: AUTH_OK nennt den Start der neuen Season (Hinweis im Client)
    const again = await connect();
    const auth = await again.resume(admin.session!);
    expect(auth.empireId).toBeNull();
    expect(auth.seasonStartedAt).toBe(room.startedAt);
    expect(auth.seasonStartedAt).toBeGreaterThanOrEqual(oldStart);
    store.close();
    rmSync(tmp, { recursive: true, force: true });
  });

  it('Ende mit Startzeitpunkt: Pause mit eingefrorener Galaxie, zum Termin startet die nächste Season', async () => {
    await start(60_000, {}, { adminAccounts: ['Cap'] });
    const admin = await connect();
    await admin.join('Cap', 'collective');
    const oldMatch = room.matchId;
    const endsAt = Date.now() + 100;
    const nextStartsAt = endsAt + 400;
    const update = admin.next('SEASON_UPDATE');
    admin.send({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 1, endsAt, nextStartsAt });
    expect((await update).season).toMatchObject({ endsAt, nextStartsAt, endedAt: null });
    const ended = await admin.next('SEASON_UPDATE');
    expect(ended.season).toMatchObject({ endsAt, nextStartsAt });
    expect(ended.season.endedAt).not.toBeNull();
    // Pause: beendet, noch dieselbe Partie
    expect(room.ended).toBe(true);
    expect(room.matchId).toBe(oldMatch);
    expect(admin.closeCode).toBeNull();
    await expect.poll(() => admin.closeCode, { timeout: 3000 }).toBe(CLOSE_CODE_NEW_SEASON);
    expect(room.matchId).not.toBe(oldMatch);
    expect(room.ended).toBe(false);
    expect(room.nextStartsAt).toBeNull();
  });

  it('Admin-Knopf startet die nächste Season auch während der Pause sofort', async () => {
    await start(60_000, {}, { adminAccounts: ['Cap'] });
    const admin = await connect();
    await admin.join('Cap', 'collective');
    room.scheduleEnd(Date.now() + 1000, Date.now() + 86_400_000);
    room.end(Date.now());
    const oldMatch = room.matchId;
    const result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SEASON_NEW', requestId: 1 });
    expect((await result).result).toEqual({ ok: true });
    expect(room.matchId).not.toBe(oldMatch);
    expect(room.ended).toBe(false);
    expect(room.nextStartsAt).toBeNull();
  });

  it('lehnt ungültige Startzeitpunkte ab: ohne Ende, nicht nach dem Ende, zu weit entfernt', async () => {
    await start(60_000, {}, { adminAccounts: ['Cap'] });
    const admin = await connect();
    await admin.join('Cap', 'collective');
    const endsAt = Date.now() + 86_400_000;
    const cases: [number | null, number, string][] = [
      [null, endsAt, 'SEASON_NEXT_START_WITHOUT_END'],
      [endsAt, endsAt, 'SEASON_NEXT_START_BEFORE_END'],
      [endsAt, endsAt - 1000, 'SEASON_NEXT_START_BEFORE_END'],
      [endsAt, Date.now() + 400 * 86_400_000, 'SEASON_END_TOO_FAR'],
    ];
    let id = 0;
    for (const [end, next, reason] of cases) {
      const result = admin.next('ADMIN_RESULT');
      admin.send({ type: 'ADMIN_SEASON_SCHEDULE', requestId: ++id, endsAt: end, nextStartsAt: next });
      expect((await result).result).toEqual({ ok: false, reason });
    }
    expect(room.season).toMatchObject({ endsAt: null, endedAt: null });
    expect(room.nextStartsAt).toBeNull();
    // gültig: nach dem Ende; danach mit null wieder „sofort“
    let result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SEASON_SCHEDULE', requestId: ++id, endsAt, nextStartsAt: endsAt + 3_600_000 });
    expect((await result).result).toEqual({ ok: true });
    expect(room.nextStartsAt).toBe(endsAt + 3_600_000);
    result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SEASON_SCHEDULE', requestId: ++id, endsAt, nextStartsAt: null });
    expect((await result).result).toEqual({ ok: true });
    expect(room.nextStartsAt).toBeNull();
  });

  it('Pause übersteht einen Serverneustart: Termin im Raum-Snapshot, danach startet die nächste Season', async () => {
    await start(60_000, {});
    const endsAt = Date.now() + 50;
    room.scheduleEnd(endsAt, endsAt + 300);
    room.end(endsAt);
    expect(room.ended).toBe(true);
    const saved = checkSnapshot(JSON.parse(JSON.stringify(room.snapshot())));
    expect(saved.ok && saved.snapshot.nextStartsAt).toBe(endsAt + 300);
    await stopServer();
    // Neustart mit dem gespeicherten Raum: noch Pause, dann die nächste Season
    const loaded = GameRoom.fromSnapshot(saved.ok ? saved.snapshot : room.snapshot(), { maxPlayers: 4, createToken: () => 't' });
    const oldMatch = loaded.matchId;
    await start(60_000, {}, { room: loaded });
    expect(loaded.ended).toBe(true);
    expect(loaded.season.nextStartsAt).toBe(endsAt + 300);
    await expect.poll(() => loaded.matchId, { timeout: 3000 }).not.toBe(oldMatch);
    expect(loaded.ended).toBe(false);
  });
});

describe('Spielwelten in der öffentlichen Übersicht (Phase 153)', () => {
  it('ohne Weltkonfiguration: world null, keine Liste', async () => {
    await start();
    const guest = await connect();
    const info = guest.next('SEASONS_INFO');
    guest.send({ type: 'SEASONS_INFO_QUERY', requestId: 1 });
    expect(await info).toMatchObject({ world: null, worlds: [] });
  });

  it('nennt die eigene Welt und alle Welten in Anzeigereihenfolge', async () => {
    const worlds = [
      { id: 'vega', name: 'Vega', path: '/w/vega' },
      { id: 'altair', name: 'Altair', path: '/w/altair' },
      { id: 'prisma', name: 'Prisma', path: '/' },
    ];
    await start(60_000, {}, { world: worlds[1], worlds });
    const guest = await connect();
    const info = guest.next('SEASONS_INFO');
    guest.send({ type: 'SEASONS_INFO_QUERY', requestId: 2 });
    const msg = await info;
    expect(msg.world).toEqual(worlds[1]);
    expect(msg.worlds).toEqual(worlds);
    expect(msg.current.tickSeconds).toBe(60);
  });

  it('nennt mit Sitzung das Imperium des Kontos, ohne anzumelden', async () => {
    await start();
    const player = await connect();
    await player.join('Weltenbummler');
    const noEmpire = await connect();
    await noEmpire.auth('Ohneimperium');
    const ask = async (session?: string) => {
      const guest = await connect();
      const info = guest.next('SEASONS_INFO');
      guest.send({ type: 'SEASONS_INFO_QUERY', requestId: 3, ...(session === undefined ? {} : { session }) });
      return info;
    };
    expect((await ask(player.session!)).empire).toBe('Weltenbummler');
    expect((await ask(noEmpire.session!)).empire).toBeNull();
    expect((await ask('ausgedacht')).empire).toBeNull();
    expect(await ask()).not.toHaveProperty('empire');
  });
});

describe('Eröffnung einer Welt (Phase 153)', () => {
  it('Spielstand behält die Eröffnung; eine beendete Season nimmt keine an', () => {
    const options = { maxPlayers: 4, createToken: () => 't' };
    const r = GameRoom.create(1, 3, options);
    expect(r.setOpening(5000)).toEqual({ ok: true });
    expect(r.season.opensAt).toBe(5000);
    const checked = checkSnapshot(JSON.parse(JSON.stringify(r.snapshot())));
    if (!checked.ok) throw new Error('Spielstand ungültig');
    const loaded = GameRoom.fromSnapshot(checked.snapshot, options);
    expect([loaded.opensAt, loaded.openingDue(4999), loaded.openingDue(5000)]).toEqual([5000, false, true]);
    loaded.restart(2, 3, 6000);
    expect(loaded.opensAt).toBeNull();
    loaded.end(7000);
    expect(loaded.setOpening(9000)).toMatchObject({ ok: false });
  });

  it('keine Ticks und keine neuen Imperien bis zur Eröffnung, dann eine frische Season ohne Archiv', async () => {
    const store = SeasonStore.open(':memory:');
    const rawDir = join(mkdtempSync(join(tmpdir(), 'qr-opening-')), 'seasons');
    const server = await start(400, {}, { adminAccounts: ['Cap', 'Boss'], seasons: { store, rawDir, sampleEvery: 100 } });
    const health = async () => (await fetch(`http://127.0.0.1:${server.port}/health`)).status;
    const admin = await connect();
    await admin.join('Cap', 'collective');
    const player = await connect();
    await player.join('Test');
    // die Welt wartet schon auf ihre Eröffnung; der Termin lässt sich verschieben (auf einer laufenden Welt nicht, siehe seasonSafety)
    expect(room.setOpening(Date.now() + 60_000, room.playerIds())).toEqual({ ok: true });

    // nur Admins, nicht in der Vergangenheit, höchstens ein Jahr
    const denied = player.next('ERROR');
    player.send({ type: 'ADMIN_WORLD_OPENING', requestId: 1, opensAt: Date.now() + 60_000 });
    expect((await denied).code).toBe('NOT_ADMIN');
    let result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_WORLD_OPENING', requestId: 2, opensAt: Date.now() - 1000 });
    expect((await result).result).toEqual({ ok: false, reason: 'WORLD_OPENING_IN_PAST' });
    result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_WORLD_OPENING', requestId: 3, opensAt: Date.now() + 400 * 86_400_000 });
    expect((await result).result).toEqual({ ok: false, reason: 'WORLD_OPENING_TOO_FAR' });

    const opensAt = Date.now() + 600;
    const update = player.next('SEASON_UPDATE');
    result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_WORLD_OPENING', requestId: 4, opensAt });
    expect((await result).result).toEqual({ ok: true });
    expect((await update).season).toMatchObject({ opensAt });
    const guest = await connect();
    const info = guest.next('SEASONS_INFO');
    guest.send({ type: 'SEASONS_INFO_QUERY', requestId: 5 });
    expect((await info).current.opensAt).toBe(opensAt);

    // bis dahin: kein Tick; neue Imperien nur für Admins, vorhandene melden sich weiter an
    const tick = room.state.tick;
    const late = await connect();
    await late.auth('Spaet');
    const notOpen = late.next('ERROR');
    late.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'Spaet', race: 'terran' });
    expect((await notOpen).code).toBe('WORLD_NOT_OPEN');
    const boss = await connect();
    expect((await boss.join('Boss')).type).toBe('WELCOME');
    const again = await connect();
    await again.resume(player.session!);
    expect((await again.joinOnly('Test')).type).toBe('WELCOME');
    expect(room.state.tick).toBe(tick);

    // zur Eröffnung: frische Season, nichts archiviert, danach laufen die Ticks
    const oldMatch = room.matchId;
    await expect.poll(() => room.matchId, { timeout: 3000 }).not.toBe(oldMatch);
    expect(room.opensAt).toBeNull();
    // Phase 156: die Wartezeit zählt nach der Eröffnung nicht als Stillstand
    expect(await health()).toBe(200);
    expect(room.playerIds()).toEqual([]);
    expect(store.list()).toEqual([]);
    await expect.poll(() => room.state.tick, { timeout: 3000 }).toBeGreaterThan(0);
  });
});

describe('Öffentliche Season-Übersicht: Version der Welt (Phase 157)', () => {
  it('nennt die Version des Servers, damit die Weltauswahl sie zeigen kann', async () => {
    await start(60_000, {}, { version: '0.42.1' });
    const guest = await connect();
    const info = guest.next('SEASONS_INFO');
    guest.send({ type: 'SEASONS_INFO_QUERY', requestId: 1 });
    expect((await info).serverVersion).toBe('0.42.1');
    // Phase 165: Protokollnummer für die Übersicht
    expect((await info).protocol).toBe(PROTOCOL_VERSION);
  });
});
