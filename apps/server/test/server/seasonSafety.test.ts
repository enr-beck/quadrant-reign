import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CLOSE_CODE_NEW_SEASON, OPENING_TO_BE_ANNOUNCED, PROTOCOL_VERSION } from '@quadrant-reign/game-core';
import { checkSnapshot, GameRoom } from '../../src/room';
import { SeasonStore } from '../../src/seasons';
import { closeAll, connect, room, server, start } from './helpers';

// Spielserver: Keine Season geht ohne Archiv oder gesicherten Stand verloren, keine Eröffnung auf laufender Welt (Phase 166)
let tmp: string;
let rawDir: string;
let store: SeasonStore;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'qr-season-safety-'));
  rawDir = join(tmp, 'seasons');
  store = SeasonStore.open(':memory:');
});
afterEach(async () => {
  await closeAll();
  store.close();
  rmSync(tmp, { recursive: true, force: true });
});

const launch = (extra = {}) => start(60_000, {}, { adminAccounts: ['Cap'], timerRetryMs: 50, seasons: { store, rawDir, sampleEvery: 100 }, ...extra });
/** eine Datei an der Stelle des Ordners: Spielstände lassen sich nicht ablegen */
const blockRawDir = () => writeFileSync(rawDir, '');
const rawTick = (matchId: string) => (JSON.parse(readFileSync(join(rawDir, `${matchId}.json`), 'utf8')) as { state: { tick: number } }).state.tick;

async function joinAdmin() {
  const admin = await connect();
  await admin.join('Cap', 'collective');
  return admin;
}

describe('Neue Season nur mit gesichertem alten Stand', () => {
  it('Admin-Knopf: lässt sich der Stand nicht sichern, läuft die Season weiter und der Admin erfährt es', async () => {
    await launch();
    const admin = await joinAdmin();
    server!.tickNow();
    const match = room.matchId;
    blockRawDir();
    let result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SEASON_NEW', requestId: 1 });
    expect((await result).result).toEqual({ ok: false, reason: 'SEASON_NOT_SECURED' });
    expect(room.matchId).toBe(match);
    expect(room.ended).toBe(false);
    expect(admin.closeCode).toBeNull();
    // Ursache behoben: jetzt klappt es
    rmSync(rawDir);
    result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SEASON_NEW', requestId: 2 });
    expect((await result).result).toEqual({ ok: true });
    await expect.poll(() => admin.closeCode).toBe(CLOSE_CODE_NEW_SEASON);
    expect(store.get(match)?.endedAt).not.toBeNull();
    expect(rawTick(match)).toBe(1);
  });

  it('Season-Ende: Die nächste startet erst, wenn der alte Stand gesichert ist, dann von selbst', async () => {
    await launch({ seasonEndAt: Date.now() + 100 });
    server!.tickNow();
    const match = room.matchId;
    blockRawDir();
    await expect.poll(() => room.ended).toBe(true);
    await new Promise((r) => setTimeout(r, 200));
    expect(room.matchId).toBe(match);
    // der Termin steht im Spielstand: auch nach einem Neustart des Servers geht es weiter
    expect(room.snapshot().nextStartsAt).toBeDefined();
    rmSync(rawDir);
    await expect.poll(() => room.matchId, { timeout: 5000 }).not.toBe(match);
    expect(store.get(match)?.endedAt).not.toBeNull();
    expect(rawTick(match)).toBe(1);
  });

  it('fällt nur die Archiv-Datenbank aus, reicht der abgelegte Spielstand', async () => {
    const lines: string[] = [];
    await launch({ log: (line: string) => lines.push(line) });
    const admin = await joinAdmin();
    server!.tickNow();
    const match = room.matchId;
    store.archive = () => {
      throw new Error('database is locked');
    };
    const result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SEASON_NEW', requestId: 1 });
    expect((await result).result).toEqual({ ok: true });
    await expect.poll(() => room.matchId).not.toBe(match);
    expect(rawTick(match)).toBe(1);
    expect(lines.some((l) => l.includes('FEHLER beim Archivieren') && l.includes(`${match}.json`))).toBe(true);
  });

  it('Eröffnung: Eine Welt, die schon Ticks hatte, wird vorher als Zwischenstand archiviert', async () => {
    await launch();
    await joinAdmin();
    room.setOpening(Date.now() + 200, room.playerIds());
    server!.tickNow();
    expect(room.state.tick).toBe(1);
    const match = room.matchId;
    await expect.poll(() => room.matchId, { timeout: 3000 }).not.toBe(match);
    expect(store.get(match)).toMatchObject({ tick: 1, endedAt: null });
    expect(existsSync(join(rawDir, `${match}.json`))).toBe(true);
  });
});

