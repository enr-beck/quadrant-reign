/**
 * Bausteine zum Schutz des Servers: Ratenbegrenzung, Zähler pro IP, Origin-Prüfung, Token-Hashes.
 * Alles ohne Netzwerk und mit eingespeister Zeit, damit es direkt testbar ist.
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

// ---------------------------------------------------------------------------
// Grenzwerte
// ---------------------------------------------------------------------------

/** Betriebsgrenzen des Servers (keine Spielregeln, daher nicht in game-core). */
export interface SecurityOptions {
  allowedOrigins: OriginPolicy;
  /** IP aus X-Forwarded-For übernehmen (nur hinter einem eigenen Reverse-Proxy!) */
  trustProxy: boolean;
  maxConnections: number;
  maxConnectionsPerIp: number;
  /** Nachrichten pro Sekunde und Verbindung im Mittel */
  messagesPerSecond: number;
  /** kurzfristig erlaubte Nachrichten auf einmal */
  messageBurst: number;
  /** neue Imperien pro IP innerhalb einer Stunde */
  newEmpiresPerIpPerHour: number;
  /** fehlgeschlagene Anmeldungen pro IP innerhalb einer Stunde */
  loginAttemptsPerIpPerHour: number;
  /** neue Konten pro IP innerhalb einer Stunde */
  accountsPerIpPerHour: number;
  /** Chatnachrichten pro Minute und Verbindung im Mittel */
  chatMessagesPerMinute: number;
  /** kurzfristig erlaubte Chatnachrichten auf einmal */
  chatBurst: number;
  /** Chat-Reaktionen pro Minute und Verbindung im Mittel (eigener Eimer, Phase 118) */
  chatReactionsPerMinute: number;
  /** kurzfristig erlaubte Chat-Reaktionen auf einmal */
  chatReactionBurst: number;
  /** Feedback-Nachrichten pro IP innerhalb einer Stunde */
  feedbackPerIpPerHour: number;
  /** Feedback-Nachrichten aller Verbindungen zusammen innerhalb einer Stunde (begrenzt das Wachstum der Datenbank) */
  feedbackPerHour: number;
  /** Zeit bis zum Beitritt, danach wird die Verbindung getrennt */
  joinTimeoutMs: number;
  /** Abstand der Pings; wer bis zum nächsten nicht antwortet, wird getrennt */
  heartbeatMs: number;
  /** Änderungen durch Aktionen anderer kommen gebündelt, höchstens so viele ms später (Phase 167) */
  stateBroadcastMs: number;
  /** liegt für einen Client mehr als das ungesendet im Speicher, bekommt er vorerst keine weiteren Spielersichten (Phase 167) */
  stateSkipBytes: number;
  /** ab so viel Rückstand wird er getrennt */
  maxBufferedBytes: number;
  /** Zeitfenster, für das auffällige Anfragen eines Absenders in einer Protokollzeile stehen (Phase 152) */
  requestLogWindowMs: number;
  /** normale Ablehnungen je Zeitfenster, ab denen sie ins Protokoll kommen */
  requestLogRejectedThreshold: number;
  /** so viele Absender merkt sich der Server dafür gleichzeitig */
  requestLogMaxSenders: number;
}

export const DEFAULT_SECURITY: SecurityOptions = {
  allowedOrigins: 'localhost',
  trustProxy: false,
  maxConnections: 200,
  maxConnectionsPerIp: 10,
  messagesPerSecond: 10,
  messageBurst: 20,
  newEmpiresPerIpPerHour: 5,
  loginAttemptsPerIpPerHour: 20,
  accountsPerIpPerHour: 5,
  chatMessagesPerMinute: 12,
  chatBurst: 4,
  chatReactionsPerMinute: 30,
  chatReactionBurst: 10,
  feedbackPerIpPerHour: 5,
  feedbackPerHour: 30,
  joinTimeoutMs: 10_000,
  heartbeatMs: 30_000,
  stateBroadcastMs: 1_000,
  stateSkipBytes: 512 * 1024,
  maxBufferedBytes: 8 * 1024 * 1024,
  requestLogWindowMs: 10 * 60 * 1000,
  requestLogRejectedThreshold: 30,
  requestLogMaxSenders: 200,
};

