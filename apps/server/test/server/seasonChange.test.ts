import { afterEach, describe, expect, it } from 'vitest';
import { closeAll, connect, room, server, start } from './helpers';

// Spielserver: Verbindungen aus der alten Season nach dem Start der neuen (Phase 166)
afterEach(closeAll);

describe('Season-Wechsel mit noch offenen Verbindungen', () => {
  /** Neue Season, während ein Client das Schließen nicht beantwortet; seine alte Imperiums-ID gibt es je nach `aiOpponents` wieder. */
  async function changeSeason(aiOpponents: number) {
    await start(60_000, {}, { adminAccounts: ['Cap'], aiOpponents });
    const silent = await connect();
    const { playerId } = await silent.join('Test');
    const admin = await connect();
    await admin.join('Cap', 'collective');
    const oldMatch = room.matchId;
    silent.socket.pause();
    const result = admin.next('ADMIN_RESULT');
    admin.send({ type: 'ADMIN_SEASON_NEW', requestId: 1 });
    expect((await result).result).toEqual({ ok: true });
    await expect.poll(() => room.matchId).not.toBe(oldMatch);
    return { silent, playerId };
  }

  it('Beitritt und Tick laufen weiter, auch wenn es das alte Imperium nicht mehr gibt', async () => {
    const { playerId } = await changeSeason(1);
    // die Einstellung „KI je Rasse“ füllt neue Partien auf; die alte ID darf hier nicht wieder vergeben sein
    if (room.state.empires[playerId]) throw new Error(`Testaufbau: ${playerId} gibt es in der neuen Season`);
    const next = await connect();
    expect((await next.join('Neu')).playerId).not.toBe('');
    server!.tickNow();
    expect(room.state.tick).toBe(1);
  });

  it('die alte Verbindung steuert kein Imperium der neuen Season', async () => {
    const { silent, playerId } = await changeSeason(12);
    expect(room.state.empires[playerId]?.isAI).toBe(true);
    const before = room.state;
    silent.send({ type: 'ACTION', requestId: 1, action: { type: 'ANNEX_QUADRANTS', empireId: playerId, count: 1 } });
    // eine zweite Verbindung danach: ihre Antwort kommt erst nach der Verarbeitung der alten Nachricht
    const other = await connect();
    const info = other.next('SEASONS_INFO');
    other.send({ type: 'SEASONS_INFO_QUERY', requestId: 1 });
    await info;
    await new Promise((r) => setTimeout(r, 50));
    expect(room.state).toBe(before);
  });
});
