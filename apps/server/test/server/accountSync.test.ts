import { afterEach, describe, expect, it } from 'vitest';
import { CLOSE_CODE_ACCOUNT_DELETED } from '@quadrant-reign/game-core';
import { AccountStore, AuthService } from '../../src/accounts';
import { ChatStore } from '../../src/chat';
import { FeedbackStore } from '../../src/feedback';
import { GameRoom } from '../../src/room';
import { archiveCurrent } from '../../src/seasonAdmin';
import { SeasonStore } from '../../src/seasons';
import { startGameServer, type GameServer } from '../../src/server';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client, FAST, PASSWORD, RELAXED } from './helpers';

// Kontolöschung und Passwortänderung wirken in allen Welten (Phase 167): mehrere Server mit gemeinsamer Kontendatenbank
const stops: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  for (const stop of stops.splice(0).reverse()) await stop();
});

function accounts() {
  const store = AccountStore.open(':memory:');
  stops.push(() => store.close());
  return { store, auth: new AuthService(store, { sessionTtlMs: 86_400_000, scrypt: FAST }) };
}

function worldData(seed: number) {
  const dir = mkdtempSync(join(tmpdir(), 'qr-sync-'));
  stops.push(() => rmSync(dir, { recursive: true, force: true }));
  const chat = ChatStore.open(':memory:');
  const room = GameRoom.create(seed, 1, { maxPlayers: 4, createToken: () => 't', chat });
  return { chat, room, feedback: FeedbackStore.open(':memory:'), seasons: { store: SeasonStore.open(':memory:'), rawDir: dir, sampleEvery: 0 } };
}

async function world(auth: AuthService, data: ReturnType<typeof worldData>): Promise<GameServer> {
  const { room, feedback, seasons } = data;
  const server = await startGameServer({ port: 0, tickIntervalMs: 3_600_000, room, auth, feedback, seasons, security: RELAXED, accountSyncMs: 30 });
  stops.push(() => server.close());
  return server;
}

async function login(server: GameServer, mode: 'register' | 'login') {
  const client = await Client.connect(server.port);
  stops.push(() => client.close());
  await client.auth('Cap', PASSWORD, mode);
  return client;
}

describe('Konten über mehrere Welten', () => {
  it('Löschen in einer Welt gibt das Imperium auch in der anderen frei, samt Chat früherer Seasons, Feedback und Ranglisten', async () => {
    const { auth } = accounts();
    const [one, two] = [worldData(1), worldData(2)];
    const [first, second] = [await world(auth, one), await world(auth, two)];
    const a = await login(first, 'register');
    await a.joinOnly('Cap Eins');
    const b = await login(second, 'login');
    const before = await b.joinOnly('Cap Alt');
    const say = async (text: string) => {
      const sent = b.next('CHAT_MESSAGE');
      b.send({ type: 'CHAT_SEND', channel: 'general', text });
      await sent;
    };
    await say('aus der alten Season');
    const account = auth.account(1)!;
    two.feedback.add({ at: 1, kind: 'bug', text: 'Hinweis', context: {} as never, accountId: 1, username: 'Cap', empireId: before.playerId, empireName: 'Cap Alt' });
    // Season endet, die nächste beginnt; auch dort hat das Konto ein Imperium
    const oldMatch = two.room.matchId;
    two.room.end(5);
    archiveCurrent(two.seasons, two.room.snapshot(), oldMatch, 5, 60, 'test', true);
    two.room.restart(9, 1, 6);
    const now = two.room.joinAccount(account, 'Cap Neu', 'terran');
    if (!now.ok) throw new Error('join');
    two.room.chat.send(now.empireId, 'general', 'aus der neuen Season', 7);
    expect(two.chat.count(oldMatch)).toBe(1);

    const closed = b.closed();
    a.send({ type: 'DELETE_ACCOUNT', requestId: 1, password: PASSWORD });
    expect(await closed).toBe(CLOSE_CODE_ACCOUNT_DELETED);
    await expect.poll(() => two.room.state.empires[now.empireId]!.isAI).toBe(true);
    expect(two.room.accountEmpire(account)).toBeNull();
    expect(two.chat.count(oldMatch)).toBe(0);
    expect(two.chat.count(two.room.matchId)).toBe(0);
    expect(two.feedback.forAccount(1)).toEqual([]);
    expect(two.seasons.store.accountSeasons(1)).toEqual([]);
    // der Name bleibt in der Rangliste der alten Season
    expect(JSON.stringify(two.seasons.store.standings(oldMatch))).toContain('Cap Alt');
  });

  it('eine Welt, die beim Löschen nicht lief, holt es beim Start nach', async () => {
    const { auth, store } = accounts();
    const data = worldData(3);
    const created = store.create('Cap', 'hash', 1000)!;
    const joined = data.room.joinAccount(created, 'Cap', 'terran');
    if (!joined.ok) throw new Error('join');
    data.room.chat.send(joined.empireId, 'general', 'Hallo', 1);
    store.deleteAccount(created.id);
    await world(auth, data);
    expect(data.room.state.empires[joined.empireId]!.isAI).toBe(true);
    expect(data.chat.count(data.room.matchId)).toBe(0);
  });

  it('nach einer Passwortänderung enden Verbindungen in anderen Welten, nur dieses Gerät bleibt angemeldet', async () => {
    const { auth } = accounts();
    const [first, second] = [await world(auth, worldData(4)), await world(auth, worldData(5))];
    const here = await login(first, 'register');
    const sameDevice = await Client.connect(second.port);
    stops.push(() => sameDevice.close());
    await sameDevice.resume(here.session!);
    const other = await login(second, 'login');
    const closed = other.closed();
    here.send({ type: 'CHANGE_PASSWORD', requestId: 1, currentPassword: PASSWORD, newPassword: 'ganz-neu-123' });
    expect(await closed).toBe(1000);
    await new Promise((done) => setTimeout(done, 100));
    expect([here.closeCode, sameDevice.closeCode]).toEqual([null, null]);
  });
});
