/**
 * WebSocket-Transport: verbindet Clients mit dem GameRoom, taktet die Ticks und verteilt Sichten.
 * Schutzmaßnahmen (Origin, Verbindungs- und Nachrichtenlimits, Beitrittslimit, Heartbeat) greifen hier;
 * die Bausteine dafür liegen in security.ts.
 */
import { createServer as createHttpServer, type IncomingMessage, type Server as HttpServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  CLOSE_CODE_REPLACED,
  parseClientMessage,
  PROTOCOL_VERSION,
  type ClientMessage,
  type EmpireId,
  type ProtocolErrorCode,
  type ServerMessage,
} from '@quadrant-reign/game-core';
import type { GameRoom } from './room';
import {
  clientIp,
  ConnectionCounter,
  DEFAULT_SECURITY,
  HOUR_MS,
  isOriginAllowed,
  SlidingWindowLimiter,
  TokenBucket,
  type SecurityOptions,
} from './security';

/** Größte erlaubte Nachricht eines Clients (Aktionen sind klein) */
export const MAX_MESSAGE_BYTES = 16 * 1024;

/** WebSocket-Close-Code „Policy Violation“: Flut von Nachrichten, kein Beitritt, keine Antwort auf Ping */
export const CLOSE_CODE_POLICY = 1008;

export interface TlsCredentials {
  cert: string | Buffer;
  key: string | Buffer;
}

export interface GameServerOptions {
  /** 0 = freien Port wählen */
  port: number;
  /** Adresse zum Binden; ohne Angabe alle */
  host?: string;
  /** Mit Zertifikat läuft der Server als wss:// */
  tls?: TlsCredentials;
  tickIntervalMs: number;
  room: GameRoom;
  security?: Partial<SecurityOptions>;
  /** Imperien mit Admin-Rechten; ohne Angabe keine */
  adminEmpires?: Iterable<EmpireId>;
  /** Wird nach jeder Änderung am Spielstand aufgerufen (Speichern) */
  onChange?: (room: GameRoom) => void;
  now?: () => number;
  log?: (message: string) => void;
}

export interface GameServer {
  port: number;
  /** Nächster geplanter Tick (ms seit Epoche) */
  nextTickAt: () => number;
  /** Führt sofort einen Tick aus und plant den nächsten neu (für Tests) */
  tickNow: () => void;
  close: () => Promise<void>;
}

/** Zustand einer Verbindung. */
interface Connection {
  /** null = noch nicht beigetreten */
  empireId: EmpireId | null;
  ip: string;
  bucket: TokenBucket;
  /** eigene, strengere Grenze für Chatnachrichten */
  chatBucket: TokenBucket;
  /** verworfene Nachrichten in Folge */
  dropped: number;
  /** hat seit dem letzten Ping geantwortet */
  alive: boolean;
  joinTimer: ReturnType<typeof setTimeout> | null;
}

