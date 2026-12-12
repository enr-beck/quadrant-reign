/**
 * Gemeinsame Grundlage der SQLite-Stores (Konten, Chat, Feedback, Protokoll, Seasons):
 * Datenbank öffnen, Schema-Migrationen über `PRAGMA user_version`, Transaktionen und Schließen.
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface OpenDatabaseOptions {
  /** `PRAGMA foreign_keys = ON` ausdrücklich setzen (node:sqlite schaltet sie zwar schon ein, die Kontendatenbank verlässt sich aber darauf) */
  foreignKeys?: boolean;
}

/** Öffnet (oder erzeugt) eine Datenbank samt Ordner; `:memory:` für Tests, sonst im WAL-Modus. */
export function openDatabase(file: string, options: OpenDatabaseOptions = {}): DatabaseSync {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  if (options.foreignKeys) db.exec('PRAGMA foreign_keys = ON;');
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  return db;
}

export abstract class SqliteStore {
  /**
   * Bringt das Schema auf den neuesten Stand. `migrations[i]` hebt die Datenbank von Version `i` auf `i + 1`;
   * jede Migration läuft samt neuer `user_version` in einer eigenen Transaktion.
   * `label` benennt die Datenbank in der Fehlermeldung, wenn sie neuer ist als dieser Server.
   */
  protected constructor(
    protected readonly db: DatabaseSync,
    label: string,
    migrations: readonly string[],
  ) {
    const version = (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
    if (version > migrations.length) throw new Error(`${label} ist neuer als dieser Server (Version ${version})`);
    for (let next = version; next < migrations.length; next++) {
      this.transaction(() => db.exec(`${migrations[next]}\nPRAGMA user_version = ${next + 1};`));
    }
  }

  close(): void {
    this.db.close();
  }

  /** Führt `work` in einer Transaktion aus; bei einem Fehler wird alles zurückgenommen. */
  protected transaction<T>(work: () => T): T {
    this.db.exec('BEGIN');
    try {
      const result = work();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
}
