import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { WebSocket, type ClientOptions } from 'ws';
import { CLOSE_CODE_REPLACED, PROTOCOL_VERSION, type ServerMessage } from '@quadrant-reign/game-core';
import { GameRoom } from '../src/room';
import type { SecurityOptions } from '../src/security';
import { CLOSE_CODE_POLICY, MAX_MESSAGE_BYTES, startGameServer, type GameServer, type GameServerOptions } from '../src/server';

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

  static connect(port: number, options: ClientOptions = {}, scheme = 'ws'): Promise<Client> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(`${scheme}://127.0.0.1:${port}`, options);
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

  /** Wartet auf das Ende der Verbindung und liefert den Close-Code. */
  closed(): Promise<number> {
    if (this.closeCode !== null) return Promise.resolve(this.closeCode);
    return new Promise((resolve) => this.socket.once('close', (code) => resolve(code)));
  }
}

/** Versucht zu verbinden und liefert den HTTP-Status, mit dem der Server ablehnt (oder 101 bei Erfolg). */
function upgradeStatus(port: number, options: ClientOptions = {}): Promise<number> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}`, options);
    socket.once('unexpected-response', (_req, res) => {
      resolve(res.statusCode ?? 0);
      socket.terminate();
    });
    socket.once('open', () => {
      resolve(101);
      socket.terminate();
    });
    socket.once('error', (error) => {
      if (!String(error).includes('Unexpected server response')) reject(error);
    });
  });
}

let server: GameServer | null = null;
const clients: Client[] = [];
let saves = 0;

/** Großzügige Limits, damit die Funktionstests nicht an Schutzmaßnahmen scheitern. */
const RELAXED: Partial<SecurityOptions> = { newEmpiresPerIpPerHour: 100 };

async function start(
  tickIntervalMs = 60_000,
  security: Partial<SecurityOptions> = {},
  extra: Partial<GameServerOptions> = {},
): Promise<GameServer> {
  let n = 0;
  saves = 0;
  const room = GameRoom.create(1, 3, { maxPlayers: 4, createToken: () => `token-${++n}` });
  server = await startGameServer({
    port: 0,
    tickIntervalMs,
    room,
    onChange: () => saves++,
    security: { ...RELAXED, ...security },
    ...extra,
  });
  return server;
}

async function connect(options: ClientOptions = {}): Promise<Client> {
  const c = await Client.connect(server!.port, options);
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

describe('Schutzmaßnahmen', () => {
  it('lehnt fremde Origins ab und erlaubt lokale sowie Clients ohne Origin', async () => {
    const s = await start();
    expect(await upgradeStatus(s.port, { origin: 'https://evil.example' })).toBe(403);
    expect(await upgradeStatus(s.port, { origin: 'http://localhost:5173' })).toBe(101);
    expect(await upgradeStatus(s.port)).toBe(101);
  });

  it('erlaubt konfigurierte Origins', async () => {
    const s = await start(60_000, { allowedOrigins: ['https://game.example'] });
    expect(await upgradeStatus(s.port, { origin: 'https://game.example' })).toBe(101);
    expect(await upgradeStatus(s.port, { origin: 'http://localhost:5173' })).toBe(403);
  });

  it('begrenzt Verbindungen pro IP und gesamt', async () => {
    let s = await start(60_000, { maxConnectionsPerIp: 2 });
    const a = await connect();
    await connect();
    expect(await upgradeStatus(s.port)).toBe(429);
    a.close();
    await a.closed();
    expect(await upgradeStatus(s.port)).toBe(101);
    for (const c of clients.splice(0)) c.close();
    await s.close();

    s = await start(60_000, { maxConnections: 1 });
    await connect();
    expect(await upgradeStatus(s.port)).toBe(503);
  });

  it('nutzt X-Forwarded-For nur mit TRUST_PROXY', async () => {
    let s = await start(60_000, { maxConnectionsPerIp: 1 });
    await connect({ headers: { 'X-Forwarded-For': '203.0.113.1' } });
    expect(await upgradeStatus(s.port, { headers: { 'X-Forwarded-For': '203.0.113.2' } })).toBe(429);
    for (const c of clients.splice(0)) c.close();
    await s.close();

    s = await start(60_000, { maxConnectionsPerIp: 1, trustProxy: true });
    await connect({ headers: { 'X-Forwarded-For': '203.0.113.1' } });
    expect(await upgradeStatus(s.port, { headers: { 'X-Forwarded-For': '203.0.113.2' } })).toBe(101);
    expect(await upgradeStatus(s.port, { headers: { 'X-Forwarded-For': '203.0.113.1' } })).toBe(429);
  });

  it('verwirft zu viele Nachrichten und trennt bei anhaltender Flut', async () => {
    await start(60_000, { messagesPerSecond: 1, messageBurst: 3 });
    const c = await connect();
    const errors = () => c.messages.flatMap((m) => (m.type === 'ERROR' ? [m.code] : []));
    for (let i = 0; i < 4; i++) c.send('kein json');
    await c.next('ERROR'); // RATE_LIMITED kommt nach den drei INVALID_MESSAGE
    await new Promise((r) => setTimeout(r, 50));
    expect(errors()).toEqual(['INVALID_MESSAGE', 'INVALID_MESSAGE', 'INVALID_MESSAGE', 'RATE_LIMITED']);
    for (let i = 0; i < 10; i++) c.send('kein json');
    expect(await c.closed()).toBe(CLOSE_CODE_POLICY);
    expect(errors().filter((e) => e === 'RATE_LIMITED')).toHaveLength(1);
  });

  it('begrenzt neue Imperien pro IP, Wiederverbinden bleibt möglich', async () => {
    await start(60_000, { newEmpiresPerIpPerHour: 1 });
    const a = await connect();
    const w = await a.join('Alpha');
    const b = await connect();
    const err = b.next('ERROR');
    b.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'Beta', race: 'terran' });
    expect((await err).code).toBe('TOO_MANY_EMPIRES');
    expect((await b.join('egal', 'terran', w.token)).playerId).toBe(w.playerId);
  });

  it('trennt Verbindungen, die nicht rechtzeitig beitreten', async () => {
    await start(60_000, { joinTimeoutMs: 50 });
    const idle = await connect();
    const joined = await connect();
    await joined.join('Alpha');
    expect(await idle.closed()).toBe(CLOSE_CODE_POLICY);
    await new Promise((r) => setTimeout(r, 100));
    expect(joined.closeCode).toBeNull();
  });

  it('trennt Clients, die nicht auf Pings antworten', async () => {
    await start(60_000, { heartbeatMs: 40 });
    const silent = await connect({ autoPong: false });
    const healthy = await connect();
    expect(await silent.closed()).toBe(1006);
    await new Promise((r) => setTimeout(r, 120));
    expect(healthy.closeCode).toBeNull();
  });

  it('beantwortet normale HTTP-Anfragen mit 426', async () => {
    const s = await start();
    const status = await new Promise<number>((resolve, reject) => {
      request({ host: '127.0.0.1', port: s.port, path: '/' }, (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      })
        .on('error', reject)
        .end();
    });
    expect(status).toBe(426);
  });

  it('läuft mit Zertifikat als wss://', async () => {
    const fixture = (name: string) => readFileSync(join(import.meta.dirname, 'fixtures', name));
    const cert = fixture('test-cert.pem');
    const s = await start(60_000, {}, { tls: { cert, key: fixture('test-key.pem') } });
    const c = await Client.connect(s.port, { ca: cert }, 'wss');
    clients.push(c);
    expect((await c.join('Alpha')).view.self.name).toBe('Alpha');
  });
});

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
    saves = 0;
    alpha.send({ type: 'CHAT_SEND', text: '  Hallo\nGalaxis  ', empireId: 'empire-99', name: 'Fake' });
    const { message } = await toBeta;
    expect(message).toMatchObject({ id: 1, empireId: playerId, name: 'Alpha', text: 'Hallo Galaxis' });
    expect((await toAlpha).message).toEqual(message);
    expect(saves).toBe(1);

    // Wer später kommt oder neu verbindet, bekommt den Verlauf
    const gamma = await connect();
    const history = gamma.next('CHAT_HISTORY');
    await gamma.join('Gamma');
    expect((await history).messages).toEqual([message]);
  });

  it('lehnt leere und zu lange Nachrichten und Chat vor dem Beitritt ab', async () => {
    await start();
    const c = await connect();
    c.send({ type: 'CHAT_SEND', text: 'Hi' });
    expect((await c.next('ERROR')).code).toBe('NOT_JOINED');
    await c.join('Alpha');
    c.send({ type: 'CHAT_SEND', text: '   ' });
    expect((await c.next('ERROR')).code).toBe('INVALID_CHAT');
    c.send({ type: 'CHAT_SEND', text: 'x'.repeat(301) });
    expect((await c.next('ERROR')).code).toBe('INVALID_CHAT');
    expect(c.messages.some((m) => m.type === 'CHAT_MESSAGE')).toBe(false);
  });

  it('begrenzt Chatnachrichten je Verbindung, ohne zu trennen', async () => {
    await start(60_000, { chatBurst: 2, chatMessagesPerMinute: 1 });
    const c = await connect();
    await c.join('Alpha');
    for (const text of ['eins', 'zwei', 'drei']) c.send({ type: 'CHAT_SEND', text });
    expect((await c.next('ERROR')).code).toBe('CHAT_RATE_LIMITED');
    // Aktionen laufen weiter
    c.send({ type: 'ACTION', requestId: 1, action: { type: 'ANNEX_QUADRANTS', empireId: 'x', count: 1 } });
    expect((await c.next('ACTION_RESULT')).result.ok).toBe(true);
    expect(c.messages.filter((m) => m.type === 'CHAT_MESSAGE')).toHaveLength(2);
    expect(c.closeCode).toBeNull();
  });
});

describe('Admin', () => {
  const setQuadrants = (requestId: number, targetId: string, quadrants: number) => ({
    type: 'ADMIN_ACTION',
    requestId,
    action: { type: 'ADMIN_SET_EMPIRE', targetId, changes: { quadrants } },
  });

  it('nur konfigurierte Imperien sind Admin und bekommen die Übersicht', async () => {
    await start(60_000, {}, { adminEmpires: ['empire-04'] });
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

  it('Admin ändert ein Imperium: Ergebnis, Speichern, neue Sicht für alle', async () => {
    const logs: string[] = [];
    await start(60_000, {}, { adminEmpires: ['empire-04'], log: (m) => logs.push(m) });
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