/** Lehnt ein Upgrade mit einer schlichten HTTP-Antwort ab. */
function rejectUpgrade(socket: Duplex, status: number, text: string): void {
  socket.end(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  socket.destroy();
}

export function startGameServer(options: GameServerOptions): Promise<GameServer> {
  const { room, tickIntervalMs } = options;
  const security: SecurityOptions = { ...DEFAULT_SECURITY, ...options.security };
  const now = options.now ?? Date.now;
  const log = options.log ?? (() => {});
  const onChange = options.onChange ?? (() => {});
  const adminEmpires = new Set(options.adminEmpires ?? []);
  const isAdmin = (empireId: EmpireId | null): empireId is EmpireId => empireId !== null && adminEmpires.has(empireId);

  const clients = new Map<WebSocket, Connection>();
  const connections = new ConnectionCounter();
  const newEmpires = new SlidingWindowLimiter(security.newEmpiresPerIpPerHour, HOUR_MS);
  let nextTickAt = now() + tickIntervalMs;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const httpServer: HttpServer = options.tls
    ? createHttpsServer({ cert: options.tls.cert, key: options.tls.key })
    : createHttpServer();
  // Nur WebSocket; normale HTTP-Anfragen bekommen keine Inhalte.
  httpServer.on('request', (_req, res) => {
    res.writeHead(426, { 'Content-Type': 'text/plain', Upgrade: 'websocket' });
    res.end('WebSocket only\n');
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });

  httpServer.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    const ip = clientIp(request, security.trustProxy);
    const origin = request.headers.origin;
    if (!isOriginAllowed(origin, security.allowedOrigins)) {
      log(`Abgelehnt (Origin ${origin ?? '-'}): ${ip}`);
      return rejectUpgrade(socket, 403, 'Forbidden');
    }
    if (connections.total >= security.maxConnections) return rejectUpgrade(socket, 503, 'Service Unavailable');
    if (connections.count(ip) >= security.maxConnectionsPerIp) {
      log(`Abgelehnt (zu viele Verbindungen): ${ip}`);
      return rejectUpgrade(socket, 429, 'Too Many Requests');
    }
    // ws ruft den Callback nur bei erfolgreichem Handshake auf (synchron); erst dann wird gezählt.
    wss.handleUpgrade(request, socket, head, (ws) => onConnection(ws, ip));
  });

  function send(socket: WebSocket, message: ServerMessage): void {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  }

  function sendError(socket: WebSocket, code: ProtocolErrorCode): void {
    send(socket, { type: 'ERROR', code });
  }

  /** Schickt jedem beigetretenen Client seine eigene Sicht. */
  function broadcast(make: (empireId: EmpireId) => ServerMessage, except?: WebSocket): void {
    for (const [socket, conn] of clients) {
      if (conn.empireId !== null && socket !== except) send(socket, make(conn.empireId));
    }
  }

  /** Schickt allen verbundenen Admins die aktuelle Übersicht. */
  function broadcastAdmin(): void {
    if (adminEmpires.size === 0) return;
    let admin: ReturnType<GameRoom['adminView']> | null = null;
    let log: ReturnType<GameRoom['adminLog']> | null = null;
    for (const [socket, conn] of clients) {
      if (!isAdmin(conn.empireId)) continue;
      admin ??= room.adminView();
      log ??= room.adminLog();
      send(socket, { type: 'ADMIN_STATE', admin, log });
    }
  }

  function runTick(): void {
    try {
      room.tick();
      onChange(room);
    } catch (error) {
      log(`Fehler im Tick: ${String(error)}`);
    }
    nextTickAt = now() + tickIntervalMs;
    broadcast((id) => ({ type: 'TICK_UPDATE', view: room.view(id), msUntilNextTick: tickIntervalMs }));
    broadcastAdmin();
  }

  function schedule(): void {
    if (timer) clearTimeout(timer);
    timer = setTimeout(
      () => {
        runTick();
        schedule();
      },
      Math.max(0, nextTickAt - now()),
    );
  }

  function handleJoin(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'JOIN' }>): void {
    if (conn.empireId !== null) return sendError(socket, 'ALREADY_JOINED');
    if (msg.protocol !== PROTOCOL_VERSION) return sendError(socket, 'PROTOCOL_MISMATCH');
    // Neue Imperien sind pro Adresse begrenzt; Wiederverbinden mit Token nicht.
    if (msg.token === undefined && !newEmpires.allows(conn.ip, now())) {
      log(`Beitritt abgelehnt (zu viele neue Imperien): ${conn.ip}`);
      return sendError(socket, 'TOO_MANY_EMPIRES');
    }
    const result = room.join(msg.name, msg.race, msg.token);
    if (!result.ok) return sendError(socket, result.code);
    if (!result.rejoined) newEmpires.record(conn.ip, now());

    // Dieselbe Person an anderer Stelle (z. B. zweiter Tab) wird abgemeldet.
    for (const [other, otherConn] of clients) {
      if (other !== socket && otherConn.empireId === result.empireId) {
        otherConn.empireId = null;
        other.close(CLOSE_CODE_REPLACED, 'replaced');
      }
    }
    conn.empireId = result.empireId;
    if (conn.joinTimer) clearTimeout(conn.joinTimer);
    conn.joinTimer = null;
    send(socket, {
      type: 'WELCOME',
      playerId: result.empireId,
      token: result.token,
      view: room.view(result.empireId),
      tickIntervalMs,
      msUntilNextTick: Math.max(0, nextTickAt - now()),
      admin: isAdmin(result.empireId),
    });
    send(socket, { type: 'CHAT_HISTORY', messages: room.chatHistory() });
    if (isAdmin(result.empireId)) send(socket, { type: 'ADMIN_STATE', admin: room.adminView(), log: room.adminLog() });
    if (!result.rejoined) {
      log(`Beitritt: ${result.empireId}`);
      onChange(room);
      // Das neue Imperium erscheint bei allen anderen in der Galaxie.
      broadcast((id) => ({ type: 'STATE_UPDATE', view: room.view(id) }), socket);
      broadcastAdmin();
    }
  }

  function handleAction(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'ACTION' }>): void {
    const empireId = conn.empireId;
    if (empireId === null) return sendError(socket, 'NOT_JOINED');
    let result;
    try {
      result = room.act(empireId, msg.action);
    } catch (error) {
      log(`Fehler bei Aktion ${msg.action.type}: ${String(error)}`);
      result = { ok: false as const, reason: 'UNKNOWN_ACTION' };
    }
    send(socket, { type: 'ACTION_RESULT', requestId: msg.requestId, result });
    if (result.ok) {
      onChange(room);
      broadcast((id) => ({ type: 'STATE_UPDATE', view: room.view(id) }));
      broadcastAdmin();
    }
  }

  function handleAdmin(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'ADMIN_ACTION' }>): void {
    const empireId = conn.empireId;
    if (empireId === null) return sendError(socket, 'NOT_JOINED');
    if (!isAdmin(empireId)) {
      log(`Admin-Aktion abgelehnt (kein Admin): ${empireId} (${conn.ip})`);
      return sendError(socket, 'NOT_ADMIN');
    }
    let result;
    try {
      result = room.adminAct(empireId, msg.action, now());
    } catch (error) {
      log(`Fehler bei Admin-Aktion ${msg.action.type}: ${String(error)}`);
      result = { ok: false as const, reason: 'UNKNOWN_ACTION' };
    }
    send(socket, { type: 'ADMIN_RESULT', requestId: msg.requestId, result: result.ok ? { ok: true } : result });
    if (result.ok) {
      const fields = result.entry.fields.map((f) => `${'id' in f ? `${f.field}:${f.id}` : f.field} ${f.before} → ${f.after}`);
      log(`Admin ${empireId} ändert ${msg.action.targetId} (#${result.entry.id}): ${fields.join(', ') || 'keine Änderung'}`);
      onChange(room);
      broadcast((id) => ({ type: 'STATE_UPDATE', view: room.view(id) }));
      broadcastAdmin();
    }
  }

  function handleChat(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'CHAT_SEND' }>): void {
    const empireId = conn.empireId;
    if (empireId === null) return sendError(socket, 'NOT_JOINED');
    if (!conn.chatBucket.take(now())) return sendError(socket, 'CHAT_RATE_LIMITED');
    const result = room.chat(empireId, msg.text, now());
    if (!result.ok) return sendError(socket, result.code);
    onChange(room);
    broadcast(() => ({ type: 'CHAT_MESSAGE', message: result.message }));
  }

  function onConnection(socket: WebSocket, ip: string): void {
    const conn: Connection = {
      empireId: null,
      ip,
      bucket: new TokenBucket(security.messagesPerSecond, security.messageBurst, now()),
      chatBucket: new TokenBucket(security.chatMessagesPerMinute / 60, security.chatBurst, now()),
      dropped: 0,
      alive: true,
      joinTimer: null,
    };
    clients.set(socket, conn);
    connections.add(ip);
    conn.joinTimer = setTimeout(() => {
      if (conn.empireId === null) socket.close(CLOSE_CODE_POLICY, 'join timeout');
    }, security.joinTimeoutMs);

    socket.on('pong', () => {
      conn.alive = true;
    });
    socket.on('message', (data, isBinary) => {
      if (!conn.bucket.take(now())) {
        conn.dropped++;
        // Wer trotz Hinweis weiter flutet, wird getrennt.
        if (conn.dropped > security.messageBurst) {
          log(`Getrennt (Nachrichtenflut): ${ip}`);
          socket.close(CLOSE_CODE_POLICY, 'rate limit');
        } else if (conn.dropped === 1) {
          sendError(socket, 'RATE_LIMITED');
        }
        return;
      }
      conn.dropped = 0;
      if (isBinary) return sendError(socket, 'INVALID_MESSAGE');
      let parsed: unknown;
      try {
        parsed = JSON.parse(data.toString());
      } catch {
        return sendError(socket, 'INVALID_MESSAGE');
      }
      const msg = parseClientMessage(parsed);
      if (!msg) return sendError(socket, 'INVALID_MESSAGE');
      if (msg.type === 'JOIN') handleJoin(socket, conn, msg);
      else if (msg.type === 'CHAT_SEND') handleChat(socket, conn, msg);
      else if (msg.type === 'ADMIN_ACTION') handleAdmin(socket, conn, msg);
      else handleAction(socket, conn, msg);
    });
    socket.on('close', () => {
      if (conn.joinTimer) clearTimeout(conn.joinTimer);
      if (clients.delete(socket)) connections.remove(ip);
    });
    socket.on('error', (error) => log(`Socket-Fehler: ${String(error)}`));
  }

  /** Wer auf den letzten Ping nicht geantwortet hat, ist weg. */
  function checkHeartbeat(): void {
    for (const [socket, conn] of clients) {
      if (!conn.alive) {
        socket.terminate();
        continue;
      }
      conn.alive = false;
      socket.ping();
    }
  }

  return new Promise((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(options.port, options.host, () => {
      httpServer.off('error', reject);
      httpServer.on('error', (error) => log(`Serverfehler: ${String(error)}`));
      const address = httpServer.address();
      const port = typeof address === 'object' && address ? address.port : options.port;
      nextTickAt = now() + tickIntervalMs;
      schedule();
      heartbeat = setInterval(checkHeartbeat, security.heartbeatMs);
      resolve({
        port,
        nextTickAt: () => nextTickAt,
        tickNow: () => {
          runTick();
          schedule();
        },
        close: () =>
          new Promise<void>((done) => {
            if (timer) clearTimeout(timer);
            timer = null;
            if (heartbeat) clearInterval(heartbeat);
            heartbeat = null;
            for (const [socket, conn] of clients) {
              if (conn.joinTimer) clearTimeout(conn.joinTimer);
              socket.terminate();
            }
            wss.close();
            httpServer.closeAllConnections();
            httpServer.close(() => done());
          }),
      });
    });
  });
}
