/**
 * Feedback der Spieler in SQLite (node:sqlite), getrennt von den Konten (FEEDBACK_FILE).
 * Konto und Imperium kommen vom Server aus der Verbindung; Einzelspieler schicken ohne beides.
 * Beim Löschen eines Kontos bleibt sein Feedback ohne Konto, Imperium und Namen erhalten.
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { FEEDBACK_KINDS, parseFeedbackContext, type EmpireId, type FeedbackContext, type FeedbackEntry, type FeedbackKind } from '@quadrant-reign/game-core';

const SCHEMA_VERSION = 1;

/** Neues Feedback, schon geprüft und bereinigt. */
export interface NewFeedback {
  at: number;
  kind: FeedbackKind;
  text: string;
  context: FeedbackContext;
  accountId: number | null;
  username: string | null;
  empireId: EmpireId | null;
  empireName: string | null;
}

interface Row {
  id: number;
  created_at: number;
  kind: string;
  text: string;
  context: string;
  username: string | null;
  empire_id: string | null;
  empire_name: string | null;
  read_at: number | null;
}

const FALLBACK_CONTEXT: FeedbackContext = { version: '?', mode: 'single', language: '?', tick: null, race: null, view: null, screen: 'wide' };

function toEntry(row: Row): FeedbackEntry {
  let context: FeedbackContext | null = null;
  try {
    context = parseFeedbackContext(JSON.parse(row.context));
  } catch {
    // defekter Eintrag: Text bleibt lesbar
  }
  return {
    id: row.id,
    at: row.created_at,
    kind: (FEEDBACK_KINDS as readonly string[]).includes(row.kind) ? (row.kind as FeedbackKind) : 'other',
    text: row.text,
    context: context ?? FALLBACK_CONTEXT,
    username: row.username,
    empireId: row.empire_id,
    empireName: row.empire_name,
    read: row.read_at !== null,
  };
}

const COLUMNS = 'id, created_at, kind, text, context, username, empire_id, empire_name, read_at';

export class FeedbackStore {
  private constructor(private readonly db: DatabaseSync) {
    const version = (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
    if (version > SCHEMA_VERSION) throw new Error(`Feedback-Datenbank ist neuer als dieser Server (Version ${version})`);
    if (version < 1) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS feedback (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          created_at INTEGER NOT NULL,
          kind TEXT NOT NULL,
          text TEXT NOT NULL,
          context TEXT NOT NULL,
          account_id INTEGER,
          username TEXT,
          empire_id TEXT,
          empire_name TEXT,
          read_at INTEGER
        );
        CREATE INDEX IF NOT EXISTS feedback_account ON feedback(account_id);
        PRAGMA user_version = ${SCHEMA_VERSION};
      `);
    }
  }

  /** Öffnet (oder erzeugt) die Datenbank; `:memory:` für Tests. */
  static open(file: string): FeedbackStore {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    const db = new DatabaseSync(file);
    if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
    return new FeedbackStore(db);
  }

  close(): void {
    this.db.close();
  }

  add(f: NewFeedback): FeedbackEntry {
    const result = this.db
      .prepare('INSERT INTO feedback (created_at, kind, text, context, account_id, username, empire_id, empire_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(f.at, f.kind, f.text, JSON.stringify(f.context), f.accountId, f.username, f.empireId, f.empireName);
    return this.get(Number(result.lastInsertRowid))!;
  }

  get(id: number): FeedbackEntry | null {
    const row = this.db.prepare(`SELECT ${COLUMNS} FROM feedback WHERE id = ?`).get(id) as Row | undefined;
    return row ? toEntry(row) : null;
  }

  /** Neueste zuerst; `unreadOnly` nur ungelesene. */
  list(limit: number, unreadOnly = false): FeedbackEntry[] {
    const where = unreadOnly ? 'WHERE read_at IS NULL' : '';
    const rows = this.db.prepare(`SELECT ${COLUMNS} FROM feedback ${where} ORDER BY id DESC LIMIT ?`).all(limit) as unknown as Row[];
    return rows.map(toEntry);
  }

  unreadCount(): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM feedback WHERE read_at IS NULL').get() as { n: number }).n;
  }

  /** Markiert alle ungelesenen Einträge bis einschließlich `upToId` als gelesen; gibt die Anzahl zurück. */
  markRead(upToId: number, now: number): number {
    return Number(this.db.prepare('UPDATE feedback SET read_at = ? WHERE read_at IS NULL AND id <= ?').run(now, upToId).changes);
  }

  /** Feedback eines Kontos für den Datenexport, älteste zuerst. */
  forAccount(accountId: number): { at: number; kind: FeedbackKind; text: string; context: FeedbackContext }[] {
    const rows = this.db.prepare(`SELECT ${COLUMNS} FROM feedback WHERE account_id = ? ORDER BY id`).all(accountId) as unknown as Row[];
    return rows.map(toEntry).map(({ at, kind, text, context }) => ({ at, kind, text, context }));
  }

  /** Konto gelöscht: Feedback bleibt, aber ohne Bezug zu Konto, Imperium und Namen. */
  anonymizeAccount(accountId: number): void {
    this.db.prepare('UPDATE feedback SET account_id = NULL, username = NULL, empire_id = NULL, empire_name = NULL WHERE account_id = ?').run(accountId);
  }
}
