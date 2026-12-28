/**
 * WebSocket-Transport: verbindet Clients mit dem GameRoom, taktet die Ticks und verteilt Sichten.
 * Anmeldung mit Konto (AUTH) vor dem Beitritt; Konten und Sitzungen verwaltet accounts.ts.
 * Schutzmaßnahmen (Origin, Verbindungs- und Nachrichtenlimits, Beitritts- und Anmeldelimits, Heartbeat) greifen hier;
 * die Bausteine dafür liegen in security.ts. Die Client-Nachrichten verteilt die Tabelle in handlers/index.ts an die Handler je Bereich.
 */
import { createServer as createHttpServer, type IncomingMessage, type Server as HttpServer, type ServerResponse } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import { randomBytes } from 'node:crypto';
import { CLOSE_CODE_NEW_SEASON, parseClientMessage, PROTOCOL_VERSION, type EmpireId, type GameRules, type ServerMessage, type ValidationResult, type WorldInfo } from '@quadrant-reign/game-core';
import type { AuthService } from './accounts';
import { ACCOUNT_SYNC_MS, AccountSync } from './accountSync';
import type { BackupStatus } from './backup';
import type { FeedbackStore } from './feedback';
import { createContext } from './handlers/createContext';
import type { Connection } from './handlers/context';
import { dispatch, knownMessageType } from './handlers';
import type { HostilityStore } from './hostility';
import type { PushService } from './push';
import type { AchievementService } from './achievements';
import { RequestLog } from './requestLog';
import type { GameRoom } from './room';
import type { SaveFailure, SaveStats } from './saver';
import { DEFAULT_CONFIG } from './config';
import { archiveCurrent, rawSnapshotFile, saveRawSnapshot, type SeasonAdminOptions } from './seasonAdmin';
import { ServerSettings, settingDefaults } from './settings';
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

/** Nach einem Fehler in einem Zeitgeber frühestens so viel später der nächste Versuch; bei weiteren doppelt so lang bis TIMER_RETRY_MAX_MS */
const TIMER_RETRY_MS = 5_000;
const TIMER_RETRY_MAX_MS = 60_000;

/** Längste Wartezeit, die setTimeout erlaubt (2^31 − 1 ms). */
const MAX_TIMEOUT_MS = 2_147_483_647;

export { ADMIN_FEEDBACK_LIMIT } from './handlers/createContext';

/** Was main.ts zu /health beiträgt */
export interface HealthDetails {
  lastSave: SaveStats | null;
  /** andauernder Fehler beim Speichern (Phase 166); null, solange es klappt */
  saveFailure: SaveFailure | null;
  lastBackup: BackupStatus | null;
}

