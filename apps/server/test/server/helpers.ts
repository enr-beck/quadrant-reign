// Gemeinsame Helfer der Spielserver-Tests unter test/server/ (früher oben in server.test.ts)
import { WebSocket, type ClientOptions } from 'ws';
import { PROTOCOL_VERSION, type ServerMessage } from '@quadrant-reign/game-core';
import { AccountStore, AuthService } from '../../src/accounts';
import { GameRoom } from '../../src/room';
import type { SecurityOptions } from '../../src/security';
import { startGameServer, type GameServer, type GameServerOptions } from '../../src/server';

/** Testclient: sammelt Nachrichten und wartet gezielt auf bestimmte Typen. */
export class Client {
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

export const PASSWORD = 'passwort123';

/** Benutzername aus einem Imperiumsnamen (nur erlaubte Zeichen, mindestens drei). */
export const usernameFor = (name: string) => name.replace(/[^\p{L}\p{N}_-]/gu, '_').padEnd(3, '_');

/** Versucht zu verbinden und liefert den HTTP-Status, mit dem der Server ablehnt (oder 101 bei Erfolg). */
export function upgradeStatus(port: number, options: ClientOptions = {}): Promise<number> {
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

export let server: GameServer | null = null;
export let room: GameRoom;
export const clients: Client[] = [];
export let saves = 0;

/** Großzügige Limits, damit die Funktionstests nicht an Schutzmaßnahmen scheitern. */
export const RELAXED: Partial<SecurityOptions> = { newEmpiresPerIpPerHour: 100, accountsPerIpPerHour: 100, stateBroadcastMs: 20 };
/** schnelle scrypt-Parameter nur für Tests */
export const FAST = { N: 1024, r: 8, p: 1 };

export async function start(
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

export async function connect(options: ClientOptions = {}): Promise<Client> {
  const c = await Client.connect(server!.port, options);
  clients.push(c);
  return c;
}

/** Schließt alle Testclients und den Server; jede Testdatei ruft das in `afterEach` auf. */
export async function closeAll() {
  for (const c of clients.splice(0)) c.close();
  await server?.close();
  server = null;
}

/** Setzt den Zähler der Speicheraufrufe zurück (Importe sind von außen nicht zuweisbar). */
export function resetSaves() {
  saves = 0;
}

/** Beendet den laufenden Server vorzeitig (z. B. für einen Neustart im selben Test). */
export async function stopServer() {
  await server!.close();
  server = null;
}
