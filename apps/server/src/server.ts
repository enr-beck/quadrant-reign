/**
 * WebSocket-Transport: verbindet Clients mit dem GameRoom, taktet die Ticks und verteilt Sichten.
 * Anmeldung mit Konto (AUTH) vor dem Beitritt; Konten und Sitzungen verwaltet accounts.ts.
 * Schutzmaßnahmen (Origin, Verbindungs- und Nachrichtenlimits, Beitritts- und Anmeldelimits, Heartbeat) greifen hier;
 * die Bausteine dafür liegen in security.ts.
 */
import { createServer as createHttpServer, type IncomingMessage, type Server as HttpServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  CLOSE_CODE_ACCOUNT_DELETED,
  CLOSE_CODE_REPLACED,
  normalizeFeedbackText,
  parseChannel,
  parseClientMessage,
  PROTOCOL_VERSION,
  usernameKey,
  type AccountRequestKind,
  type ChatMessage,
  type ClientMessage,
  type EmpireId,
  type GameEvent,
  type HostileLogEntry,
  type ProtocolErrorCode,
  type ServerMessage,
} from '@quadrant-reign/game-core';
import type { Account, AccountChangeResult, AuthResult, AuthService } from './accounts';
import type { BackupStatus } from './backup';
import type { FeedbackStore } from './feedback';
import type { HostilityStore } from './hostility';
import type { GameRoom } from './room';
import { archiveCurrent, currentSeason, seasonDetail, toSeasonSummary, type SeasonAdminOptions } from './seasonAdmin';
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

/** So viele neueste Feedback-Einträge bekommt die Admin-Ansicht */
export const ADMIN_FEEDBACK_LIMIT = 100;

/** Letzte Speicherung des Spielstands (für /health) */
export interface SaveStats {
  at: number;
  ms: number;
  bytes: number;
}

/** Was main.ts zu /health beiträgt */
export interface HealthDetails {
  lastSave: SaveStats | null;
  lastBackup: BackupStatus | null;
}

/** Antwort von GET /health – ohne Namen und IP-Adressen */
export interface HealthReport {
  status: 'ok' | 'stalled';
  version: string;
  protocol: number;
  tick: number;
  tickSeconds: number;
  /** Sekunden seit dem letzten erfolgreichen Tick (bzw. seit dem Start) */
  lastTickSecondsAgo: number;
  players: number;
  connections: number;
  uptimeSeconds: number;
  lastSave: SaveStats | null;
  lastBackup: BackupStatus | null;
}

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
  /** Konten und Sitzungen */
  auth: AuthService;
  /** Feedback der Spieler; ohne Angabe lehnt der Server Feedback ab */
  feedback?: FeedbackStore;
  /** Protokoll der Angriffe und Spionage; ohne Angabe bleibt die Abfrage leer */
  hostility?: HostilityStore;
  /** Season-Archiv für die Admin-Ansicht (Phase 70); ohne Angabe meldet die Übersicht `available: false` */
  seasons?: SeasonAdminOptions;
  /** Konten (Benutzernamen) mit Admin-Rechten; ohne Angabe keine */
  adminAccounts?: Iterable<string>;
  /** Wird nach jeder Änderung am Spielstand aufgerufen (Speichern) */
  onChange?: (room: GameRoom) => void;
  /** Version für /health */
  version?: string;
  /** /health meldet „stalled“ nach so vielen Tick-Intervallen ohne erfolgreichen Tick (Standard 3) */
  healthStallTicks?: number;
  /** Nur für Browser-Tests: `POST /test/tick` von localhost führt sofort einen Tick aus (Standard aus) */
  testTickEndpoint?: boolean;
  /** Nur für Browser-Tests: jedes beigetretene Konto hat Admin-Rechte (Standard aus) */
  allAdmins?: boolean;
  /** Speicher- und Sicherungsstand für /health */
  healthDetails?: () => HealthDetails;
  now?: () => number;
  log?: (message: string) => void;
}

