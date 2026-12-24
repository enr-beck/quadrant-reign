/**
 * Gemeinsame Grundlage der SQLite-Stores (Konten, Chat, Feedback, Protokoll, Seasons):
 * Datenbank öffnen, Schema-Migrationen über `PRAGMA user_version`, Transaktionen und Schließen.
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** So lange wartet ein Zugriff höchstens, solange ein anderer Prozess in dieselbe Datenbank schreibt (Phase 153) */
export const SQLITE_BUSY_TIMEOUT_MS = 2000;

export interface OpenDatabaseOptions {
  /** `PRAGMA foreign_keys = ON` ausdrücklich setzen (node:sqlite schaltet sie zwar schon ein, die Kontendatenbank verlässt sich aber darauf) */
  foreignKeys?: boolean;
}

/** Öffnet (oder erzeugt) eine Datenbank samt Ordner; `:memory:` für Tests, sonst im WAL-Modus. */
export function openDatabase(file: string, options: OpenDatabaseOptions = {}): DatabaseSync {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  if (options.foreignKeys) db.exec('PRAGMA foreign_keys = ON;');
  if (file !== ':memory:') {
    // Phase 153: Mehrere Welten (Prozesse) teilen sich die Kontendatenbank. Schreibt gerade ein anderer Prozess,
    // kurz warten statt sofort mit SQLITE_BUSY abzubrechen (Schreibvorgänge dort dauern nur Millisekunden).
    db.exec(`PRAGMA busy_timeout = ${SQLITE_BUSY_TIMEOUT_MS};`);
    db.exec('PRAGMA journal_mode = WAL;');
  }
  return db;
}

export abstract class SqliteStore {
  /**
   * Bringt das Schema auf den neuesten Stand. `migrations[i]` hebt die Datenbank von Version `i` auf `i + 1`;
   * jede Migration läuft samt neuer `user_version` in einer eigenen Transaktion.
   * `label` benennt die Datenbank in der Fehlermeldung, wenn sie neuer ist als dieser Server.
   *
   * `shared` (Phase 165): Alle Welten teilen sich die Datei, und jede darf ihre eigene Version haben. Ein älterer Server
   * arbeitet deshalb mit einem neueren Schema weiter, statt den Start zu verweigern. Dafür dürfen Migrationen dieser
   * Datenbanken nur ergänzen: neue Tabellen oder Spalten mit Vorgabewert, nichts umbenennen, entfernen oder umdeuten.
   */
  protected constructor(
    protected readonly db: DatabaseSync,
    label: string,
    migrations: readonly string[],
    { shared = false }: { shared?: boolean } = {},
  ) {
    const version = (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
    if (version > migrations.length && !shared) throw new Error(`${label} ist neuer als dieser Server (Version ${version})`);
    for (let next = version; next < migrations.length; next++) {
      this.transaction(() => db.exec(`${migrations[next]}\nPRAGMA user_version = ${next + 1};`));
    }
  }

  close(): void {
    this.db.close();
  }

  /** Führt `work` in einer Transaktion aus; bei einem Fehler wird alles zurückgenommen. */
  protected transaction<T>(work: () => T): T {
    // IMMEDIATE: Schreibsperre gleich zu Beginn, damit busy_timeout greift, wenn ein anderer Prozess schreibt (Phase 153)
    this.db.exec('BEGIN IMMEDIATE');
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
