/**
 * Konten und Sitzungen in SQLite (node:sqlite, in Node 24 eingebaut).
 * Gespeichert werden nur Benutzername, Passwort-Hash und Hashes der Sitzungs-Tokens – keine Kontaktdaten.
 * Der Spielstand bleibt in game.json; dort verweist ein Spieler über accountId auf sein Konto.
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { isValidPassword, normalizeUsername, usernameKey, type ProtocolErrorCode } from '@quadrant-reign/game-core';
import { DEFAULT_SCRYPT, hashPassword, verifyPassword, type ScryptParams } from './passwords';
import { hashToken } from './security';

export interface Account {
  id: number;
  username: string;
}

const SCHEMA_VERSION = 1;

/** Datenzugriff ohne Logik: Konten anlegen und finden, Sitzungen verwalten. */
export class AccountStore {
  private constructor(private readonly db: DatabaseSync) {
    const version = (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
    if (version > SCHEMA_VERSION) throw new Error(`Kontendatenbank ist neuer als dieser Server (Version ${version})`);
    if (version < 1) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS accounts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT NOT NULL,
          username_key TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions (
          token_hash TEXT PRIMARY KEY,
          account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
          created_at INTEGER NOT NULL,
          expires_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS sessions_account ON sessions(account_id);
        PRAGMA user_version = ${SCHEMA_VERSION};
      `);
    }
  }

  /** Öffnet (oder erzeugt) die Datenbank; `:memory:` für Tests. */
  static open(file: string): AccountStore {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    const db = new DatabaseSync(file);
    db.exec('PRAGMA foreign_keys = ON;');
    if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
    return new AccountStore(db);
  }

  close(): void {
    this.db.close();
  }

  /** Legt ein Konto an; null, wenn der Name (ohne Groß-/Kleinschreibung) vergeben ist. */
  create(username: string, passwordHash: string, now: number): Account | null {
    if (this.findByUsername(username)) return null;
    const result = this.db
      .prepare('INSERT INTO accounts (username, username_key, password_hash, created_at) VALUES (?, ?, ?, ?)')
      .run(username, usernameKey(username), passwordHash, now);
    return { id: Number(result.lastInsertRowid), username };
  }

  findByUsername(username: string): (Account & { passwordHash: string }) | null {
    const row = this.db.prepare('SELECT id, username, password_hash FROM accounts WHERE username_key = ?').get(usernameKey(username)) as
      | { id: number; username: string; password_hash: string }
      | undefined;
    return row ? { id: row.id, username: row.username, passwordHash: row.password_hash } : null;
  }

  account(id: number): Account | null {
    const row = this.db.prepare('SELECT id, username FROM accounts WHERE id = ?').get(id) as Account | undefined;
    return row ? { id: row.id, username: row.username } : null;
  }

  addSession(tokenHash: string, accountId: number, now: number, expiresAt: number): void {
    this.db.prepare('INSERT INTO sessions (token_hash, account_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(tokenHash, accountId, now, expiresAt);
  }

  /** Konto einer gültigen Sitzung; verlängert sie bis `newExpiresAt`. Abgelaufene Sitzungen werden gelöscht. */
  useSession(tokenHash: string, now: number, newExpiresAt: number): Account | null {
    this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
    const row = this.db
      .prepare('SELECT a.id AS id, a.username AS username FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ?')
      .get(tokenHash) as Account | undefined;
    if (!row) return null;
    this.db.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?').run(newExpiresAt, tokenHash);
    return { id: row.id, username: row.username };
  }

  deleteSession(tokenHash: string): void {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  }

  sessionCount(accountId: number): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE account_id = ?').get(accountId) as { n: number }).n;
  }
}

export type AuthResult = { ok: true; account: Account; session: string } | { ok: false; code: ProtocolErrorCode };

export interface AuthOptions {
  /** Gültigkeit einer Sitzung ab der letzten Nutzung */
  sessionTtlMs: number;
  scrypt?: ScryptParams;
  createToken?: () => string;
}

/** Registrieren, Anmelden, Sitzungen: Regeln und Hashing über dem AccountStore. */
export class AuthService {
  private readonly createToken: () => string;
  private dummyHash: Promise<string> | null = null;

  constructor(
    private readonly store: AccountStore,
    private readonly options: AuthOptions,
  ) {
    this.createToken = options.createToken ?? (() => randomBytes(32).toString('base64url'));
  }

  private startSession(account: Account, now: number): string {
    const session = this.createToken();
    this.store.addSession(hashToken(session), account.id, now, now + this.options.sessionTtlMs);
    return session;
  }

  async register(username: string, password: string, now: number): Promise<AuthResult> {
    const clean = normalizeUsername(username);
    if (!clean) return { ok: false, code: 'INVALID_USERNAME' };
    if (!isValidPassword(password)) return { ok: false, code: 'INVALID_PASSWORD' };
    if (this.store.findByUsername(clean)) return { ok: false, code: 'USERNAME_TAKEN' };
    const hash = await hashPassword(password, this.options.scrypt ?? DEFAULT_SCRYPT);
    // Während des Hashens kann jemand denselben Namen registriert haben
    const account = this.store.create(clean, hash, now);
    if (!account) return { ok: false, code: 'USERNAME_TAKEN' };
    return { ok: true, account, session: this.startSession(account, now) };
  }

  async login(username: string, password: string, now: number): Promise<AuthResult> {
    const clean = normalizeUsername(username);
    const found = clean ? this.store.findByUsername(clean) : null;
    if (!found || !isValidPassword(password)) {
      // gleiche Arbeit wie bei einem echten Konto, damit die Antwortzeit nichts verrät
      this.dummyHash ??= hashPassword(randomBytes(16).toString('hex'), this.options.scrypt ?? DEFAULT_SCRYPT);
      await verifyPassword(password, await this.dummyHash);
      return { ok: false, code: 'BAD_CREDENTIALS' };
    }
    if (!(await verifyPassword(password, found.passwordHash))) return { ok: false, code: 'BAD_CREDENTIALS' };
    const account = { id: found.id, username: found.username };
    return { ok: true, account, session: this.startSession(account, now) };
  }

  /** Anmelden mit gespeicherter Sitzung; die Sitzung bleibt dieselbe und wird verlängert. */
  resume(session: string, now: number): AuthResult {
    const account = this.store.useSession(hashToken(session), now, now + this.options.sessionTtlMs);
    return account ? { ok: true, account, session } : { ok: false, code: 'SESSION_EXPIRED' };
  }

  logout(session: string): void {
    this.store.deleteSession(hashToken(session));
  }

  account(id: number): Account | null {
    return this.store.account(id);
  }
}
