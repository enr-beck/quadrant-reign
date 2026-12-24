/**
 * Web-Push (Phase 158): Abos in einer eigenen SQLite-Datenbank (`push.db`, von allen Welten geteilt wie die
 * Kontendatenbank, aber mit eigenem Schema, damit Welten auf älteren Server-Versionen weiterlaufen) und der Versand
 * neuer Ereignisse an Konten, die gerade nicht mit dieser Welt verbunden sind.
 *
 * - VAPID-Schlüssel: legt der erste Server an, alle Welten nutzen denselben (ein Service Worker = ein Abo je Gerät).
 * - Ein Abo gehört zu einer Sitzung: Ist sie beendet (Abmelden, Passwort geändert, abgelaufen), verfällt es beim
 *   nächsten Versand.
 * - Texte stammen vom Client (Sprache des Geräts); hier wird nur der Weltname an den Titel gehängt und `{name}` ersetzt.
 */
import type { DatabaseSync } from 'node:sqlite';
import { isPushKind, notifyKindOf, parsePushTexts, type EmpireId, type GameState, type ProtocolErrorCode, type PushKind, type PushSubscriptionData, type PushTexts } from '@quadrant-reign/game-core';
import { openDatabase, SqliteStore } from './sqlite';
import { generateVapidKeys, isValidVapidKeys, type PushOptions, type PushSender, type VapidKeys } from './webPush';

/** Push-Dienste, an die der Server Meldungen schickt (Rechnername oder Endung); sonst könnte ein Client den Server beliebige Adressen aufrufen lassen. */
export const PUSH_SERVICE_HOSTS: readonly string[] = [
  'fcm.googleapis.com', // Chrome, Edge (Android), Samsung Internet, Opera
  'android.googleapis.com',
  'push.services.mozilla.com', // Firefox
  'push.apple.com', // Safari (macOS, iOS ab 16.4 als installierte App)
  'notify.windows.com', // Edge (Windows)
];

/** Höchstzahl Abos je Konto; ein weiteres verdrängt das älteste */
export const PUSH_MAX_SUBSCRIPTIONS_PER_ACCOUNT = 10;
/** je Abo und Art höchstens eine Meldung in dieser Zeit (gleiche Art ersetzt auf dem Gerät ohnehin die vorige) */
export const PUSH_MIN_INTERVAL_MS = 60_000;
/** so lange hält der Push-Dienst eine Meldung für ein ausgeschaltetes Gerät */
export const PUSH_TTL_SECONDS = 12 * 60 * 60;

/** Arten, die das Gerät sofort wecken sollen (Akku: übrige als „normal“) */
const URGENT_KINDS: ReadonlySet<PushKind> = new Set(['attacked', 'messages']);

/** Prüft, ob eine Push-Adresse zu einem bekannten Push-Dienst gehört (https, Standardport, keine Zugangsdaten). */
export function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.port !== '' || url.username !== '' || url.password !== '') return false;
  const host = url.hostname.toLowerCase();
  return PUSH_SERVICE_HOSTS.some((d) => host === d || host.endsWith(`.${d}`));
}

export interface PushSubscriptionRecord extends PushSubscriptionData {
  accountId: number;
  /** Hash des Sitzungs-Tokens, mit dem das Abo angelegt wurde */
  sessionHash: string;
  kinds: PushTexts;
  createdAt: number;
  updatedAt: number;
}

/** Schema-Migrationen: Eintrag `i` hebt die Datenbank von Version `i` auf `i + 1`. Von allen Welten geteilt: nur ergänzen (`shared` in sqlite.ts). */
const MIGRATIONS = [
  `
  CREATE TABLE IF NOT EXISTS vapid (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    public_key TEXT NOT NULL,
    private_jwk TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS subscriptions (
    endpoint TEXT PRIMARY KEY,
    account_id INTEGER NOT NULL,
    session_hash TEXT NOT NULL,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    kinds TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS subscriptions_account ON subscriptions(account_id);
  `,
];

interface SubscriptionRow {
  endpoint: string;
  account_id: number;
  session_hash: string;
  p256dh: string;
  auth: string;
  kinds: string;
  created_at: number;
  updated_at: number;
}

