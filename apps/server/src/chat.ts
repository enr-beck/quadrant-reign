/**
 * Chat einer Partie in SQLite (node:sqlite, CHAT_FILE). Kein Teil des Spielstands: jede Nachricht kennt
 * ihre Partie (matchId); beim Beitritt gehen die letzten CHAT_HISTORY Nachrichten an den Spieler.
 * Bis Phase 34 stand der Chat in game.json; dieses Feld wird beim Laden ignoriert (nicht übernommen).
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ChatMessage, EmpireId } from '@quadrant-reign/game-core';

/** Standard für die Zahl der Nachrichten, die ein Spieler beim Beitritt bekommt (Serverkonfiguration CHAT_HISTORY). */
export const DEFAULT_CHAT_HISTORY = 100;

const SCHEMA_VERSION = 1;

interface Row {
  id: number;
  empire_id: string;
  name: string;
  text: string;
  sent_at: number;
}

const toMessage = (r: Row): ChatMessage => ({ id: r.id, empireId: r.empire_id, name: r.name, text: r.text, sentAt: r.sent_at });

export class ChatStore {
  private constructor(private readonly db: DatabaseSync) {
    const version = (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
    if (version > SCHEMA_VERSION) throw new Error(`Chat-Datenbank ist neuer als dieser Server (Version ${version})`);
    if (version < 1) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS chat (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          match_id TEXT NOT NULL,
          empire_id TEXT NOT NULL,
          name TEXT NOT NULL,
          text TEXT NOT NULL,
          sent_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS chat_match ON chat(match_id, id);
        CREATE INDEX IF NOT EXISTS chat_empire ON chat(match_id, empire_id);
        CREATE INDEX IF NOT EXISTS chat_sent ON chat(sent_at);
        PRAGMA user_version = ${SCHEMA_VERSION};
      `);
    }
  }

  /** Öffnet (oder erzeugt) die Datenbank; `:memory:` für Tests. */
  static open(file: string): ChatStore {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    const db = new DatabaseSync(file);
    if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
    return new ChatStore(db);
  }

  close(): void {
    this.db.close();
  }

  /** Hängt eine (bereits bereinigte) Nachricht an. */
  add(matchId: string, empireId: EmpireId, name: string, text: string, sentAt: number): ChatMessage {
    const result = this.db.prepare('INSERT INTO chat (match_id, empire_id, name, text, sent_at) VALUES (?, ?, ?, ?, ?)').run(matchId, empireId, name, text, sentAt);
    return { id: Number(result.lastInsertRowid), empireId, name, text, sentAt };
  }

  /** Die letzten `limit` Nachrichten der Partie, älteste zuerst. */
  recent(matchId: string, limit: number): ChatMessage[] {
    if (limit <= 0) return [];
    const rows = this.db.prepare('SELECT id, empire_id, name, text, sent_at FROM chat WHERE match_id = ? ORDER BY id DESC LIMIT ?').all(matchId, limit) as unknown as Row[];
    return rows.reverse().map(toMessage);
  }

  /** Alle gespeicherten Nachrichten eines Imperiums in der Partie, älteste zuerst (Datenexport). */
  fromEmpire(matchId: string, empireId: EmpireId): ChatMessage[] {
    const rows = this.db.prepare('SELECT id, empire_id, name, text, sent_at FROM chat WHERE match_id = ? AND empire_id = ? ORDER BY id').all(matchId, empireId) as unknown as Row[];
    return rows.map(toMessage);
  }

  /** Entfernt alle Nachrichten eines Imperiums (Konto gelöscht); gibt die Zahl zurück. */
  removeFrom(matchId: string, empireId: EmpireId): number {
    return Number(this.db.prepare('DELETE FROM chat WHERE match_id = ? AND empire_id = ?').run(matchId, empireId).changes);
  }

  count(matchId?: string): number {
    const row = (matchId === undefined
      ? this.db.prepare('SELECT count(*) AS n FROM chat').get()
      : this.db.prepare('SELECT count(*) AS n FROM chat WHERE match_id = ?').get(matchId)) as { n: number };
    return row.n;
  }

  /** Löscht Nachrichten, die vor `before` geschickt wurden; gibt die Zahl zurück. */
  prune(before: number): number {
    return Number(this.db.prepare('DELETE FROM chat WHERE sent_at < ?').run(before).changes);
  }
}
