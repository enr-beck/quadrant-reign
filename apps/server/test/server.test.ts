import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { request } from 'node:http';
import { join } from 'node:path';
import { WebSocket, type ClientOptions } from 'ws';
import { appendEvents, CLOSE_CODE_ACCOUNT_DELETED, dmChannel, CLOSE_CODE_REPLACED, PROTOCOL_VERSION, type ServerMessage } from '@quadrant-reign/game-core';
import { AccountStore, AuthService } from '../src/accounts';
import { FeedbackStore } from '../src/feedback';
import { HostilityStore } from '../src/hostility';
import { GameRoom } from '../src/room';
import { SEASON_SERIES_TOP } from '../src/seasonAdmin';
import { SeasonStore } from '../src/seasons';
import type { SecurityOptions } from '../src/security';
import { CLOSE_CODE_POLICY, MAX_MESSAGE_BYTES, startGameServer, type GameServer, type GameServerOptions } from '../src/server';
import { ServerSettings, settingDefaults } from '../src/settings';
import { DEFAULT_CONFIG } from '../src/config';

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

  /** Sitzung nach erfolgreicher Anmeldung */
  session: string | null = null;

  /** Meldet an (Standard: neues Konto) und liefert AUTH_OK; Fehler lösen eine Ausnahme aus. */
  async auth(username: string, password = PASSWORD, mode: 'register' | 'login' = 'register') {
    const answer = new Promise<ServerMessage>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timeout beim Warten auf AUTH_OK')), 2000);
      this.waiters.push({
        match: (m) => m.type === 'AUTH_OK' || m.type === 'ERROR',
        resolve: (m) => {
          clearTimeout(timeout);
          resolve(m);
        },
      });
    });
    this.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode, username, password });
    const result = await answer;
    if (result.type !== 'AUTH_OK') throw new Error(`Anmeldung fehlgeschlagen: ${result.type === 'ERROR' ? result.code : result.type}`);
    this.session = result.session;
    return result;
  }

  async resume(session: string) {
    const ok = this.next('AUTH_OK');
    this.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'session', session });
    return ok;
  }

  /** Beitritt ohne Token: registriert vorher ein Konto mit dem Namen des Imperiums. Mit Token: ohne Konto. */
  async join(name: string, race = 'terran', token?: string) {
    if (token === undefined && this.session === null) await this.auth(usernameFor(name));
    return this.joinOnly(name, race, token);
  }

  /** Nur die JOIN-Nachricht, ohne vorherige Anmeldung. */
  async joinOnly(name: string, race = 'terran', token?: string) {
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

const PASSWORD = 'passwort123';

/** Benutzername aus einem Imperiumsnamen (nur erlaubte Zeichen, mindestens drei). */
const usernameFor = (name: string) => name.replace(/[^\p{L}\p{N}_-]/gu, '_').padEnd(3, '_');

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
let room: GameRoom;
const clients: Client[] = [];
let saves = 0;

/** Großzügige Limits, damit die Funktionstests nicht an Schutzmaßnahmen scheitern. */
const RELAXED: Partial<SecurityOptions> = { newEmpiresPerIpPerHour: 100, accountsPerIpPerHour: 100 };
/** schnelle scrypt-Parameter nur für Tests */
const FAST = { N: 1024, r: 8, p: 1 };

async function start(
  tickIntervalMs = 60_000,
  security: Partial<SecurityOptions> = {},
  extra: Partial<GameServerOptions> = {},
): Promise<GameServer> {
  let n = 0;
  saves = 0;
  let sessions = 0;
  room = GameRoom.create(1, 3, { maxPlayers: 4, createToken: () => `token-${++n}` });
  const auth = new AuthService(AccountStore.open(':memory:'), {
    sessionTtlMs: 24 * 60 * 60 * 1000,
    scrypt: FAST,
    createToken: () => `session-${++sessions}`,
  });
  server = await startGameServer({
    port: 0,
    tickIntervalMs,
    room,
    auth,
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
    // Konto-Imperium: kein Token, stattdessen der Benutzername
    expect(welcome).not.toHaveProperty('token');
    expect(welcome.username).toBe('Alpha');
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

  it('Allianz (Phase 91): Beitritt liefert den Verlauf des Allianz-Kanals, Nachrichten nur an Mitglieder', async () => {
    await start();
    const a = await connect();
    const b = await connect();
    const c = await connect();
    const wa = await a.join('Alpha');
    const wb = await b.join('Beta');
    await c.join('Gamma');
    const act = async (client: Client, requestId: number, action: Record<string, unknown>) => {
      const result = client.next('ACTION_RESULT');
      client.send({ type: 'ACTION', requestId, action });
      expect((await result).result).toEqual({ ok: true });
    };
    await act(a, 1, { type: 'ALLIANCE_FOUND', empireId: wa.playerId, name: 'Sternenbund', tag: 'SB' });
    const own = a.next('CHAT_MESSAGE');
    a.send({ type: 'CHAT_SEND', channel: 'alliance:1', text: 'Willkommen' });
    expect((await own).message.text).toBe('Willkommen');
    await act(a, 2, { type: 'ALLIANCE_INVITE', empireId: wa.playerId, targetId: wb.playerId });
    const history = b.next('CHAT_HISTORY');
    await act(b, 3, { type: 'ALLIANCE_ACCEPT', empireId: wb.playerId, allianceId: 1 });
    const h = await history;
    expect(h.channel).toBe('alliance:1');
    expect(h.messages.map((m) => m.text)).toEqual(['Willkommen']);
    const error = c.next('ERROR');
    c.send({ type: 'CHAT_SEND', channel: 'alliance:1', text: 'Darf ich?' });
    expect((await error).code).toBe('NOT_IN_CHANNEL');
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

  it('Wiederverbinden mit Sitzung übernimmt das Imperium und meldet die alte Verbindung ab', async () => {
    await start();
    const a = await connect();
    const w = await a.join('Alpha');
    const closed = new Promise<number>((resolve) => a.socket.once('close', (code) => resolve(code)));

    const again = await connect();
    const ok = await again.resume(a.session!);
    expect(ok).toMatchObject({ username: 'Alpha', session: a.session, empireId: w.playerId, empireName: 'Alpha' });
    const w2 = await again.joinOnly('', 'terran');
    expect(w2.playerId).toBe(w.playerId);
    expect(w2.view.self.name).toBe('Alpha');
    expect(await closed).toBe(CLOSE_CODE_REPLACED);
  });

  it('Imperien ohne Konto (Altbestand) verbinden weiter mit Token', async () => {
    await start();
    const legacy = room.join('Altreich', 'nyxari');
    if (!legacy.ok) throw new Error('join');
    const c = await connect();
    const w = await c.joinOnly('egal', 'terran', legacy.token);
    expect(w).toMatchObject({ playerId: legacy.empireId, token: legacy.token, username: null });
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

    err = c.next('ERROR');
    c.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'A', race: 'terran' });
    expect((await err).code).toBe('ACCOUNT_REQUIRED');

    err = c.next('ERROR');
    c.send({ type: 'AUTH', protocol: PROTOCOL_VERSION + 1, mode: 'register', username: 'Alpha', password: PASSWORD });
    expect((await err).code).toBe('PROTOCOL_MISMATCH');

    await c.join('A');
    err = c.next('ERROR');
    c.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'A', race: 'terran' });
    expect((await err).code).toBe('ALREADY_JOINED');
    err = c.next('ERROR');
    c.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'login', username: 'A__', password: PASSWORD });
    expect((await err).code).toBe('ALREADY_AUTHENTICATED');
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
    await b.auth('Beta');
    const err = b.next('ERROR');
    b.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'Beta', race: 'terran' });
    expect((await err).code).toBe('TOO_MANY_EMPIRES');
    const c = await connect();
    await c.resume(a.session!);
    expect((await c.joinOnly('', 'terran')).playerId).toBe(w.playerId);
  });

  it('begrenzt fehlgeschlagene Anmeldungen und neue Konten pro IP', async () => {
    await start(60_000, { loginAttemptsPerIpPerHour: 2, accountsPerIpPerHour: 1 });
    const a = await connect();
    await a.auth('Alpha');
    const b = await connect();
    for (let i = 0; i < 2; i++) {
      const err = b.next('ERROR');
      b.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'login', username: 'Alpha', password: 'falsch1234' });
      expect((await err).code).toBe('BAD_CREDENTIALS');
    }
    let err = b.next('ERROR');
    b.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'login', username: 'Alpha', password: PASSWORD });
    expect((await err).code).toBe('AUTH_RATE_LIMITED');
    err = b.next('ERROR');
    b.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'register', username: 'Beta', password: PASSWORD });
    expect((await err).code).toBe('AUTH_RATE_LIMITED');
  });

  it('trennt Verbindungen, die nicht rechtzeitig beitreten', async () => {
    await start(60_000, { joinTimeoutMs: 50 });
    const idle = await connect();
    const joined = await connect();
    const authenticated = await connect();
    await joined.join('Alpha');
    // Angemeldete Verbindungen dürfen sich mit dem Beitritt Zeit lassen (Imperium gründen)
    await authenticated.auth('Beta');
    expect(await idle.closed()).toBe(CLOSE_CODE_POLICY);
    await new Promise((r) => setTimeout(r, 100));
    expect(joined.closeCode).toBeNull();
    expect(authenticated.closeCode).toBeNull();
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

  describe('Statusabfrage /health', () => {
    function get(port: number, path: string, method = 'GET'): Promise<{ status: number; headers: Record<string, unknown>; body: string }> {
      return new Promise((resolve, reject) => {
        request({ host: '127.0.0.1', port, path, method }, (res) => {
          let body = '';
          res.setEncoding('utf8');
          res.on('data', (chunk: string) => (body += chunk));
          res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }));
        })
          .on('error', reject)
          .end();
      });
    }

    it('meldet Version, Tick, Spieler, Speichern und Sicherung – ohne Namen', async () => {
      let t = 1_000_000;
      const s = await start(10_000, {}, {
        now: () => t,
        version: '0.29.0',
        healthDetails: () => ({ lastSave: { at: 5, ms: 4.2, bytes: 1234 }, lastBackup: { at: 6, ok: true, name: 'set', error: null } }),
      });
      const c = await connect();
      await c.join('Statusreich');
      t += 4_000;
      const res = await get(s.port, '/health?x=1');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/json; charset=utf-8');
      expect(res.headers['cache-control']).toBe('no-store');
      expect(JSON.parse(res.body)).toEqual({
        status: 'ok',
        version: '0.29.0',
        protocol: PROTOCOL_VERSION,
        tick: 0,
        tickSeconds: 10,
        lastTickSecondsAgo: 4,
        players: 1,
        connections: 1,
        uptimeSeconds: 4,
        lastSave: { at: 5, ms: 4.2, bytes: 1234 },
        lastBackup: { at: 6, ok: true, name: 'set', error: null },
      });
      expect(res.body).not.toContain('Statusreich');
      // HEAD: nur Kopfzeilen; andere Methoden und Pfade wie bisher
      const head = await get(s.port, '/health', 'HEAD');
      expect(head.status).toBe(200);
      expect(head.body).toBe('');
      expect((await get(s.port, '/health', 'POST')).status).toBe(426);
      expect((await get(s.port, '/healthz')).status).toBe(426);
    });

    it('POST /test/tick löst nur mit TEST_TICK_ENDPOINT sofort einen Tick aus (Browser-Tests)', async () => {
      const off = await start(60_000);
      expect((await get(off.port, '/test/tick', 'POST')).status).toBe(426);
      await off.close();
      const s = await start(60_000, {}, { testTickEndpoint: true });
      const before = room.state.tick;
      const res = await get(s.port, '/test/tick', 'POST');
      expect(res.status).toBe(200);
      expect(JSON.parse(res.body)).toEqual({ tick: before + 1 });
      expect(room.state.tick).toBe(before + 1);
      // nur POST, nur dieser Pfad
      expect((await get(s.port, '/test/tick')).status).toBe(426);
      expect((await get(s.port, '/test/ticks', 'POST')).status).toBe(426);
    });

    it('hängt der Tick, antwortet sie mit 503; ein Tick, der nur Fehler wirft, zählt nicht', async () => {
      let t = 1_000_000;
      const s = await start(10_000, {}, { now: () => t, healthStallTicks: 3 });
      t += 30_000;
      expect((await get(s.port, '/health')).status).toBe(200);
      t += 1;
      const stalled = await get(s.port, '/health');
      expect(stalled.status).toBe(503);
      expect(JSON.parse(stalled.body)).toMatchObject({ status: 'stalled', version: 'unknown', lastTickSecondsAgo: 30, lastSave: null, lastBackup: null });
      // erfolgreicher Tick: wieder in Ordnung
      s.tickNow();
      expect(JSON.parse((await get(s.port, '/health')).body)).toMatchObject({ status: 'ok', tick: 1, lastTickSecondsAgo: 0 });
      // kaputter Tick: der Server läuft weiter, die Statusabfrage merkt es
      room!.tick = () => {
        throw new Error('kaputt');
      };
      t += 31_000;
      s.tickNow();
      expect(JSON.parse((await get(s.port, '/health')).body)).toMatchObject({ status: 'stalled', tick: 1 });
    });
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
    alpha.send({ type: 'CHAT_SEND', channel: 'general', text: '  Hallo\nGalaxis  ', empireId: 'empire-99', name: 'Fake' });
    const { message } = await toBeta;
    expect(message).toMatchObject({ id: 1, channel: 'general', empireId: playerId, name: 'Alpha', text: 'Hallo Galaxis' });
    expect((await toAlpha).message).toEqual(message);
    // Der Chat liegt in der eigenen Datenbank; der Spielstand wird dafür nicht gespeichert
    expect(saves).toBe(0);

    // Wer später kommt oder neu verbindet, bekommt den Verlauf
    const gamma = await connect();
    const history = gamma.next('CHAT_HISTORY');
    await gamma.join('Gamma');
    expect((await history).messages).toEqual([message]);
  });

  it('lehnt leere und zu lange Nachrichten und Chat vor dem Beitritt ab', async () => {
    await start();
    const c = await connect();
    c.send({ type: 'CHAT_SEND', channel: 'general', text: 'Hi' });
    expect((await c.next('ERROR')).code).toBe('NOT_JOINED');
    await c.join('Alpha');
    c.send({ type: 'CHAT_SEND', channel: 'general', text: '   ' });
    expect((await c.next('ERROR')).code).toBe('INVALID_CHAT');
    c.send({ type: 'CHAT_SEND', channel: 'general', text: 'x'.repeat(301) });
    expect((await c.next('ERROR')).code).toBe('INVALID_CHAT');
    expect(c.messages.some((m) => m.type === 'CHAT_MESSAGE')).toBe(false);
  });

  it('begrenzt Chatnachrichten je Verbindung, ohne zu trennen', async () => {
    await start(60_000, { chatBurst: 2, chatMessagesPerMinute: 1 });
    const c = await connect();
    await c.join('Alpha');
    for (const text of ['eins', 'zwei', 'drei']) c.send({ type: 'CHAT_SEND', channel: 'general', text });
    expect((await c.next('ERROR')).code).toBe('CHAT_RATE_LIMITED');
    // Aktionen laufen weiter
    c.send({ type: 'ACTION', requestId: 1, action: { type: 'ANNEX_QUADRANTS', empireId: 'x', count: 1 } });
    expect((await c.next('ACTION_RESULT')).result.ok).toBe(true);
    expect(c.messages.filter((m) => m.type === 'CHAT_MESSAGE')).toHaveLength(2);
    expect(c.closeCode).toBeNull();
  });

  it('beim Beitritt eigene Räume und Blockierliste', async () => {
    await start();
    const c = await connect();
    const state = c.next('CHAT_STATE');
    await c.join('Alpha');
    expect(await state).toEqual({ type: 'CHAT_STATE', rooms: [], blocked: [] });
  });

  it('Räume: anlegen, beitreten, Nachrichten nur an Mitglieder, verlassen', async () => {
    await start();
    const a = await connect();
    await a.join('Alpha');
    const b = await connect();
    await b.join('Beta');
    const c = await connect();
    await c.join('Gamma');

    const created = a.next('CHAT_RESULT');
    const aState = a.next('CHAT_STATE');
    a.send({ type: 'CHAT_ROOM', requestId: 1, op: 'create', room: '#Bund' });
    expect(await created).toEqual({ type: 'CHAT_RESULT', requestId: 1, result: { ok: true, channel: 'room:bund' } });
    expect((await aState).rooms).toEqual([{ key: 'bund', name: 'Bund', members: 1 }]);

    const toA = a.next('CHAT_MESSAGE');
    a.send({ type: 'CHAT_SEND', channel: 'room:bund', text: 'nur für uns' });
    expect((await toA).message.text).toBe('nur für uns');

    // Beitritt: Verlauf des Raums für den Neuen, neue Mitgliederzahl für die anderen
    const joined = b.next('CHAT_RESULT');
    const roomHistory = b.next('CHAT_HISTORY');
    const aUpdate = a.next('CHAT_STATE');
    b.send({ type: 'CHAT_ROOM', requestId: 2, op: 'join', room: 'bund' });
    expect((await joined).result).toEqual({ ok: true, channel: 'room:bund' });
    const history = await roomHistory;
    expect(history.channel).toBe('room:bund');
    expect(history.messages.map((m) => m.text)).toEqual(['nur für uns']);
    expect((await aUpdate).rooms).toEqual([{ key: 'bund', name: 'Bund', members: 2 }]);

    const toB = b.next('CHAT_MESSAGE');
    const general = c.next('CHAT_MESSAGE');
    a.send({ type: 'CHAT_SEND', channel: 'room:bund', text: 'zweite' });
    expect((await toB).message.text).toBe('zweite');
    c.send({ type: 'CHAT_SEND', channel: 'general', text: 'öffentlich' });
    expect((await general).message.text).toBe('öffentlich');
    expect(c.messages.some((m) => m.type === 'CHAT_MESSAGE' && m.message.channel === 'room:bund')).toBe(false);

    // Wer nicht Mitglied ist, schreibt nicht hinein; unbekannte Räume gibt es nicht
    c.send({ type: 'CHAT_SEND', channel: 'room:bund', text: 'rein?' });
    expect((await c.next('ERROR')).code).toBe('NOT_IN_CHANNEL');
    const missing = c.next('CHAT_RESULT');
    c.send({ type: 'CHAT_ROOM', requestId: 3, op: 'join', room: 'gibtsnicht' });
    expect((await missing).result).toEqual({ ok: false, code: 'ROOM_NOT_FOUND' });

    const left = b.next('CHAT_RESULT');
    const bState = b.next('CHAT_STATE');
    b.send({ type: 'CHAT_ROOM', requestId: 4, op: 'leave', room: 'bund' });
    expect((await left).result).toEqual({ ok: true, channel: 'room:bund' });
    expect((await bState).rooms).toEqual([]);
  });

  it('Direktnachrichten nur an die beiden; Blockieren und neutrale Ablehnung', async () => {
    await start();
    const a = await connect();
    const wa = await a.join('Alpha');
    const b = await connect();
    const wb = await b.join('Beta');
    const c = await connect();
    await c.join('Gamma');
    const dm = wa.playerId < wb.playerId ? `dm:${wa.playerId}:${wb.playerId}` : `dm:${wb.playerId}:${wa.playerId}`;

    const toB = b.next('CHAT_MESSAGE');
    const toA = a.next('CHAT_MESSAGE');
    a.send({ type: 'CHAT_SEND', channel: dm, text: 'psst' });
    expect((await toB).message).toMatchObject({ channel: dm, text: 'psst' });
    await toA;
    expect(c.messages.some((m) => m.type === 'CHAT_MESSAGE')).toBe(false);

    // B blockiert A: neuer Verlauf ohne A, A bekommt nur eine neutrale Ablehnung
    const blocked = b.next('CHAT_RESULT');
    const bState = b.next('CHAT_STATE');
    const bHistory = b.next('CHAT_HISTORY');
    b.send({ type: 'CHAT_BLOCK', requestId: 1, empireId: wa.playerId, block: true });
    expect((await blocked).result).toEqual({ ok: true });
    expect((await bState).blocked).toEqual([{ empireId: wa.playerId, name: 'Alpha' }]);
    const history = await bHistory;
    expect(history.channel).toBeUndefined();
    expect(history.messages).toEqual([]);

    a.send({ type: 'CHAT_SEND', channel: dm, text: 'hallo?' });
    expect((await a.next('ERROR')).code).toBe('DM_REFUSED');
    const toC = c.next('CHAT_MESSAGE');
    a.send({ type: 'CHAT_SEND', channel: 'general', text: 'an alle' });
    expect((await toC).message.text).toBe('an alle');
    expect(b.messages.some((m) => m.type === 'CHAT_MESSAGE' && m.message.text === 'an alle')).toBe(false);

    // Freigeben bringt den Verlauf zurück
    const unblocked = b.next('CHAT_HISTORY');
    b.send({ type: 'CHAT_BLOCK', requestId: 2, empireId: wa.playerId, block: false });
    expect((await unblocked).messages.map((m) => m.text)).toEqual(['psst', 'an alle']);
  });

  it('Melden: Admins bekommen die Meldung mit Kontext und markieren sie als erledigt', async () => {
    await start(60_000, {}, { adminAccounts: ['Chefin'] });
    const admin = await connect();
    const adminReports = admin.next('ADMIN_CHAT_REPORTS');
    await admin.join('Chefin');
    expect(await adminReports).toEqual({ type: 'ADMIN_CHAT_REPORTS', reports: [], open: 0 });
    const a = await connect();
    await a.join('Alpha');
    const b = await connect();
    const wb = await b.join('Beta');
    const seen = a.next('CHAT_MESSAGE');
    b.send({ type: 'CHAT_SEND', channel: 'general', text: 'böse Worte' });
    await seen;

    const reported = a.next('CHAT_RESULT');
    const update = admin.next('ADMIN_CHAT_REPORTS');
    a.send({ type: 'CHAT_REPORT', requestId: 5, empireId: wb.playerId, reason: 'Beleidigung' });
    expect((await reported).result).toEqual({ ok: true });
    const { reports, open } = await update;
    expect(open).toBe(1);
    expect(reports[0]).toMatchObject({ reporterName: 'Alpha', reportedName: 'Beta', reason: 'Beleidigung', handledAt: null });
    expect(reports[0]!.context.map((m) => m.text)).toEqual(['böse Worte']);
    expect(a.messages.some((m) => m.type === 'ADMIN_CHAT_REPORTS')).toBe(false);

    // Nur Admins dürfen erledigen
    a.send({ type: 'ADMIN_CHAT_REPORT_DONE', id: reports[0]!.id });
    expect((await a.next('ERROR')).code).toBe('NOT_ADMIN');
    const done = admin.next('ADMIN_CHAT_REPORTS');
    admin.send({ type: 'ADMIN_CHAT_REPORT_DONE', id: reports[0]!.id });
    expect((await done).open).toBe(0);

    const invalid = a.next('CHAT_RESULT');
    a.send({ type: 'CHAT_REPORT', requestId: 6, empireId: wb.playerId, reason: '   ' });
    expect((await invalid).result).toEqual({ ok: false, code: 'INVALID_REPORT' });
  });
});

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

