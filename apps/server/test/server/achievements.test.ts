import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { AchievementService, AchievementStore } from '../../src/achievements';
import { SeasonStore } from '../../src/seasons';
import { closeAll, connect, PASSWORD, room, server, start } from './helpers';

// Spielserver: Achievements am Konto (Phase 170)
afterEach(closeAll);

const service = () => new AchievementService({ store: AchievementStore.open(':memory:'), worldName: 'Vega' });

describe('Achievements', () => {
  it('Meldung an das verbundene Konto, sonst beim nächsten Beitritt; Übersicht nur mit Konto', async () => {
    const achievements = service();
    await start(60_000, {}, { achievements });
    const a = await connect();
    const { playerId } = await a.join('Alpha');
    const earned = a.next('ACHIEVEMENTS_EARNED');
    a.send({ type: 'ACTION', requestId: 1, action: { type: 'ALLIANCE_FOUND', empireId: playerId, name: 'Nordlicht', tag: 'NL' } });
    expect((await earned).earned).toEqual(expect.arrayContaining([{ id: 'allianceJoined', tier: 1 }, { id: 'allianceFounded', tier: 1 }]));

    const answer = a.next('ACHIEVEMENTS');
    a.send({ type: 'ACHIEVEMENTS_QUERY', requestId: 2 });
    const overview = await answer;
    expect(overview).toMatchObject({ requestId: 2, available: true, best: { allianceJoined: 1 } });
    expect(overview.earned.find((e) => e.id === 'allianceFounded')).toMatchObject({ tier: 1, world: 'Vega' });

    const session = a.session!;
    a.close();
    await a.closed();
    const accountId = room.accountEmpires()[0]!.accountId;
    achievements['store'].record([{ accountId, best: { theft: 10_000 }, tiers: [{ id: 'theft', tier: 1 }] }], { at: 1, world: 'Altair', matchId: 'x' });
    const back = await connect();
    await back.resume(session);
    const later = back.next('ACHIEVEMENTS_EARNED');
    await back.joinOnly('Alpha');
    expect((await later).earned).toEqual([{ id: 'theft', tier: 1 }]);

    const guest = await connect();
    const denied = guest.next('ERROR');
    guest.send({ type: 'ACHIEVEMENTS_QUERY', requestId: 3 });
    expect((await denied).code).toBe('NOT_AUTHENTICATED');
  });

  it('ohne Datenbank: available false; Konto löschen entfernt die Achievements', async () => {
    await start(60_000);
    const a = await connect();
    await a.join('Alpha');
    const answer = a.next('ACHIEVEMENTS');
    a.send({ type: 'ACHIEVEMENTS_QUERY', requestId: 1 });
    expect(await answer).toEqual({ type: 'ACHIEVEMENTS', requestId: 1, available: false, earned: [], best: {} });
    await closeAll();

    const achievements = service();
    await start(60_000, {}, { achievements });
    const b = await connect();
    await b.join('Beta');
    server!.tickNow();
    const { accountId } = room.accountEmpires()[0]!;
    expect(achievements.overview(accountId).best.points).toBeGreaterThan(0);
    const closed = b.closed();
    b.send({ type: 'DELETE_ACCOUNT', requestId: 2, password: PASSWORD });
    await closed;
    expect(achievements.exportFor(accountId)).toEqual({ earned: [], best: {}, seasons: [] });
  });

  it('eine beendete Season landet beim Konto', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'qr-ach-'));
    const store = SeasonStore.open(':memory:');
    const achievements = service();
    await start(60_000, {}, { achievements, adminAccounts: ['Cap'], seasons: { store, rawDir: dir, sampleEvery: 0 } });
    const admin = await connect();
    await admin.join('Cap');
    const { accountId } = room.accountEmpires()[0]!;
    const oldMatch = room.matchId;
    const result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SEASON_NEW', requestId: 1 });
    expect((await result).result).toEqual({ ok: true });
    expect(achievements['store'].isImported(oldMatch)).toBe(true);
    expect(achievements.overview(accountId).best.quadrants).toBeGreaterThan(0);
    await closeAll();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });
});