describe('Eröffnung nur ohne laufende Season', () => {
  const plan = async (admin: Awaited<ReturnType<typeof connect>>, requestId: number, opensAt: number | null) => {
    const result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_WORLD_OPENING', requestId, opensAt });
    return (await result).result;
  };
  const refused = { ok: false, reason: 'WORLD_OPENING_RUNNING' };

  it('wird abgelehnt, sobald Ticks gelaufen sind; die Season läuft weiter', async () => {
    await launch();
    const admin = await joinAdmin();
    server!.tickNow();
    expect(await plan(admin, 1, Date.now() + 60_000)).toEqual(refused);
    expect(room.opensAt).toBeNull();
    server!.tickNow();
    expect(room.state.tick).toBe(2);
  });

  it('wird abgelehnt, sobald Spieler ein Imperium haben, auch vor dem ersten Tick', async () => {
    await launch();
    const admin = await joinAdmin();
    await (await connect()).join('Test');
    expect(await plan(admin, 1, Date.now() + 60_000)).toEqual(refused);
  });

  it('auf einer frischen Welt lässt sie sich planen, verschieben und aufheben', async () => {
    await launch();
    const admin = await joinAdmin();
    const at = Date.now() + 60_000;
    expect(await plan(admin, 1, at)).toEqual({ ok: true });
    expect(await plan(admin, 2, at + 1000)).toEqual({ ok: true });
    expect(room.opensAt).toBe(at + 1000);
    expect(await plan(admin, 3, null)).toEqual({ ok: true });
    expect(room.opensAt).toBeNull();
  });

  it('„Termin folgt“ (Phase 175): bleibt ohne Datum geschlossen, auch nach dem Laden, bis ein Termin kommt', async () => {
    await launch();
    const admin = await joinAdmin();
    expect(await plan(admin, 1, Date.now() + 60_000)).toEqual({ ok: true });
    const update = admin.next('SEASON_UPDATE');
    expect(await plan(admin, 2, OPENING_TO_BE_ANNOUNCED)).toEqual({ ok: true });
    expect((await update).season.opensAt).toBe(OPENING_TO_BE_ANNOUNCED);
    const match = room.matchId;
    // keine Eröffnung von selbst (setTimeout verträgt so lange Wartezeiten nicht), /health bleibt in Ordnung
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect([room.matchId, room.state.tick, room.openingDue(Date.now())]).toEqual([match, 0, false]);
    expect((await fetch(`http://127.0.0.1:${server!.port}/health`)).status).toBe(200);
    const late = await connect();
    await late.auth('Spaet');
    const refusedJoin = late.next('ERROR');
    late.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'Spaet', race: 'terran' });
    expect((await refusedJoin).code).toBe('WORLD_NOT_OPEN');
    const checked = checkSnapshot(JSON.parse(JSON.stringify(room.snapshot())));
    if (!checked.ok) throw new Error('Spielstand ungültig');
    expect(GameRoom.fromSnapshot(checked.snapshot, { maxPlayers: 4, createToken: () => 't' }).opensAt).toBe(OPENING_TO_BE_ANNOUNCED);
    // andere Zeitpunkte jenseits der Grenze bleiben verboten, ein Termin eröffnet die Welt wie gewohnt
    expect(await plan(admin, 3, OPENING_TO_BE_ANNOUNCED - 1)).toEqual({ ok: false, reason: 'WORLD_OPENING_TOO_FAR' });
    expect(await plan(admin, 4, Date.now() + 300)).toEqual({ ok: true });
    await expect.poll(() => room.matchId, { timeout: 3000 }).not.toBe(match);
    expect(room.opensAt).toBeNull();
  });
});