/** Anfrage vom eigenen Rechner (IPv4, IPv6 oder IPv4 in IPv6). */
function isLoopback(address: string | undefined): boolean {
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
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
  /** angemeldetes Konto und seine Sitzung; null = ohne Konto */
  account: Account | null;
  session: string | null;
  /** eine Anmeldung wird gerade geprüft (scrypt läuft asynchron) */
  authPending: boolean;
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
  const hostility = options.hostility ?? null;
  /** Neue Angriffe und Spionage ins Protokoll; ein Fehler dort darf Tick und Aktionen nicht aufhalten. */
  function recordHostility(): void {
    if (!hostility) return;
    try {
      hostility.record(room.matchId, room.state, now());
    } catch (error) {
      log(`Fehler im Protokoll der Angriffe: ${String(error)}`);
    }
  }
  /** Nach jeder Änderung am Spielstand: protokollieren, dann speichern. */
  function changed(): void {
    recordHostility();
    onChange(room);
  }
  const { auth } = options;
  const adminAccounts = new Set([...(options.adminAccounts ?? [])].map(usernameKey));
  const allAdmins = options.allAdmins === true;
  /** Admin ist ein angemeldetes Konto aus ADMIN_ACCOUNTS, das einem Imperium beigetreten ist. */
  const isAdmin = (conn: Connection): boolean =>
    conn.empireId !== null && conn.account !== null && (allAdmins || adminAccounts.has(usernameKey(conn.account.username)));

  const clients = new Map<WebSocket, Connection>();
  const connections = new ConnectionCounter();
  const newEmpires = new SlidingWindowLimiter(security.newEmpiresPerIpPerHour, HOUR_MS);
  const failedLogins = new SlidingWindowLimiter(security.loginAttemptsPerIpPerHour, HOUR_MS);
  const newAccounts = new SlidingWindowLimiter(security.accountsPerIpPerHour, HOUR_MS);
  const feedbackPerIp = new SlidingWindowLimiter(security.feedbackPerIpPerHour, HOUR_MS);
  /** alle Verbindungen zusammen: ein Schlüssel für alle */
  const feedbackTotal = new SlidingWindowLimiter(security.feedbackPerHour, HOUR_MS);
  const feedback = options.feedback ?? null;
  let nextTickAt = now() + tickIntervalMs;
  const startedAt = now();
  /** letzter erfolgreicher Tick; ein Tick, der nur Fehler wirft, zählt nicht */
  let lastTickAt = startedAt;
  const stallMs = (options.healthStallTicks ?? 3) * tickIntervalMs;

  function healthReport(): HealthReport {
    const t = now();
    const details = options.healthDetails?.() ?? { lastSave: null, lastBackup: null };
    return {
      status: t - lastTickAt > stallMs ? 'stalled' : 'ok',
      version: options.version ?? 'unknown',
      protocol: PROTOCOL_VERSION,
      tick: room.state.tick,
      tickSeconds: tickIntervalMs / 1000,
      lastTickSecondsAgo: Math.round((t - lastTickAt) / 1000),
      players: room.playerIds().length,
      connections: clients.size,
      uptimeSeconds: Math.round((t - startedAt) / 1000),
      ...details,
    };
  }
  let timer: ReturnType<typeof setTimeout> | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const httpServer: HttpServer = options.tls
    ? createHttpsServer({ cert: options.tls.cert, key: options.tls.key })
    : createHttpServer();
  // Nur WebSocket und die Statusabfrage /health; andere HTTP-Anfragen bekommen keine Inhalte.
  httpServer.on('request', (req, res) => {
    let path = '';
    try {
      path = new URL(req.url ?? '/', 'http://localhost').pathname;
    } catch {
      // ungültige Adresse: wie jede andere Anfrage behandeln
    }
    if (path === '/health' && (req.method === 'GET' || req.method === 'HEAD')) {
      const report = healthReport();
      const body = JSON.stringify(report);
      res.writeHead(report.status === 'ok' ? 200 : 503, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
        'Cache-Control': 'no-store',
      });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    if (options.testTickEndpoint && path === '/test/tick' && req.method === 'POST') {
      if (!isLoopback(req.socket.remoteAddress)) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('Forbidden\n');
        return;
      }
      runTick();
      schedule();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ tick: room.state.tick }));
      return;
    }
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
  /** Imperien von Admin-Konten (Etikett „Admin“ für alle Spieler, Phase 86). */
  function adminEmpires(): EmpireId[] {
    if (!allAdmins && adminAccounts.size === 0) return [];
    return room
      .accountEmpires()
      .filter(({ accountId }) => {
        const account = auth.account(accountId);
        return account !== null && (allAdmins || adminAccounts.has(usernameKey(account.username)));
      })
      .map(({ empireId }) => empireId);
  }

  /** Schickt allen Spielern ihre aktuelle Sicht (STATE_UPDATE). */
  function broadcastState(except?: WebSocket): void {
    const admins = adminEmpires();
    broadcast((id) => ({ type: 'STATE_UPDATE', view: room.view(id), adminEmpires: admins }), except);
  }

  function broadcast(make: (empireId: EmpireId) => ServerMessage, except?: WebSocket): void {
    for (const [socket, conn] of clients) {
      if (conn.empireId !== null && socket !== except) send(socket, make(conn.empireId));
    }
  }

  /** Schickt allen verbundenen Admins die aktuelle Übersicht. */
  function broadcastAdmin(): void {
    if (!allAdmins && adminAccounts.size === 0) return;
    let admin: ReturnType<GameRoom['adminView']> | null = null;
    let log: ReturnType<GameRoom['adminLog']> | null = null;
    for (const [socket, conn] of clients) {
      if (!isAdmin(conn)) continue;
      admin ??= room.adminView();
      log ??= room.adminLog();
      send(socket, { type: 'ADMIN_STATE', admin, log });
    }
  }

  function adminFeedbackMessage(): ServerMessage | null {
    return feedback ? { type: 'ADMIN_FEEDBACK', entries: feedback.list(ADMIN_FEEDBACK_LIMIT), unread: feedback.unreadCount() } : null;
  }

  /** Schickt allen verbundenen Admins das neueste Feedback. */
  function broadcastAdminFeedback(): void {
    let message: ServerMessage | null = null;
    for (const [socket, conn] of clients) {
      if (!isAdmin(conn)) continue;
      message ??= adminFeedbackMessage();
      if (message) send(socket, message);
    }
  }

  function adminChatReportsMessage(): ServerMessage {
    return { type: 'ADMIN_CHAT_REPORTS', reports: room.chat.reports(), open: room.chat.openReports() };
  }

  /** Schickt allen verbundenen Admins die Chat-Meldungen. */
  function broadcastAdminChatReports(): void {
    let message: ServerMessage | null = null;
    for (const [socket, conn] of clients) {
      if (!isAdmin(conn)) continue;
      message ??= adminChatReportsMessage();
      send(socket, message);
    }
  }

  /** Eigene Räume und Blockierliste; mit `history` auch den ganzen sichtbaren Verlauf (ersetzt den bisherigen). */
  function sendChatState(socket: WebSocket, empireId: EmpireId, history = false): void {
    send(socket, { type: 'CHAT_STATE', ...room.chat.state(empireId) });
    if (history) send(socket, { type: 'CHAT_HISTORY', messages: room.chat.history(empireId) });
  }

  /** Aktualisiert Räume (Mitgliederzahl) bei allen verbundenen Mitgliedern außer `except`. */
  function sendRoomMembersState(channel: string, except: WebSocket): void {
    const parsed = parseChannel(channel);
    if (parsed?.kind !== 'room') return;
    const members = new Set(room.chat.roomMembers(parsed.key));
    for (const [socket, conn] of clients) {
      if (socket !== except && conn.empireId !== null && members.has(conn.empireId)) sendChatState(socket, conn.empireId);
    }
  }

  function runTick(): void {
    try {
      room.tick();
      lastTickAt = now();
      changed();
    } catch (error) {
      log(`Fehler im Tick: ${String(error)}`);
    }
    nextTickAt = now() + tickIntervalMs;
    const admins = adminEmpires();
    broadcast((id) => ({ type: 'TICK_UPDATE', view: room.view(id), msUntilNextTick: tickIntervalMs, adminEmpires: admins }));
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
    if (conn.authPending) return sendError(socket, 'AUTH_PENDING');
    const account = conn.account;
    // Ohne Konto nur noch Wiederverbinden mit Token; neue Imperien brauchen ein Konto.
    if (!account && msg.token === undefined) return sendError(socket, 'ACCOUNT_REQUIRED');
    // Neue Imperien sind pro Adresse begrenzt; Wiederverbinden und Verknüpfen nicht.
    const creates = account !== null && msg.token === undefined && room.accountEmpire(account.id) === null;
    if (creates && !newEmpires.allows(conn.ip, now())) {
      log(`Beitritt abgelehnt (zu viele neue Imperien): ${conn.ip}`);
      return sendError(socket, 'TOO_MANY_EMPIRES');
    }
    const result = account ? room.joinAccount(account.id, msg.name, msg.race, msg.token, msg.emblem) : room.join(msg.name, msg.race, msg.token, msg.emblem);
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
      ...(result.token !== undefined ? { token: result.token } : {}),
      username: account?.username ?? null,
      view: room.view(result.empireId),
      tickIntervalMs,
      msUntilNextTick: Math.max(0, nextTickAt - now()),
      admin: isAdmin(conn),
      adminEmpires: adminEmpires(),
    });
    sendChatState(socket, result.empireId, true);
    if (isAdmin(conn)) {
      send(socket, { type: 'ADMIN_STATE', admin: room.adminView(), log: room.adminLog() });
      send(socket, adminChatReportsMessage());
      const feedbackMessage = adminFeedbackMessage();
      if (feedbackMessage) send(socket, feedbackMessage);
    }
    if (result.linked) {
      log(`Verknüpft: ${result.empireId} mit Konto ${account?.username ?? '?'}`);
      changed();
    }
    if (!result.rejoined) {
      log(`Beitritt: ${result.empireId}${account ? ` (Konto ${account.username})` : ''}`);
      changed();
      // Das neue Imperium erscheint bei allen anderen in der Galaxie.
      broadcastState(socket);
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
      changed();
      broadcastState();
      broadcastAdmin();
    }
  }

  function handleAdmin(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'ADMIN_ACTION' }>): void {
    const empireId = conn.empireId;
    if (empireId === null) return sendError(socket, 'NOT_JOINED');
    if (!isAdmin(conn)) {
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
      changed();
      broadcastState();
      broadcastAdmin();
    }
  }

  /** Anmeldung vor dem Beitritt; Passwörter werden asynchron geprüft. */
  async function handleAuth(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'AUTH' }>): Promise<void> {
    if (conn.authPending) return sendError(socket, 'AUTH_PENDING');
    if (conn.account !== null || conn.empireId !== null) return sendError(socket, 'ALREADY_AUTHENTICATED');
    if (msg.protocol !== PROTOCOL_VERSION) return sendError(socket, 'PROTOCOL_MISMATCH');
    const at = now();
    let result: AuthResult;
    if (msg.mode === 'session') {
      result = auth.resume(msg.session, at);
    } else {
      const limiter = msg.mode === 'register' ? newAccounts : failedLogins;
      if (!limiter.allows(conn.ip, at)) {
        log(`Anmeldung abgelehnt (zu viele Versuche): ${conn.ip}`);
        return sendError(socket, 'AUTH_RATE_LIMITED');
      }
      conn.authPending = true;
      try {
        result = msg.mode === 'register' ? await auth.register(msg.username, msg.password, at) : await auth.login(msg.username, msg.password, at);
      } catch (error) {
        log(`Fehler bei der Anmeldung: ${String(error)}`);
        result = { ok: false, code: 'BAD_CREDENTIALS' };
      } finally {
        conn.authPending = false;
      }
      if (msg.mode === 'register' ? result.ok : !result.ok) limiter.record(conn.ip, now());
    }
    // Verbindung inzwischen geschlossen: Sitzung wird trotzdem gespeichert, der Client meldet sich neu an
    if (!clients.has(socket)) return;
    if (!result.ok) return sendError(socket, result.code);
    conn.account = result.account;
    conn.session = result.session;
    // Angemeldete Verbindungen dürfen sich Zeit lassen (z. B. Imperium gründen)
    if (conn.joinTimer) clearTimeout(conn.joinTimer);
    conn.joinTimer = null;
    if (msg.mode === 'register') log(`Neues Konto: ${result.account.username} (${conn.ip})`);
    const empireId = room.accountEmpire(result.account.id);
    send(socket, {
      type: 'AUTH_OK',
      username: result.account.username,
      session: result.session,
      empireId,
      empireName: empireId === null ? null : (room.state.empires[empireId]?.name ?? null),
    });
  }

  function handleLogout(socket: WebSocket, conn: Connection): void {
    if (conn.session !== null) auth.logout(conn.session);
    conn.account = null;
    conn.session = null;
    conn.empireId = null;
    socket.close(1000, 'logout');
  }

  function sendAccountResult(socket: WebSocket, requestId: number, request: AccountRequestKind, result: AccountChangeResult): void {
    send(socket, { type: 'ACCOUNT_RESULT', requestId, request, result });
  }

  /** Andere Verbindungen desselben Kontos (weitere Geräte oder Tabs) trennen. */
  function closeOtherConnections(socket: WebSocket, accountId: number, code: number, reason: string): void {
    for (const [other, otherConn] of clients) {
      if (other === socket || otherConn.account?.id !== accountId) continue;
      otherConn.account = null;
      otherConn.session = null;
      otherConn.empireId = null;
      other.close(code, reason);
    }
  }

  /**
   * Gemeinsamer Ablauf für Änderungen mit Passwort: angemeldet, keine laufende Prüfung, Limit für Fehlversuche
   * (zählt wie falsche Anmeldungen). `run` prüft das Passwort und ändert das Konto.
   */
  async function withPassword(
    socket: WebSocket,
    conn: Connection,
    requestId: number,
    request: AccountRequestKind,
    run: (account: Account) => Promise<AccountChangeResult>,
  ): Promise<{ account: Account; result: AccountChangeResult } | null> {
    const account = conn.account;
    if (!account) {
      sendAccountResult(socket, requestId, request, { ok: false, code: 'NOT_AUTHENTICATED' });
      return null;
    }
    if (conn.authPending) {
      sendAccountResult(socket, requestId, request, { ok: false, code: 'AUTH_PENDING' });
      return null;
    }
    if (!failedLogins.allows(conn.ip, now())) {
      log(`Kontoänderung abgelehnt (zu viele Fehlversuche): ${conn.ip}`);
      sendAccountResult(socket, requestId, request, { ok: false, code: 'AUTH_RATE_LIMITED' });
      return null;
    }
    conn.authPending = true;
    let result: AccountChangeResult;
    try {
      result = await run(account);
    } catch (error) {
      log(`Fehler bei der Kontoänderung: ${String(error)}`);
      result = { ok: false, code: 'BAD_CREDENTIALS' };
    } finally {
      conn.authPending = false;
    }
    if (!result.ok && result.code === 'BAD_CREDENTIALS') failedLogins.record(conn.ip, now());
    return { account, result };
  }

  async function handleChangePassword(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'CHANGE_PASSWORD' }>): Promise<void> {
    const done = await withPassword(socket, conn, msg.requestId, 'changePassword', (account) =>
      auth.changePassword(account.id, msg.currentPassword, msg.newPassword, conn.session),
    );
    if (!done) return;
    if (done.result.ok) {
      log(`Passwort geändert: ${done.account.username} (${conn.ip})`);
      // Die übrigen Sitzungen sind gelöscht; offene Verbindungen damit enden auch
      closeOtherConnections(socket, done.account.id, 1000, 'password changed');
    }
    sendAccountResult(socket, msg.requestId, 'changePassword', done.result);
  }

  async function handleDeleteAccount(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'DELETE_ACCOUNT' }>): Promise<void> {
    let released: EmpireId | null = null;
    const done = await withPassword(socket, conn, msg.requestId, 'deleteAccount', (account) =>
      // Erst das Imperium freigeben, dann das Konto löschen
      auth.deleteAccount(account.id, msg.password, () => {
        released = room.releaseAccount(account.id);
        feedback?.anonymizeAccount(account.id);
      }),
    );
    if (!done) return;
    if (!done.result.ok) return sendAccountResult(socket, msg.requestId, 'deleteAccount', done.result);
    log(`Konto gelöscht: ${done.account.username}${released ? ` (Imperium ${released} an die KI)` : ''} (${conn.ip})`);
    closeOtherConnections(socket, done.account.id, CLOSE_CODE_ACCOUNT_DELETED, 'account deleted');
    sendAccountResult(socket, msg.requestId, 'deleteAccount', done.result);
    conn.account = null;
    conn.session = null;
    conn.empireId = null;
    socket.close(1000, 'account deleted');
    if (released !== null) {
      changed();
      broadcastState();
      broadcastAdmin();
      // Nachrichten, Räume und Blockierungen des Imperiums sind weg
      for (const [other, otherConn] of clients) {
        if (otherConn.empireId !== null) sendChatState(other, otherConn.empireId, true);
      }
    }
  }

  /** Archivierte Berichte für den Datenexport; ein Fehler der Datenbank darf den Export nicht verhindern. */
  function exportReports(empireId: EmpireId | null): GameEvent[] {
    if (!hostility || empireId === null) return [];
    try {
      return hostility.allReports(room.matchId, empireId);
    } catch (error) {
      log(`Fehler beim Lesen des Berichtsarchivs: ${String(error)}`);
      return [];
    }
  }

  function handleExport(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'EXPORT_DATA' }>): void {
    const data = conn.account ? auth.exportAccount(conn.account.id, conn.session) : null;
    if (!conn.account || !data) return sendAccountResult(socket, msg.requestId, 'exportData', { ok: false, code: 'NOT_AUTHENTICATED' });
    const empireId = room.accountEmpire(conn.account.id);
    const game =
      empireId === null ? { empire: null, chat: [], chatRooms: [], chatBlocked: [], chatReports: [], adminLog: [] } : room.exportEmpire(empireId);
    send(socket, {
      type: 'ACCOUNT_RESULT',
      requestId: msg.requestId,
      request: 'exportData',
      result: { ok: true },
      export: { format: 4, exportedAt: now(), ...data, ...game, reports: exportReports(empireId), feedback: feedback?.forAccount(conn.account.id) ?? [] },
    });
  }

  function handleChat(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'CHAT_SEND' }>): void {
    const empireId = conn.empireId;
    if (empireId === null) return sendError(socket, 'NOT_JOINED');
    if (!conn.chatBucket.take(now())) return sendError(socket, 'CHAT_RATE_LIMITED');
    const result = room.chat.send(empireId, msg.channel, msg.text, now());
    if (!result.ok) return sendError(socket, result.code);
    // Jeder bekommt nur, was er sehen darf (Raum, Direktnachricht, Blockierungen)
    for (const [other, otherConn] of clients) {
      if (otherConn.empireId !== null && room.chat.canSee(otherConn.empireId, result.message)) send(other, { type: 'CHAT_MESSAGE', message: result.message });
    }
  }

  function chatResult(socket: WebSocket, requestId: number, result: { ok: true; channel?: string } | { ok: false; code: ProtocolErrorCode }): void {
    send(socket, { type: 'CHAT_RESULT', requestId, result: result.ok ? { ok: true, ...(result.channel !== undefined ? { channel: result.channel } : {}) } : result });
  }

  /** Raum anlegen, betreten oder verlassen; danach Räume und Verlauf des Raums an den Spieler, Mitgliederzahl an die anderen. */
  function handleChatRoom(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'CHAT_ROOM' }>): void {
    const empireId = conn.empireId;
    if (empireId === null) return sendError(socket, 'NOT_JOINED');
    if (!conn.chatBucket.take(now())) return chatResult(socket, msg.requestId, { ok: false, code: 'CHAT_RATE_LIMITED' });
    const result = room.chat.room(empireId, msg.op, msg.room, now());
    chatResult(socket, msg.requestId, result);
    if (!result.ok || result.channel === undefined) return;
    sendChatState(socket, empireId);
    if (msg.op !== 'leave') send(socket, { type: 'CHAT_HISTORY', channel: result.channel, messages: room.chat.channelHistory(empireId, result.channel) });
    sendRoomMembersState(result.channel, socket);
  }

  /** Blockieren wirkt auf den ganzen Verlauf: der Spieler bekommt ihn neu. */
  function handleChatBlock(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'CHAT_BLOCK' }>): void {
    const empireId = conn.empireId;
    if (empireId === null) return sendError(socket, 'NOT_JOINED');
    const result = room.chat.block(empireId, msg.empireId, msg.block, now());
    chatResult(socket, msg.requestId, result);
    if (result.ok) sendChatState(socket, empireId, true);
  }

  function handleChatReport(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'CHAT_REPORT' }>): void {
    const empireId = conn.empireId;
    if (empireId === null) return sendError(socket, 'NOT_JOINED');
    const result = room.chat.report(empireId, msg.empireId, msg.reason, now());
    chatResult(socket, msg.requestId, result.ok ? { ok: true } : result);
    if (!result.ok) return;
    log(`Chat-Meldung #${result.id}: ${empireId} meldet ${msg.empireId}`);
    broadcastAdminChatReports();
  }

  function handleChatReportDone(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'ADMIN_CHAT_REPORT_DONE' }>): void {
    if (conn.empireId === null) return sendError(socket, 'NOT_JOINED');
    if (!isAdmin(conn)) return sendError(socket, 'NOT_ADMIN');
    if (room.chat.markHandled(msg.id, now())) broadcastAdminChatReports();
  }

  /** Feedback: auch vor Anmeldung und Beitritt (Einzelspiel); Konto und Imperium kommen aus der Verbindung. */
  function handleFeedback(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'FEEDBACK' }>): void {
    const reply = (result: { ok: true } | { ok: false; code: ProtocolErrorCode }) => send(socket, { type: 'FEEDBACK_RESULT', requestId: msg.requestId, result });
    const text = normalizeFeedbackText(msg.text);
    if (!feedback || text === null) return reply({ ok: false, code: 'INVALID_FEEDBACK' });
    const at = now();
    if (!feedbackPerIp.allows(conn.ip, at) || !feedbackTotal.allows('*', at)) {
      log(`Feedback abgelehnt (zu viele): ${conn.ip}`);
      return reply({ ok: false, code: 'FEEDBACK_RATE_LIMITED' });
    }
    feedbackPerIp.record(conn.ip, at);
    feedbackTotal.record('*', at);
    const empire = conn.empireId === null ? undefined : room.state.empires[conn.empireId];
    const entry = feedback.add({
      at,
      kind: msg.kind,
      text,
      context: msg.context,
      accountId: conn.account?.id ?? null,
      username: conn.account?.username ?? null,
      empireId: conn.empireId,
      empireName: empire?.name ?? null,
    });
    log(`Feedback #${entry.id} (${entry.kind}, ${msg.context.mode}${conn.account ? `, Konto ${conn.account.username}` : ''}): ${text.length} Zeichen`);
    reply({ ok: true });
    broadcastAdminFeedback();
  }

  function handleFeedbackRead(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'ADMIN_FEEDBACK_READ' }>): void {
    if (conn.empireId === null) return sendError(socket, 'NOT_JOINED');
    if (!isAdmin(conn)) return sendError(socket, 'NOT_ADMIN');
    if (feedback && feedback.markRead(msg.upToId, now()) > 0) broadcastAdminFeedback();
  }

  /** Protokoll der Angriffe und Spionage: nur für Admins, gefiltert und seitenweise aus der Datenbank. */
  function handleHostileQuery(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'ADMIN_HOSTILE_QUERY' }>): void {
    if (conn.empireId === null) return sendError(socket, 'NOT_JOINED');
    if (!isAdmin(conn)) return sendError(socket, 'NOT_ADMIN');
    let page: { entries: HostileLogEntry[]; hasMore: boolean } = { entries: [], hasMore: false };
    if (hostility) {
      try {
        page = hostility.query(room.matchId, { filter: msg.filter, ...(msg.beforeId !== undefined ? { beforeId: msg.beforeId } : {}), ...(msg.limit !== undefined ? { limit: msg.limit } : {}) });
      } catch (error) {
        log(`Fehler beim Lesen des Protokolls der Angriffe: ${String(error)}`);
      }
    }
    send(socket, { type: 'ADMIN_HOSTILE_LOG', requestId: msg.requestId, ...page });
  }

  /** Season-Übersicht für Admins (Phase 70): laufende Partie und archivierte Seasons. */
  function handleSeasonsQuery(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'ADMIN_SEASONS_QUERY' }>): void {
    if (conn.empireId === null) return sendError(socket, 'NOT_JOINED');
    if (!isAdmin(conn)) return sendError(socket, 'NOT_ADMIN');
    const store = options.seasons?.store ?? null;
    const tickSeconds = tickIntervalMs / 1000;
    const version = options.version ?? 'unknown';
    try {
      const seasons = store ? store.list().map(toSeasonSummary) : [];
      send(socket, { type: 'ADMIN_SEASONS', requestId: msg.requestId, available: store !== null, current: currentSeason(room.snapshot(), room.matchId, store, tickSeconds, version), seasons });
    } catch (error) {
      log(`Fehler beim Lesen des Season-Archivs: ${String(error)}`);
      send(socket, { type: 'ADMIN_SEASONS', requestId: msg.requestId, available: false, current: currentSeason(room.snapshot(), room.matchId, null, tickSeconds, version), seasons: [] });
    }
  }

  /** Details einer Season für Admins (Phase 70); die laufende Partie aus dem Spielstand im Speicher. */
  function handleSeasonQuery(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'ADMIN_SEASON_QUERY' }>): void {
    if (conn.empireId === null) return sendError(socket, 'NOT_JOINED');
    if (!isAdmin(conn)) return sendError(socket, 'NOT_ADMIN');
    let detail;
    try {
      detail = seasonDetail(room.snapshot(), room.matchId, options.seasons?.store ?? null, msg.matchId);
    } catch (error) {
      log(`Fehler beim Lesen des Season-Archivs: ${String(error)}`);
      detail = seasonDetail(room.snapshot(), room.matchId, null, msg.matchId);
    }
    send(socket, { type: 'ADMIN_SEASON', requestId: msg.requestId, matchId: msg.matchId, ...detail });
  }

  /** Zwischenstand der laufenden Partie archivieren (Phase 70); `season: null` ohne Archiv oder bei einem Fehler. */
  function handleSeasonArchive(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'ADMIN_SEASON_ARCHIVE' }>): void {
    if (conn.empireId === null) return sendError(socket, 'NOT_JOINED');
    if (!isAdmin(conn)) return sendError(socket, 'NOT_ADMIN');
    const seasons = options.seasons;
    let season = null;
    if (seasons) {
      try {
        season = archiveCurrent(seasons, room.snapshot(), room.matchId, now(), tickIntervalMs / 1000, options.version ?? 'unknown');
        log(`Season-Zwischenstand archiviert von ${conn.account?.username ?? conn.empireId}: ${room.matchId} (Tick ${season.tick}, ${season.empires} Imperien)`);
      } catch (error) {
        log(`FEHLER beim Archivieren des Season-Zwischenstands: ${String(error)}`);
      }
    }
    send(socket, { type: 'ADMIN_SEASON_ARCHIVED', requestId: msg.requestId, season });
  }

  /** Eigenes Berichtsarchiv (Phase 66): nur Berichte des eigenen Imperiums, seitenweise. */
  function handleReportsQuery(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'REPORTS_QUERY' }>): void {
    if (conn.empireId === null) return sendError(socket, 'NOT_JOINED');
    let page: { events: GameEvent[]; hasMore: boolean } = { events: [], hasMore: false };
    if (hostility) {
      try {
        page = hostility.queryReports(room.matchId, conn.empireId, {
          ...(msg.beforeEventId !== undefined ? { beforeEventId: msg.beforeEventId } : {}),
          ...(msg.limit !== undefined ? { limit: msg.limit } : {}),
          ...(msg.opponentId !== undefined ? { opponentId: msg.opponentId } : {}),
          ...(msg.reportType !== undefined ? { reportType: msg.reportType } : {}),
        });
      } catch (error) {
        log(`Fehler beim Lesen des Berichtsarchivs: ${String(error)}`);
      }
    }
    send(socket, { type: 'REPORTS_PAGE', requestId: msg.requestId, ...page, available: hostility !== null });
  }

  /** Alle Details eines Imperiums für die Admin-Ansicht: vollständiges Imperium und seine Nachrichten im allgemeinen Chat. */
  function handleEmpireQuery(socket: WebSocket, conn: Connection, msg: Extract<ClientMessage, { type: 'ADMIN_EMPIRE_QUERY' }>): void {
    if (conn.empireId === null) return sendError(socket, 'NOT_JOINED');
    if (!isAdmin(conn)) return sendError(socket, 'NOT_ADMIN');
    const state = room.state;
    const empire = Object.prototype.hasOwnProperty.call(state.empires, msg.empireId) ? state.empires[msg.empireId]! : null;
    let chat: ChatMessage[] = [];
    if (empire) {
      try {
        chat = room.chat.recentGeneral(empire.id);
      } catch (error) {
        log(`Fehler beim Lesen des Chats für die Admin-Ansicht: ${String(error)}`);
      }
    }
    send(socket, { type: 'ADMIN_EMPIRE_DETAIL', requestId: msg.requestId, tick: state.tick, empire, chat });
  }

  function onConnection(socket: WebSocket, ip: string): void {
    const conn: Connection = {
      empireId: null,
      account: null,
      session: null,
      authPending: false,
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
      if (msg.type === 'AUTH') void handleAuth(socket, conn, msg);
      else if (msg.type === 'LOGOUT') handleLogout(socket, conn);
      else if (msg.type === 'JOIN') handleJoin(socket, conn, msg);
      else if (msg.type === 'CHAT_SEND') handleChat(socket, conn, msg);
      else if (msg.type === 'CHAT_ROOM') handleChatRoom(socket, conn, msg);
      else if (msg.type === 'CHAT_BLOCK') handleChatBlock(socket, conn, msg);
      else if (msg.type === 'CHAT_REPORT') handleChatReport(socket, conn, msg);
      else if (msg.type === 'ADMIN_CHAT_REPORT_DONE') handleChatReportDone(socket, conn, msg);
      else if (msg.type === 'ADMIN_ACTION') handleAdmin(socket, conn, msg);
      else if (msg.type === 'CHANGE_PASSWORD') void handleChangePassword(socket, conn, msg);
      else if (msg.type === 'DELETE_ACCOUNT') void handleDeleteAccount(socket, conn, msg);
      else if (msg.type === 'EXPORT_DATA') handleExport(socket, conn, msg);
      else if (msg.type === 'FEEDBACK') handleFeedback(socket, conn, msg);
      else if (msg.type === 'ADMIN_FEEDBACK_READ') handleFeedbackRead(socket, conn, msg);
      else if (msg.type === 'ADMIN_HOSTILE_QUERY') handleHostileQuery(socket, conn, msg);
      else if (msg.type === 'ADMIN_EMPIRE_QUERY') handleEmpireQuery(socket, conn, msg);
      else if (msg.type === 'ADMIN_SEASONS_QUERY') handleSeasonsQuery(socket, conn, msg);
      else if (msg.type === 'ADMIN_SEASON_QUERY') handleSeasonQuery(socket, conn, msg);
      else if (msg.type === 'ADMIN_SEASON_ARCHIVE') handleSeasonArchive(socket, conn, msg);
      else if (msg.type === 'REPORTS_QUERY') handleReportsQuery(socket, conn, msg);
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