export const HOUR_MS = 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Token-Bucket
// ---------------------------------------------------------------------------

/**
 * Erlaubt im Mittel `ratePerSecond` Ereignisse pro Sekunde und kurzfristig bis zu `burst` auf einmal.
 */
export class TokenBucket {
  private tokens: number;
  private last: number;

  constructor(
    private readonly ratePerSecond: number,
    private readonly burst: number,
    now: number,
  ) {
    this.tokens = burst;
    this.last = now;
  }

  /** Verbraucht ein Token, falls vorhanden. */
  take(now: number): boolean {
    const elapsed = Math.max(0, now - this.last) / 1000;
    this.tokens = Math.min(this.burst, this.tokens + elapsed * this.ratePerSecond);
    this.last = now;
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

// ---------------------------------------------------------------------------
// Zähler pro IP
// ---------------------------------------------------------------------------

/** Gleichzeitig offene Verbindungen pro IP. */
export class ConnectionCounter {
  private readonly counts = new Map<string, number>();
  private totalCount = 0;

  get total(): number {
    return this.totalCount;
  }

  count(ip: string): number {
    return this.counts.get(ip) ?? 0;
  }

  add(ip: string): void {
    this.counts.set(ip, this.count(ip) + 1);
    this.totalCount++;
  }

  remove(ip: string): void {
    const n = this.count(ip);
    if (n <= 0) return;
    if (n === 1) this.counts.delete(ip);
    else this.counts.set(ip, n - 1);
    this.totalCount--;
  }
}

/** Höchstens `limit` Ereignisse pro Schlüssel innerhalb eines gleitenden Zeitfensters. */
export class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  private recent(key: string, now: number): number[] {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (list.length === 0) this.hits.delete(key);
    else this.hits.set(key, list);
    return list;
  }

  /** Ist noch ein Ereignis erlaubt? (zählt nichts) */
  allows(key: string, now: number): boolean {
    return this.recent(key, now).length < this.limit;
  }

  record(key: string, now: number): void {
    this.hits.set(key, [...this.recent(key, now), now]);
  }
}

// ---------------------------------------------------------------------------
// Origin und Client-IP
// ---------------------------------------------------------------------------

/** `localhost` = nur lokale Seiten (jeder Port), `*` = alle, sonst exakte Liste. */
export type OriginPolicy = 'localhost' | '*' | readonly string[];

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Darf eine Seite dieser Herkunft verbinden? Ohne Origin-Header (kein Browser) ja –
 * solche Clients könnten den Header beliebig setzen, für sie gelten die übrigen Limits.
 */
export function isOriginAllowed(origin: string | undefined, policy: OriginPolicy): boolean {
  if (origin === undefined) return true;
  if (policy === '*') return true;
  if (policy === 'localhost') {
    try {
      const url = new URL(origin);
      return (url.protocol === 'http:' || url.protocol === 'https:') && LOCAL_HOSTS.has(url.hostname);
    } catch {
      return false;
    }
  }
  return policy.includes(origin);
}

/** IP des Clients; hinter einem Reverse-Proxy (trustProxy) der erste Eintrag aus X-Forwarded-For. */
export function clientIp(request: Pick<IncomingMessage, 'headers' | 'socket'>, trustProxy: boolean): string {
  if (trustProxy) {
    const header = request.headers['x-forwarded-for'];
    const first = (Array.isArray(header) ? header[0] : header)?.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.socket.remoteAddress ?? 'unknown';
}

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------

/** Gespeichert wird nur dieser Hash; das Token selbst kennt nur der Client. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/** Vergleicht zwei Hashes in konstanter Zeit. */
export function hashesEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
