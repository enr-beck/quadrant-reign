/**
 * Konten und Sitzungen in SQLite (node:sqlite, in Node 24 eingebaut).
 * Gespeichert werden nur Benutzername, Passwort-Hash und Hashes der Sitzungs-Tokens – keine Kontaktdaten.
 * Der Spielstand bleibt in game.json; dort verweist ein Spieler über accountId auf sein Konto.
 */
import { randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { isValidPassword, normalizeUsername, usernameKey, type AccountExport, type ProtocolErrorCode } from '@quadrant-reign/game-core';
import { DEFAULT_SCRYPT, hashPassword, verifyPassword, type ScryptParams } from './passwords';
import { hashToken } from './security';
import { openDatabase, SqliteStore } from './sqlite';

export interface Account {
  id: number;
  username: string;
}

/** Schema-Migrationen: Eintrag `i` hebt die Datenbank von Version `i` auf `i + 1`. Von allen Welten geteilt: nur ergänzen (`shared` in sqlite.ts). */
const MIGRATIONS = [
  `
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
  `,
];

/** Datenzugriff ohne Logik: Konten anlegen und finden, Sitzungen verwalten. */
export class AccountStore extends SqliteStore {
  private constructor(db: DatabaseSync) {
    super(db, 'Kontendatenbank', MIGRATIONS, { shared: true });
  }

  /** Öffnet (oder erzeugt) die Datenbank; `:memory:` für Tests. */
  static open(file: string): AccountStore {
    return new AccountStore(openDatabase(file, { foreignKeys: true }));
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

  /**
   * Wurde dieses Konto gelöscht? Nur dann, wenn die ID schon vergeben war (AUTOINCREMENT vergibt keine ID zweimal)
   * und das Konto fehlt. Eine leere oder fremde Datenbank meldet so keine Konten als gelöscht.
   */
  wasDeleted(id: number): boolean {
    const row = this.db.prepare("SELECT seq FROM sqlite_sequence WHERE name = 'accounts'").get() as { seq: number } | undefined;
    return id <= (row?.seq ?? 0) && this.account(id) === null;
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

  /** Ist die Sitzung (Hash des Tokens) noch gültig? Ohne Verlängerung (Phase 158: Push-Abos hängen an der Sitzung). */
  hasSession(tokenHash: string, now: number): boolean {
    return this.db.prepare('SELECT 1 AS ok FROM sessions WHERE token_hash = ? AND expires_at > ?').get(tokenHash, now) !== undefined;
  }

  deleteSession(tokenHash: string): void {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  }

  sessionCount(accountId: number): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE account_id = ?').get(accountId) as { n: number }).n;
  }

  passwordHash(accountId: number): string | null {
    const row = this.db.prepare('SELECT password_hash FROM accounts WHERE id = ?').get(accountId) as { password_hash: string } | undefined;
    return row?.password_hash ?? null;
  }

  setPasswordHash(accountId: number, passwordHash: string): void {
    this.db.prepare('UPDATE accounts SET password_hash = ? WHERE id = ?').run(passwordHash, accountId);
  }

  /** Beendet alle Sitzungen des Kontos außer `keepTokenHash` (null = alle). */
  deleteSessions(accountId: number, keepTokenHash: string | null): void {
    if (keepTokenHash === null) this.db.prepare('DELETE FROM sessions WHERE account_id = ?').run(accountId);
    else this.db.prepare('DELETE FROM sessions WHERE account_id = ? AND token_hash <> ?').run(accountId, keepTokenHash);
  }

  /** Löscht das Konto samt Sitzungen (ON DELETE CASCADE). */
  deleteAccount(accountId: number): void {
    this.db.prepare('DELETE FROM accounts WHERE id = ?').run(accountId);
  }

  createdAt(accountId: number): number | null {
    const row = this.db.prepare('SELECT created_at FROM accounts WHERE id = ?').get(accountId) as { created_at: number } | undefined;
    return row?.created_at ?? null;
  }

  /** Sitzungen eines Kontos, älteste zuerst. */
  sessions(accountId: number): { tokenHash: string; createdAt: number; expiresAt: number }[] {
    const rows = this.db
      .prepare('SELECT token_hash, created_at, expires_at FROM sessions WHERE account_id = ? ORDER BY created_at, token_hash')
      .all(accountId) as { token_hash: string; created_at: number; expires_at: number }[];
    return rows.map((r) => ({ tokenHash: r.token_hash, createdAt: r.created_at, expiresAt: r.expires_at }));
  }
}

/** Ergebnis der Kontoverwaltung (Passwort ändern, Konto löschen). */
export type AccountChangeResult = { ok: true } | { ok: false; code: ProtocolErrorCode };

/** Länge eines vom Betreiber vergebenen Übergangspassworts in Zufallsbytes (base64url: 16 Zeichen). */
const RESET_PASSWORD_BYTES = 12;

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

  /** Ist die Sitzung mit diesem Token-Hash noch gültig (Phase 158)? */
  sessionValid(tokenHash: string, now: number): boolean {
    return this.store.hasSession(tokenHash, now);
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

  private get scrypt(): ScryptParams {
    return this.options.scrypt ?? DEFAULT_SCRYPT;
  }

  /** Prüft das Passwort eines Kontos (für Änderungen am Konto). */
  async checkPassword(accountId: number, password: string): Promise<boolean> {
    const hash = this.store.passwordHash(accountId);
    if (hash === null || !isValidPassword(password)) return false;
    return verifyPassword(password, hash);
  }

  /**
   * Neues Passwort nach Prüfung des alten. Alle anderen Sitzungen des Kontos enden;
   * `session` (die Verbindung, die ändert) bleibt angemeldet.
   */
  async changePassword(accountId: number, currentPassword: string, newPassword: string, session: string | null): Promise<AccountChangeResult> {
    if (!(await this.checkPassword(accountId, currentPassword))) return { ok: false, code: 'BAD_CREDENTIALS' };
    if (!isValidPassword(newPassword)) return { ok: false, code: 'INVALID_PASSWORD' };
    this.store.setPasswordHash(accountId, await hashPassword(newPassword, this.scrypt));
    this.store.deleteSessions(accountId, session === null ? null : hashToken(session));
    return { ok: true };
  }

  /**
   * Zurücksetzen durch den Betreiber (Kommandozeile): zufälliges Übergangspasswort, alle Sitzungen enden.
   * null, wenn es den Benutzernamen nicht gibt.
   */
  async resetPassword(username: string): Promise<{ accountId: number; username: string; password: string } | null> {
    const clean = normalizeUsername(username);
    const found = clean ? this.store.findByUsername(clean) : null;
    if (!found) return null;
    const password = randomBytes(RESET_PASSWORD_BYTES).toString('base64url');
    this.store.setPasswordHash(found.id, await hashPassword(password, this.scrypt));
    this.store.deleteSessions(found.id, null);
    return { accountId: found.id, username: found.username, password };
  }

  /**
   * Löscht ein Konto samt Sitzungen nach Prüfung des Passworts. `beforeDelete` läuft nach der Prüfung
   * und vor dem Löschen (der Server gibt dort das Imperium frei).
   */
  async deleteAccount(accountId: number, password: string, beforeDelete?: () => void): Promise<AccountChangeResult> {
    if (!(await this.checkPassword(accountId, password))) return { ok: false, code: 'BAD_CREDENTIALS' };
    beforeDelete?.();
    this.store.deleteAccount(accountId);
    return { ok: true };
  }

  /** Kontodaten für den Export (ohne Hashes); `session` markiert die eigene Sitzung. */
  exportAccount(accountId: number, session: string | null): { account: { username: string; createdAt: number }; sessions: AccountExport['sessions'] } | null {
    const account = this.store.account(accountId);
    const createdAt = this.store.createdAt(accountId);
    if (!account || createdAt === null) return null;
    const own = session === null ? null : hashToken(session);
    return {
      account: { username: account.username, createdAt },
      sessions: this.store.sessions(accountId).map((s) => ({ createdAt: s.createdAt, expiresAt: s.expiresAt, current: s.tokenHash === own })),
    };
  }
}