function fromRow(row: SubscriptionRow): PushSubscriptionRecord {
  let kinds: PushTexts = {};
  try {
    kinds = parsePushTexts(JSON.parse(row.kinds)) ?? {};
  } catch {
    // kaputter Eintrag: Abo ohne Arten, schickt nichts
  }
  return {
    endpoint: row.endpoint,
    accountId: row.account_id,
    sessionHash: row.session_hash,
    p256dh: row.p256dh,
    auth: row.auth,
    kinds,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Datenzugriff ohne Logik: VAPID-Schlüssel und Abos. */
export class PushStore extends SqliteStore {
  private constructor(db: DatabaseSync) {
    super(db, 'Push-Datenbank', MIGRATIONS, { shared: true });
  }

  /** Öffnet (oder erzeugt) die Datenbank; `:memory:` für Tests. */
  static open(file: string): PushStore {
    return new PushStore(openDatabase(file));
  }

  /** Gespeichertes Schlüsselpaar oder ein neues (in einer Transaktion: startet eine zweite Welt gleichzeitig, gewinnt eins). */
  vapidKeys(now: number, generate: () => VapidKeys = generateVapidKeys): VapidKeys {
    return this.transaction(() => {
      const row = this.db.prepare('SELECT public_key, private_jwk FROM vapid WHERE id = 1').get() as { public_key: string; private_jwk: string } | undefined;
      if (row) {
        const keys: VapidKeys = { publicKey: row.public_key, privateJwk: JSON.parse(row.private_jwk) as VapidKeys['privateJwk'] };
        if (isValidVapidKeys(keys)) return keys;
      }
      const keys = generate();
      this.db.prepare('INSERT OR REPLACE INTO vapid (id, public_key, private_jwk, created_at) VALUES (1, ?, ?, ?)').run(keys.publicKey, JSON.stringify(keys.privateJwk), now);
      return keys;
    });
  }

  /** Legt ein Abo an oder ersetzt es (auch, wenn das Gerät jetzt einem anderen Konto gehört); hält höchstens `max` je Konto. */
  save(record: PushSubscriptionRecord, max = PUSH_MAX_SUBSCRIPTIONS_PER_ACCOUNT): void {
    this.transaction(() => {
      const old = this.db.prepare('SELECT created_at, account_id FROM subscriptions WHERE endpoint = ?').get(record.endpoint) as { created_at: number; account_id: number } | undefined;
      const createdAt = old && old.account_id === record.accountId ? old.created_at : record.createdAt;
      this.db
        .prepare(
          `INSERT OR REPLACE INTO subscriptions (endpoint, account_id, session_hash, p256dh, auth, kinds, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(record.endpoint, record.accountId, record.sessionHash, record.p256dh, record.auth, JSON.stringify(record.kinds), createdAt, record.updatedAt);
      // älteste zuerst löschen, das gerade gespeicherte bleibt
      this.db
        .prepare(
          `DELETE FROM subscriptions WHERE account_id = ? AND endpoint IN (
             SELECT endpoint FROM subscriptions WHERE account_id = ? AND endpoint <> ? ORDER BY updated_at DESC, endpoint LIMIT -1 OFFSET ?)`,
        )
        .run(record.accountId, record.accountId, record.endpoint, Math.max(0, max - 1));
    });
  }

  /** Löscht ein Abo; mit `accountId` nur, wenn es diesem Konto gehört. */
  remove(endpoint: string, accountId?: number): void {
    if (accountId === undefined) this.db.prepare('DELETE FROM subscriptions WHERE endpoint = ?').run(endpoint);
    else this.db.prepare('DELETE FROM subscriptions WHERE endpoint = ? AND account_id = ?').run(endpoint, accountId);
  }

  removeAccount(accountId: number): void {
    this.db.prepare('DELETE FROM subscriptions WHERE account_id = ?').run(accountId);
  }

  /** Abos eines Kontos, älteste zuerst. */
  forAccount(accountId: number): PushSubscriptionRecord[] {
    const rows = this.db.prepare('SELECT * FROM subscriptions WHERE account_id = ? ORDER BY created_at, endpoint').all(accountId) as unknown as SubscriptionRow[];
    return rows.map(fromRow);
  }

  count(): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM subscriptions').get() as { n: number }).n;
  }
}

export interface PushServiceOptions {
  store: PushStore;
  sender: PushSender;
  keys: VapidKeys;
  /** Name der Welt (Phase 153), wird an den Titel gehängt; null ohne Weltkonfiguration */
  worldName: string | null;
  /** Adresse der Oberfläche dieser Welt (Phase 165, z. B. /w/vega/): Dorthin führt das Antippen; fehlt ohne Weltkonfiguration */
  worldPath?: string | null;
  /** Sitzung (Hash des Tokens) noch gültig? */
  sessionValid: (sessionHash: string) => boolean;
  now?: () => number;
  log?: (message: string) => void;
}

export type PushSubscribeResult = { ok: true } | { ok: false; code: ProtocolErrorCode };

/** Neue Ereignisse eines Imperiums, das einem Konto gehört. */
export interface AccountEmpire {
  accountId: number;
  empireId: EmpireId;
}

/** Abos verwalten und Meldungen verschicken. */
export class PushService {
  private readonly store: PushStore;
  private readonly sender: PushSender;
  private readonly now: () => number;
  private readonly log: (message: string) => void;
  /** letzte Meldung je Abo und Art (ms) */
  private readonly lastSent = new Map<string, number>();
  /** Ereignisse ab dieser ID sind noch nicht geprüft; null = beim ersten Aufruf auf den Stand setzen (kein Nachholen alter Ereignisse) */
  private nextEventId: number | null = null;
  /** laufende Versände (für Tests und sauberes Beenden) */
  private readonly pending = new Set<Promise<void>>();

  constructor(private readonly options: PushServiceOptions) {
    this.store = options.store;
    this.sender = options.sender;
    this.now = options.now ?? Date.now;
    this.log = options.log ?? (() => {});
  }

  get publicKey(): string {
    return this.options.keys.publicKey;
  }

  subscribe(accountId: number, sessionHash: string, subscription: PushSubscriptionData, kinds: PushTexts): PushSubscribeResult {
    if (!isAllowedPushEndpoint(subscription.endpoint)) return { ok: false, code: 'PUSH_INVALID' };
    const at = this.now();
    this.store.save({ ...subscription, accountId, sessionHash, kinds, createdAt: at, updatedAt: at });
    return { ok: true };
  }

  unsubscribe(accountId: number, endpoint: string): void {
    this.store.remove(endpoint, accountId);
  }

  removeAccount(accountId: number): void {
    this.store.removeAccount(accountId);
  }

  /** Für den Datenexport: ohne Adresse und Schlüssel. */
  exportFor(accountId: number): { createdAt: number; service: string; kinds: PushKind[] }[] {
    return this.store.forAccount(accountId).map((s) => ({
      createdAt: s.createdAt,
      service: new URL(s.endpoint).hostname,
      kinds: Object.keys(s.kinds).filter(isPushKind),
    }));
  }

  /** Startpunkt setzen: Ereignisse vor dem Start (bzw. einer neuen Season) werden nicht nachgemeldet. */
  reset(state: GameState): void {
    this.nextEventId = state.nextEventId;
  }

  /**
   * Nach jeder Änderung am Spielstand: neue Ereignisse je Art zusammenfassen und an die Konten schicken, die gerade nicht
   * verbunden sind. Liefert die Zahl der verschickten Meldungen (je Abo und Art höchstens eine).
   */
  afterChange(state: GameState, empires: readonly AccountEmpire[], isConnected: (accountId: number) => boolean): number {
    const from = this.nextEventId;
    this.nextEventId = state.nextEventId;
    // erster Aufruf oder neue Season (IDs beginnen von vorn): nichts nachmelden
    if (from === null || state.nextEventId < from) return 0;
    if (state.nextEventId === from || empires.length === 0) return 0;
    const accountOf = new Map(empires.map((e) => [e.empireId, e.accountId]));
    const kinds = new Map<number, Set<PushKind>>();
    for (const event of state.events) {
      if (event.id < from) continue;
      const accountId = accountOf.get(event.empireId);
      if (accountId === undefined) continue;
      const kind = notifyKindOf(event);
      if (!kind || !isPushKind(kind)) continue;
      let set = kinds.get(accountId);
      if (!set) kinds.set(accountId, (set = new Set()));
      set.add(kind);
    }
    let started = 0;
    for (const [accountId, set] of kinds) {
      if (isConnected(accountId)) continue;
      for (const kind of set) started += this.notify(accountId, kind);
    }
    return started;
  }

  /** Eine Meldung einer Art an alle passenden Abos des Kontos (asynchron, Fehler landen im Log); liefert die Zahl der Versände. */
  notify(accountId: number, kind: PushKind, vars: { name?: string } = {}): number {
    let subscriptions: PushSubscriptionRecord[];
    try {
      subscriptions = this.store.forAccount(accountId);
    } catch (error) {
      this.log(`Push: Abos nicht lesbar: ${String(error)}`);
      return 0;
    }
    const at = this.now();
    let count = 0;
    for (const sub of subscriptions) {
      const text = sub.kinds[kind];
      if (!text) continue;
      if (!this.options.sessionValid(sub.sessionHash)) {
        this.store.remove(sub.endpoint);
        continue;
      }
      const key = `${sub.endpoint}|${kind}`;
      const last = this.lastSent.get(key);
      if (last !== undefined && at - last < PUSH_MIN_INTERVAL_MS) continue;
      this.lastSent.set(key, at);
      const world = this.options.worldName;
      const payload = JSON.stringify({
        title: world ? `${text.title} · ${world}` : text.title,
        body: text.body.replaceAll('{name}', vars.name ?? ''),
        hash: text.hash,
        tag: world ? `${kind}-${world}` : kind,
        ...(this.options.worldPath ? { path: this.options.worldPath } : {}),
      });
      const options: PushOptions = { ttlSeconds: PUSH_TTL_SECONDS, urgency: URGENT_KINDS.has(kind) ? 'high' : 'normal', topic: kind };
      const job = this.sender(sub, payload, options)
        .then((outcome) => {
          if (outcome.kind === 'gone') {
            this.store.remove(sub.endpoint);
            this.lastSent.delete(key);
          } else if (outcome.kind === 'failed') {
            this.log(`Push fehlgeschlagen (${new URL(sub.endpoint).hostname}, ${outcome.status ?? 'kein Status'}): ${outcome.detail}`);
          }
        })
        .catch((error: unknown) => this.log(`Push fehlgeschlagen: ${String(error)}`))
        .finally(() => this.pending.delete(job));
      this.pending.add(job);
      count++;
    }
    return count;
  }

  /** Wartet auf alle laufenden Versände. */
  async settle(): Promise<void> {
    while (this.pending.size > 0) await Promise.all([...this.pending]);
  }
}