/** Antwort von GET /health – ohne Namen und IP-Adressen */
export interface HealthReport {
  /** `save-failed`: Der Spielstand lässt sich gerade nicht speichern (Phase 166) */
  status: 'ok' | 'stalled' | 'save-failed';
  version: string;
  /** Kennung der Welt (Phase 153); null ohne Weltkonfiguration */
  world: string | null;
  protocol: number;
  tick: number;
  tickSeconds: number;
  /** Sekunden seit dem letzten erfolgreichen Tick (bzw. seit dem Start) */
  lastTickSecondsAgo: number;
  players: number;
  connections: number;
  uptimeSeconds: number;
  lastSave: SaveStats | null;
  saveFailure: SaveFailure | null;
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
  /** Tickdauer beim Start; danach gilt die Einstellung `tickSeconds` (Phase 100) */
  tickIntervalMs: number;
  room: GameRoom;
  /** KI-Imperien zum Start einer neuen Season per Admin-Knopf (Phase 125, AI_OPPONENTS); Standard 3 */
  aiOpponents?: number;
  /**
   * Einstellungen, die Admins zur Laufzeit ändern (Phase 100). Der Server wendet Tickdauer, Spielerzahl, KI je Rasse und
   * Chat-Grenzen selbst an; Aufbewahrung, Sicherungen und Messpunkte übernimmt main.ts. Ohne Angabe nur im Speicher.
   */
  settings?: ServerSettings;
  security?: Partial<SecurityOptions>;
  /** Konten und Sitzungen */
  auth: AuthService;
  /** Feedback der Spieler; ohne Angabe lehnt der Server Feedback ab */
  feedback?: FeedbackStore;
  /** Protokoll der Angriffe und Spionage; ohne Angabe bleibt die Abfrage leer */
  hostility?: HostilityStore;
  /** Web-Push (Phase 158); ohne Angabe keine Push-Meldungen */
  push?: PushService;
  /** Achievements der Konten (Phase 170); ohne Angabe meldet die Ansicht `available: false` */
  achievements?: AchievementService;
  /** Season-Archiv für die Admin-Ansicht (Phase 70); ohne Angabe meldet die Übersicht `available: false` */
  seasons?: SeasonAdminOptions;
  /** Konten (Benutzernamen) mit Admin-Rechten; ohne Angabe keine */
  adminAccounts?: Iterable<string>;
  /** Wird nach jeder Änderung am Spielstand aufgerufen (Speichern); nicht eilig sind Spieleraktionen (Phase 167) */
  onChange?: (room: GameRoom, urgent: boolean) => void;
  /** Version für /health */
  version?: string;
  /** Welt dieses Servers (Phase 153); ohne Angabe keine Weltkonfiguration */
  world?: WorldInfo | null;
  /** alle Welten in Anzeigereihenfolge (Phase 153), für die öffentliche Übersicht */
  worlds?: WorldInfo[];
  /**
   * Vorgabe für das Ende der Season (SEASON_END_AT, ms seit 1970): gilt beim Start nur, wenn die Partie noch kein
   * angekündigtes Ende hat, nicht beendet ist und der Zeitpunkt in der Zukunft liegt. Sonst legt es ein Admin fest (Phase 90).
   */
  seasonEndAt?: number | null;
  /** /health meldet „stalled“ nach so vielen Tick-Intervallen ohne erfolgreichen Tick (Standard 3) */
  healthStallTicks?: number;
  /** Nur für Browser-Tests: `POST /test/tick` von localhost führt sofort einen Tick aus (Standard aus) */
  testTickEndpoint?: boolean;
  /** Nur für Browser-Tests: jedes beigetretene Konto hat Admin-Rechte (Standard aus) */
  allAdmins?: boolean;
  /** Speicher- und Sicherungsstand für /health */
  healthDetails?: () => HealthDetails;
  /** Abstand des Abgleichs mit der gemeinsamen Kontendatenbank (Tests; Standard ACCOUNT_SYNC_MS) */
  accountSyncMs?: number;
  /** Mindestabstand bis zum nächsten Versuch nach einem Fehler in einem Zeitgeber (Tests) */
  timerRetryMs?: number;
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

/** Lehnt ein Upgrade mit einer schlichten HTTP-Antwort ab. */
function rejectUpgrade(socket: Duplex, status: number, text: string): void {
  socket.end(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  socket.destroy();
}

export function startGameServer(options: GameServerOptions): Promise<GameServer> {
  const { room } = options;
  let tickIntervalMs = options.tickIntervalMs;
  const settings =
    options.settings ?? new ServerSettings(settingDefaults({ ...DEFAULT_CONFIG, tickSeconds: Math.max(1, Math.round(tickIntervalMs / 1000)) }));
  const security: SecurityOptions = { ...DEFAULT_SECURITY, ...options.security };
  const now = options.now ?? Date.now;
  const log = options.log ?? (() => {});

  const clients = new Map<WebSocket, Connection>();
  const connections = new ConnectionCounter();
  let nextTickAt = now() + tickIntervalMs;
  const startedAt = now();
  /** letzter erfolgreicher Tick; ein Tick, der nur Fehler wirft, zählt nicht */
  let lastTickAt = startedAt;
  const stallTicks = options.healthStallTicks ?? 3;

  room.setVictoryShare(settings.get('seasonVictoryShare'));
  /** Servereinstellungen, die als Regel-Einstellung in den Spielstand gehören (Phase 127, GameState.rules) */
  const rulesFromSettings = (): GameRules => ({
    aiAllianceMaxMembers: settings.get('aiAllianceMaxMembers'),
    aiAllianceMaxShare: settings.get('aiAllianceMaxShare'),
  });
  // bei jedem Start übernehmen, gespeichert mit dem nächsten Tick
  room.setRules(rulesFromSettings());
  const presetEnd = options.seasonEndAt ?? null;
  if (presetEnd !== null && room.season.endsAt === null && !room.ended && presetEnd > now()) {
    room.scheduleEnd(presetEnd);
    log(`Season-Ende aus SEASON_END_AT übernommen: ${new Date(presetEnd).toISOString()}`);
  }

  // Phase 158: Ereignisse vor dem Start nicht als Push nachmelden
  options.push?.reset(room.state);
  const requestLog = new RequestLog(security, log);
  const ctx = createContext({
    room,
    auth: options.auth,
    feedback: options.feedback ?? null,
    hostility: options.hostility ?? null,
    push: options.push ?? null,
    achievements: options.achievements ?? null,
    seasons: options.seasons ?? null,
    version: options.version ?? 'unknown',
    world: options.world ?? null,
    worlds: options.worlds ?? [],
    tickIntervalMs: () => tickIntervalMs,
    settings,
    clients,
    limits: {
      newEmpires: new SlidingWindowLimiter(security.newEmpiresPerIpPerHour, HOUR_MS),
      failedLogins: new SlidingWindowLimiter(security.loginAttemptsPerIpPerHour, HOUR_MS),
      newAccounts: new SlidingWindowLimiter(security.accountsPerIpPerHour, HOUR_MS),
      feedbackPerIp: new SlidingWindowLimiter(security.feedbackPerIpPerHour, HOUR_MS),
      feedbackTotal: new SlidingWindowLimiter(security.feedbackPerHour, HOUR_MS),
    },
    requestLog,
    now,
    log,
    security,
    msUntilNextTick: () => Math.max(0, nextTickAt - now()),
    seasonScheduleChanged: () => {
      schedule();
      broadcastSeason();
    },
    startNewSeason: (by, accepted) => startNewSeason(by, accepted),
    adminAccounts: options.adminAccounts ?? [],
    allAdmins: options.allAdmins === true,
    onChange: options.onChange ?? (() => {}),
  });

  function healthReport(): HealthReport {
    const t = now();
    const details = options.healthDetails?.() ?? { lastSave: null, saveFailure: null, lastBackup: null };
    // Nach dem Season-Ende (Phase 90) und vor der Eröffnung der Welt (Phase 156) ruhen die Ticks gewollt.
    const stalled = !room.ended && room.opensAt === null && t - lastTickAt > stallTicks * tickIntervalMs;
    return {
      status: stalled ? 'stalled' : details.saveFailure ? 'save-failed' : 'ok',
      version: ctx.version,
      world: ctx.world?.id ?? null,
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
  /** nach einem Fehler im Zeitgeber nicht vor diesem Zeitpunkt erneut (sonst liefe ein überfälliger Termin in einer Schleife) */
  let retryAt = 0;
  const retryMs = options.timerRetryMs ?? TIMER_RETRY_MS;
  let retryDelay = retryMs;

  /** Führt etwas aus, das den Server nicht beenden darf; ein Fehler steht im Log (Phase 166). */
  function guarded(what: string, work: () => void): boolean {
    try {
      work();
      return true;
    } catch (error) {
      log(`FEHLER (${what}): ${error instanceof Error ? (error.stack ?? String(error)) : String(error)}`);
      return false;
    }
  }
  const accountSync = new AccountSync(ctx);
  const syncAccounts = () => void guarded('Abgleich der Konten', () => accountSync.run());
  let accountTimer: ReturnType<typeof setInterval> | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const httpServer: HttpServer = options.tls
    ? createHttpsServer({ cert: options.tls.cert, key: options.tls.key })
    : createHttpServer();
  // Nur WebSocket und die Statusabfrage /health; andere HTTP-Anfragen bekommen keine Inhalte.
  httpServer.on('request', (req, res) => {
    if (guarded('HTTP-Anfrage', () => handleRequest(req, res))) return;
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end();
  });

  function handleRequest(req: IncomingMessage, res: ServerResponse): void {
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
  }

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

  function broadcastSeason(): void {
    const season = room.season;
    for (const [socket, conn] of clients) {
      if (conn.empireId !== null) ctx.send(socket, { type: 'SEASON_UPDATE', season });
    }
  }

  /**
   * Angekündigtes Ende erreicht (Phase 90): Season als beendet markieren, speichern, als beendet archivieren und allen
   * Bescheid geben. Danach laufen keine Ticks mehr. Die nächste Season startet seasonOver bzw. der Zeitgeber.
   */
  function endSeason(winnerId?: EmpireId): void {
    const at = now();
    room.end(at, winnerId);
    log(`Season beendet: ${room.matchId} bei Tick ${room.state.tick}${winnerId !== undefined ? ` – Siegbedingung erfüllt von ${winnerId}` : ''}`);
    ctx.changed();
    archiveEnded();
    importSeasons();
    broadcastSeason();
    ctx.broadcastAdmin();
  }

  /** Plätze und Werte beendeter Seasons an die Konten (Phase 170); bei einem Fehler holt es der nächste Aufruf nach. */
  function importSeasons(): void {
    if (!options.achievements || !options.seasons) return;
    try {
      options.achievements.importSeasons(options.seasons.store, (id) => options.auth.account(id) !== null);
      const accounts = new Set([...clients.values()].flatMap((conn) => conn.account?.id ?? []));
      accounts.forEach((id) => ctx.announceAchievements(id));
    } catch (error) {
      log(`Fehler beim Übernehmen der Seasons in die Achievements: ${String(error)}`);
    }
  }

  /** Beendete Season ins Archiv; bei einem Fehler versucht es secureSeason vor der nächsten Season erneut. */
  function archiveEnded(): void {
    if (!options.seasons) return;
    try {
      const season = archiveCurrent(options.seasons, room.snapshot(), room.matchId, room.season.endedAt ?? now(), tickIntervalMs / 1000, ctx.version, true);
      log(`Season archiviert: ${room.matchId} (Tick ${season.tick}, ${season.empires} Imperien)`);
    } catch (error) {
      log(`FEHLER beim Archivieren der beendeten Season: ${String(error)} – ihr Spielstand gehört nach ${rawSnapshotFile(options.seasons, room.matchId)}`);
    }
  }

  /**
   * Vor jeder neuen Season (Phase 166): Der alte Stand muss als Datei im Archiv-Ordner liegen, sonst startet sie nicht.
   * Fällt nur die Archiv-Datenbank aus, reicht diese Datei. Eine Welt, die auf ihre Eröffnung wartet, kommt als
   * Zwischenstand ins Archiv, sofern sie schon Ticks hatte; ohne Ticks gibt es nichts zu sichern.
   */
  function secureSeason(): boolean {
    const { seasons } = options;
    if (!seasons) return true;
    const waiting = room.opensAt !== null;
    if (waiting && room.state.tick === 0) return true;
    const secured = guarded('Sichern der alten Season', () => saveRawSnapshot(seasons, room.snapshot(), room.matchId));
    if (!secured) return false;
    if (waiting) {
      guarded('Archivieren vor der Eröffnung', () => void archiveCurrent(seasons, room.snapshot(), room.matchId, now(), tickIntervalMs / 1000, ctx.version));
    } else if (room.ended) {
      let archived = false;
      guarded('Lesen des Season-Archivs', () => (archived = (seasons.store.get(room.matchId)?.endedAt ?? null) !== null));
      if (!archived) archiveEnded();
    }
    return true;
  }

  /**
   * Neue Season per Admin-Knopf (Phase 125): eine laufende Season zuerst beenden und archivieren, dann im laufenden
   * Server eine neue Partie anlegen, KI je Rasse auffüllen, speichern und alle Verbindungen trennen. Die Clients
   * verbinden sich neu und landen mit Konto bzw. Token wieder auf dem Beitrittsbildschirm.
   * Lässt sich der alte Stand nicht sichern (Phase 166), bleibt alles, wie es ist. `accepted` läuft vor dem Trennen.
   */
  function startNewSeason(by: string, accepted?: () => void): ValidationResult {
    if (!secureSeason()) {
      log(`Neue Season (${by}) nicht gestartet: Der alte Stand lässt sich nicht sichern`);
      return { ok: false, reason: 'SEASON_NOT_SECURED' };
    }
    accepted?.();
    // Phase 153: Vor der Eröffnung gibt es nichts zu archivieren (die Welt lief noch nicht)
    if (!room.ended && room.opensAt === null) endSeason();
    const old = room.matchId;
    const seed = randomBytes(4).readUInt32LE(0);
    room.restart(seed, options.aiOpponents ?? 3, now());
    // Phase 166: Imperiums-IDs gelten nur in ihrer Season. Verbindungen, die das Schließen nicht beantworten, bleiben noch in der Liste.
    for (const [socket, conn] of clients) {
      conn.empireId = null;
      socket.close(CLOSE_CODE_NEW_SEASON, 'new season');
    }
    room.setVictoryShare(settings.get('seasonVictoryShare'));
    room.setRules(rulesFromSettings());
    const perRace = settings.get('aiPerRace');
    if (perRace > 0) room.ensureAiPerRace(perRace);
    lastTickAt = now();
    nextTickAt = now() + tickIntervalMs;
    log(`Neue Season gestartet von ${by}: ${room.matchId} (Seed ${seed}, ${room.aiEmpireCount()} KI-Imperien; vorher ${old})`);
    // falls der alte Stand erst eben ins Archiv kam (secureSeason)
    importSeasons();
    ctx.changed();
    schedule();
    return { ok: true };
  }

  /** Neue Season zum Termin; nicht möglich = Fehler im Zeitgeber, er versucht es erneut. */
  function startDueSeason(by: string): void {
    if (!startNewSeason(by).ok) throw new Error('alter Stand nicht gesichert, neuer Versuch folgt');
  }

  /**
   * Season zu Ende (Termin oder Siegbedingung, Phase 125): beenden und archivieren, danach automatisch die nächste
   * Season starten – sofort ohne geplanten Start, sonst nach der Pause (schedule). Gibt true zurück, wenn sie schon läuft.
   */
  function seasonOver(winnerId?: EmpireId): boolean {
    endSeason(winnerId);
    if (room.nextStartsAt !== null) return false;
    if (startNewSeason('Season-Ende').ok) return true;
    // Phase 166: als Pause festhalten, damit es auch nach einem Neustart des Servers von selbst weitergeht
    room.setNextStart(now() + retryMs);
    ctx.changed();
    broadcastSeason();
    return false;
  }

  function runTick(): void {
    if (room.endDue(now())) {
      seasonOver();
      return;
    }
    if (room.ended) return;
    let winner: EmpireId | null = null;
    try {
      room.tick();
      lastTickAt = now();
      winner = room.updateVictory();
      ctx.changed();
    } catch (error) {
      log(`Fehler im Tick: ${String(error)}`);
    }
    // Siegbedingung erfüllt (Phase 125): Season endet sofort mit Sieger
    if (winner !== null) {
      if (seasonOver(winner)) return;
      ctx.state.tick(0);
      return schedule();
    }
    // Serie der Siegbedingung geändert: alle sehen den Stand in der Season-Anzeige
    if (room.victoryChanged()) broadcastSeason();
    nextTickAt = now() + tickIntervalMs;
    ctx.state.tick(tickIntervalMs);
    ctx.broadcastAdmin();
    ctx.syncAdminFeedback();
  }

  /**
   * Zeitgeber für den nächsten Termin; danach wird immer neu geplant, auch nach einem Fehler (Phase 166, dann frühestens
   * nach TIMER_RETRY_MS). setTimeout erlaubt höchstens ~24,8 Tage: überlange Wartezeiten nur neu planen.
   */
  function later(what: string, at: number, work: () => void): void {
    const wait = Math.max(0, Math.max(at, retryAt) - now());
    const capped = wait > MAX_TIMEOUT_MS;
    timer = setTimeout(
      () => {
        timer = null;
        if (!capped) {
          const ok = guarded(what, work);
          retryAt = ok ? 0 : now() + retryDelay;
          retryDelay = ok ? retryMs : Math.min(TIMER_RETRY_MAX_MS, retryDelay * 2);
        }
        schedule();
      },
      capped ? MAX_TIMEOUT_MS : wait,
    );
  }

  /**
   * Nächster Tick bzw. das angekündigte Ende, je nachdem, was früher kommt. Vor der Eröffnung (Phase 153) nur der Termin
   * der Eröffnung, nach dem Ende nur der Start der nächsten Season (Pause, Phase 125); ohne geplanten Start kein Zeitgeber.
   * setTimeout kann ~1 ms zu früh feuern: Ende, Start und Eröffnung prüfen deshalb noch einmal, ob sie fällig sind.
   */
  function schedule(): void {
    if (timer) clearTimeout(timer);
    timer = null;
    if (room.ended) {
      const startsAt = room.nextStartsAt;
      if (startsAt !== null) later('Start der nächsten Season', startsAt, () => void (room.restartDue(now()) && startDueSeason('Zeitplan')));
      return;
    }
    if (room.opensAt !== null) {
      later('Eröffnung', room.opensAt, () => void (room.openingDue(now()) && startDueSeason('Eröffnung')));
      return;
    }
    const endsAt = room.season.endsAt;
    if (endsAt !== null && endsAt <= nextTickAt) later('Season-Ende', endsAt, () => void (room.endDue(now()) && seasonOver()));
    else later('Tick', nextTickAt, runTick);
  }

  /**
   * Tickdauer zur Laufzeit ändern (Phase 100): Der nächste Tick kommt eine neue Dauer nach dem letzten (bzw. sofort,
   * wenn das schon vorbei ist). Alle Clients bekommen die neue Dauer, die laufende Season merkt sich die Änderung.
   */
  function setTickInterval(ms: number): void {
    const lastBase = nextTickAt - tickIntervalMs;
    tickIntervalMs = ms;
    nextTickAt = Math.max(now(), lastBase + ms);
    if (!room.ended && !room.tickChanged) {
      room.markTickChanged();
      ctx.changed();
    }
    schedule();
    const timing: ServerMessage = { type: 'TICK_TIMING', tickIntervalMs, msUntilNextTick: Math.max(0, nextTickAt - now()) };
    for (const [socket, conn] of clients) if (conn.empireId !== null) ctx.send(socket, timing);
  }

  settings.onChange((key, value) => {
    try {
      if (key === 'tickSeconds') setTickInterval(value * 1000);
      else if (key === 'maxPlayers') room.setMaxPlayers(value);
      else if (key === 'chatHistory') room.chat.setLimits({ history: value });
      else if (key === 'chatRoomsPerPlayer') room.chat.setLimits({ roomsPerPlayer: value });
      else if (key === 'chatReportsPerHour') room.chat.setLimits({ reportsPerHour: value });
      else if (key === 'seasonVictoryShare') {
        room.setVictoryShare(value);
        broadcastSeason();
      }
      else if (key === 'aiAllianceMaxMembers' || key === 'aiAllianceMaxShare') {
        if (room.setRules(rulesFromSettings())) ctx.changed();
      }
      else if (key === 'aiPerRace' && value > 0 && !room.ended) {
        const added = room.ensureAiPerRace(value);
        if (added.length > 0) {
          log(`KI-Imperien ergänzt (${value} je Rasse): ${added.map((a) => `${a.name} (${a.empireId}, ${a.race})`).join(', ')}`);
          ctx.changed();
          ctx.state.changed();
        }
      }
    } catch (error) {
      log(`FEHLER beim Anwenden der Einstellung ${key}=${value}: ${String(error)}`);
    }
  });

  function onConnection(socket: WebSocket, ip: string): void {
    const conn: Connection = {
      empireId: null,
      account: null,
      session: null,
      authPending: false,
      ip,
      bucket: new TokenBucket(security.messagesPerSecond, security.messageBurst, now()),
      chatBucket: new TokenBucket(security.chatMessagesPerMinute / 60, security.chatBurst, now()),
      reactionBucket: new TokenBucket(security.chatReactionsPerMinute / 60, security.chatReactionBurst, now()),
      keepsHistory: false,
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
    const rejectMessage = (parsed?: unknown): void => {
      requestLog.invalidMessage(conn, knownMessageType(parsed), now());
      ctx.sendError(socket, 'INVALID_MESSAGE');
    };
    const onMessage = (data: RawData, isBinary: boolean): void => {
      if (!conn.bucket.take(now())) {
        conn.dropped++;
        // Wer trotz Hinweis weiter flutet, wird getrennt.
        if (conn.dropped > security.messageBurst) {
          log(`Getrennt (Nachrichtenflut): ${ip}`);
          socket.close(CLOSE_CODE_POLICY, 'rate limit');
        } else if (conn.dropped === 1) {
          ctx.sendError(socket, 'RATE_LIMITED');
        }
        return;
      }
      conn.dropped = 0;
      if (isBinary) return rejectMessage();
      let parsed: unknown;
      try {
        parsed = JSON.parse(data.toString());
      } catch {
        return rejectMessage();
      }
      const msg = parseClientMessage(parsed);
      if (!msg) return rejectMessage(parsed);
      dispatch(ctx, socket, conn, msg);
    };
    socket.on('message', (data, isBinary) => void guarded('Nachricht', () => onMessage(data, isBinary)));
    socket.on('close', () => {
      if (conn.joinTimer) clearTimeout(conn.joinTimer);
      if (clients.delete(socket)) connections.remove(ip);
    });
    socket.on('error', (error) => log(`Socket-Fehler: ${String(error)}`));
  }

  /** Wer auf den letzten Ping nicht geantwortet hat, ist weg. Nebenbei: fällige Zeilen zu auffälligen Anfragen. */
  function checkHeartbeat(): void {
    requestLog.flush(now());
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
      syncAccounts();
      importSeasons();
      accountTimer = setInterval(syncAccounts, options.accountSyncMs ?? ACCOUNT_SYNC_MS);
      heartbeat = setInterval(() => void guarded('Heartbeat', checkHeartbeat), security.heartbeatMs);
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
            if (accountTimer) clearInterval(accountTimer);
            accountTimer = null;
            if (heartbeat) clearInterval(heartbeat);
            heartbeat = null;
            ctx.state.close();
            requestLog.flush(now(), true);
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
