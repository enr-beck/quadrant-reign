import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { CLOSE_CODE_REPLACED, PROTOCOL_VERSION, type ServerMessage } from '@quadrant-reign/game-core';
import { GameRoom } from '../src/room';
import { MAX_MESSAGE_BYTES, startGameServer, type GameServer } from '../src/server';

/** Testclient: sammelt Nachrichten und wartet gezielt auf bestimmte Typen. */
class Client {
  readonly messages: ServerMessage[] = [];
  private waiters: { match: (m: ServerMessage) => boolean; resolve: (m: ServerMessage) => void }[] = [];
  closeCode: number | null = null;

  private constructor(readonly socket: WebSocket) {
    socket.on('message', (data) => {
      const msg = JSON.parse(data.toString()) as ServerMessage;
      this.messages.push(msg);
      const waiter = this.waiters.find((w) => w.match(msg));
      if (waiter) {
        this.waiters = this.waiters.filter((w) => w !== waiter);
        waiter.resolve(msg);
      }
    });
    socket.on('close', (code) => {
      this.closeCode = code;
    });
  }

  static connect(port: number): Promise<Client> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}`);
      const client = new Client(socket);
      socket.once('open', () => resolve(client));
      socket.once('error', reject);
    });
  }

  send(value: unknown): void {
    this.socket.send(typeof value === 'string' ? value : JSON.stringify(value));
  }

  /** Wartet auf die nächste (noch nicht abgeholte) Nachricht des Typs. */
  next<T extends ServerMessage['type']>(type: T, timeoutMs = 2000): Promise<Extract<ServerMessage, { type: T }>> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error(`Timeout beim Warten auf ${type}`)), timeoutMs);
      this.waiters.push({
        match: (m) => m.type === type,
        resolve: (m) => {
          clearTimeout(timeout);
          resolve(m as Extract<ServerMessage, { type: T }>);
        },
      });
    });
  }

  async join(name: string, race = 'terran', token?: string) {
    const welcome = this.next('WELCOME');
    this.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name, race, ...(token ? { token } : {}) });
    return welcome;
  }

  close(): void {
    this.socket.close();
  }
}

let server: GameServer | null = null;
const clients: Client[] = [];
let saves = 0;

async function start(tickIntervalMs = 60_000): Promise<GameServer> {
  let n = 0;
  saves = 0;
  const room = GameRoom.create(1, 3, { maxPlayers: 4, createToken: () => `token-${++n}` });
  server = await startGameServer({ port: 0, tickIntervalMs, room, onChange: () => saves++ });
  return server;
}

async function connect(): Promise<Client> {
  const c = await Client.connect(server!.port);
  clients.push(c);
  return c;
}

afterEach(async () => {
  for (const c of clients.splice(0)) c.close();
  await server?.close();
  server = null;
});

describe('Spielserver über WebSocket', () => {
  it('Beitritt liefert Spielersicht, Token und Tick-Takt', async () => {
    const s = await start(30_000);
    const a = await connect();
    const welcome = await a.join('Alpha', 'drakonid');
    expect(welcome.playerId).toBe('empire-04');
    expect(welcome.token).toBe('token-1');
    expect(welcome.view.self.name).toBe('Alpha');
    expect(welcome.view.empires['empire-01']).not.toHaveProperty('resources');
    expect(welcome.tickIntervalMs).toBe(30_000);
    expect(welcome.msUntilNextTick).toBeGreaterThan(29_000);
    expect(welcome.msUntilNextTick).toBeLessThanOrEqual(30_000);
    void s;
    expect(saves).toBe(1);
  });

  it('neue Spieler erscheinen bei den anderen; Aktionen werden geprüft und verteilt', async () => {
    await start();
    const a = await connect();
    const b = await connect();
    const wa = await a.join('Alpha');
    const update = a.next('STATE_UPDATE');
    const wb = await b.join('Beta');
    expect((await update).view.empires[wb.playerId]?.name).toBe('Beta');

    // Gültige Aktion: Ergebnis an den Absender, neue Sicht an alle
    const result = a.next('ACTION_RESULT');
    const updA = a.next('STATE_UPDATE');
    const updB = b.next('STATE_UPDATE');
    a.send({ type: 'ACTION', requestId: 7, action: { type: 'BUILD', empireId: wb.playerId, building: 'dock', count: 1 } });
    expect(await result).toEqual({ type: 'ACTION_RESULT', requestId: 7, result: { ok: true } });
    expect((await updA).view.self.buildQueue).toHaveLength(1);
    // Die fremde empireId in der Nachricht wurde ignoriert: Beta hat keinen Auftrag
    expect((await updB).view.self.buildQueue).toHaveLength(0);
    expect(wa.view.self.buildQueue).toHaveLength(0);

    // Ungültige Aktion: nur Ergebnis, kein Update
    const rejected = a.next('ACTION_RESULT');
    a.send({ type: 'ACTION', requestId: 8, action: { type: 'BUILD', empireId: 'x', building: 'dock', count: 99_999 } });
    expect((await rejected).result).toEqual({ ok: false, reason: 'NO_FREE_QUADRANTS' });
  });

  it('Tick schickt jedem Spieler seine Sicht und den nächsten Tick-Zeitpunkt', async () => {
    const s = await start();
    const a = await connect();
    const w = await a.join('Alpha');
    const tick = a.next('TICK_UPDATE');
    s.tickNow();
    const msg = await tick;
    expect(msg.view.tick).toBe(w.view.tick + 1);
    expect(msg.view.self.resources.credits).toBeGreaterThan(w.view.self.resources.credits);
    expect(msg.msUntilNextTick).toBe(60_000);
  });

  it('tickt selbstständig im eingestellten Takt', async () => {
    await start(50);
    const a = await connect();
    await a.join('Alpha');
    const first = await a.next('TICK_UPDATE');
    const second = await a.next('TICK_UPDATE');
    expect(second.view.tick).toBe(first.view.tick + 1);
  });

  it('Wiederverbinden mit Token übernimmt das Imperium und meldet die alte Verbindung ab', async () => {
    await start();
    const a = await connect();
    const w = await a.join('Alpha');
    const closed = new Promise<number>((resolve) => a.socket.once('close', (code) => resolve(code)));

    const again = await connect();
    const w2 = await again.join('egal', 'elonid', w.token);
    expect(w2.playerId).toBe(w.playerId);
    expect(w2.view.self.name).toBe('Alpha');
    expect(await closed).toBe(CLOSE_CODE_REPLACED);
  });

  it('meldet Protokollfehler', async () => {
    await start();
    const c = await connect();

    let err = c.next('ERROR');
    c.send('kein json');
    expect((await err).code).toBe('INVALID_MESSAGE');

    err = c.next('ERROR');
    c.send({ type: 'ACTION', requestId: 1, action: { type: 'BUILD', empireId: 'x', building: 'dock', count: 1 } });
    expect((await err).code).toBe('NOT_JOINED');

    err = c.next('ERROR');
    c.send({ type: 'JOIN', protocol: PROTOCOL_VERSION + 1, name: 'A', race: 'terran' });
    expect((await err).code).toBe('PROTOCOL_MISMATCH');

    err = c.next('ERROR');
    c.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'A', race: 'terran', token: 'falsch' });
    expect((await err).code).toBe('UNKNOWN_TOKEN');

    await c.join('A');
    err = c.next('ERROR');
    c.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'A', race: 'terran' });
    expect((await err).code).toBe('ALREADY_JOINED');
  });

  it('trennt Clients mit übergroßen Nachrichten', async () => {
    await start();
    const c = await connect();
    const closed = new Promise<number>((resolve) => c.socket.once('close', (code) => resolve(code)));
    c.send('x'.repeat(MAX_MESSAGE_BYTES + 1));
    expect(await closed).toBe(1009);
  });
});