describe('Konten', () => {
  it('Registrieren, Imperium gründen, auf zweitem Gerät anmelden', async () => {
    await start();
    const a = await connect();
    expect(await a.auth('Cap')).toEqual({ type: 'AUTH_OK', username: 'Cap', session: 'session-1', empireId: null, empireName: null });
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
    expect(room.snapshot().players.find((p) => p.empireId === legacy.empireId)).toEqual({ tokenHash: null, empireId: legacy.empireId, accountId: 1 });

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
    expect(data.format).toBe(4);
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


describe('Feedback', () => {
  const context = { version: '0.28.0', mode: 'single', language: 'de', tick: 7, race: 'terran', view: 'market', screen: 'wide' } as const;
  const feedbackMsg = (requestId: number, text: string, kind = 'idea') => ({ type: 'FEEDBACK', requestId, kind, text, context });

  it('Einzelspiel: ohne Anmeldung, gespeichert ohne Konto; der Admin sieht es und markiert es als gelesen', async () => {
    const store = FeedbackStore.open(':memory:');
    const logs: string[] = [];
    await start(60_000, {}, { feedback: store, adminAccounts: ['Cap'], log: (m) => logs.push(m) });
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

describe('Season-Ende (Phase 90)', () => {
  it('Admin kündigt das Ende an; zum Termin ruht die Welt, die Season ist archiviert und Aktionen werden abgelehnt', async () => {
    const store = SeasonStore.open(':memory:');
    const tmp = mkdtempSync(join(tmpdir(), 'qr-season-end-'));
    const rawDir = join(tmp, 'seasons');
    await start(60_000, {}, { adminAccounts: ['Cap'], seasons: { store, rawDir, sampleEvery: 100 } });
    const admin = await connect();
    const adminWelcome = await admin.join('Cap', 'collective');
    expect(adminWelcome.season).toEqual({ endsAt: null, endedAt: null });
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
    expect((await update).season).toEqual({ endsAt: far, endedAt: null });
    const guest = await connect();
    const info = guest.next('SEASONS_INFO');
    guest.send({ type: 'SEASONS_INFO_QUERY', requestId: 9 });
    expect((await info).current).toMatchObject({ plannedEndAt: far, endedAt: null });

    // aufheben
    update = player.next('SEASON_UPDATE');
    admin.send({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 5, endsAt: null });
    expect((await update).season).toEqual({ endsAt: null, endedAt: null });

    // kurz vor dem Ende: der Zeitgeber beendet die Season ohne weiteren Tick
    const soon = Date.now() + 150;
    update = player.next('SEASON_UPDATE');
    admin.send({ type: 'ADMIN_SEASON_SCHEDULE', requestId: 6, endsAt: soon });
    expect((await update).season.endedAt).toBeNull();
    const ended = await player.next('SEASON_UPDATE');
    expect(ended.season.endsAt).toBe(soon);
    expect(ended.season.endedAt).toBeGreaterThanOrEqual(soon);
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
    expect(room.season).toEqual({ endsAt: preset, endedAt: null });
    await server!.close();
    server = null;
    await start(60_000, {}, { seasonEndAt: Date.now() - 1000 });
    expect(room.season).toEqual({ endsAt: null, endedAt: null });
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
});
