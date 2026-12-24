import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import { AccountStore } from '../src/accounts';
import { AchievementStore } from '../src/achievements';
import { PushStore } from '../src/push';
import { openDatabase, SQLITE_BUSY_TIMEOUT_MS, SqliteStore } from '../src/sqlite';

const MIGRATIONS = ['CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT NOT NULL);', 'ALTER TABLE items ADD COLUMN size INTEGER NOT NULL DEFAULT 0;'];

class TestStore extends SqliteStore {
  constructor(db: DatabaseSync, migrations: readonly string[] = MIGRATIONS) {
    super(db, 'Testdatenbank', migrations);
  }
  version(): number {
    return (this.db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
  }
  add(name: string): void {
    this.db.prepare('INSERT INTO items (name) VALUES (?)').run(name);
  }
  count(): number {
    return Number((this.db.prepare('SELECT COUNT(*) AS n FROM items').get() as { n: number }).n);
  }
  addAllOrNothing(names: string[]): void {
    this.transaction(() => {
      for (const name of names) {
        if (name === '') throw new Error('leer');
        this.add(name);
      }
    });
  }
}

let dir: string | null = null;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = null;
});

describe('SqliteStore', () => {
  it('migriert eine neue Datenbank auf die letzte Version', () => {
    const store = new TestStore(openDatabase(':memory:'));
    expect(store.version()).toBe(2);
    store.add('a');
    expect(store.count()).toBe(1);
    store.close();
  });

  it('führt nur die fehlenden Migrationen aus und lehnt neuere Datenbanken ab', () => {
    dir = mkdtempSync(join(tmpdir(), 'qr-sqlite-'));
    const file = join(dir, 'sub', 'test.db');
    const old = new TestStore(openDatabase(file), MIGRATIONS.slice(0, 1));
    expect(old.version()).toBe(1);
    old.add('alt');
    old.close();

    const current = new TestStore(openDatabase(file));
    expect(current.version()).toBe(2);
    expect(current.count()).toBe(1);
    current.close();

    // Die Datenbank selbst schließen: unter Windows lässt sich das Verzeichnis sonst nicht löschen (EPERM).
    const db = openDatabase(file);
    try {
      expect(() => new TestStore(db, MIGRATIONS.slice(0, 1))).toThrow('Testdatenbank ist neuer als dieser Server (Version 2)');
    } finally {
      db.close();
    }
  });

  it('gemeinsame Datenbanken: eine Welt mit älterer Version startet auch nach neueren Migrationen (Phase 165)', () => {
    dir = mkdtempSync(join(tmpdir(), 'qr-sqlite-'));
    const accountsFile = join(dir, 'accounts.db');
    const pushFile = join(dir, 'push.db');
    const achievementsFile = join(dir, 'achievements.db');
    AccountStore.open(accountsFile).close();
    PushStore.open(pushFile).close();
    AchievementStore.open(achievementsFile).close();
    // So hinterlässt sie ein neuerer Server: höhere Version, zusätzliche Tabelle und Spalte
    for (const [file, table] of [[accountsFile, 'accounts'], [pushFile, 'subscriptions'], [achievementsFile, 'earned']] as const) {
      const db = openDatabase(file);
      db.exec(`ALTER TABLE ${table} ADD COLUMN later TEXT NOT NULL DEFAULT ''; CREATE TABLE later (id INTEGER); PRAGMA user_version = 99;`);
      db.close();
    }

    const accounts = AccountStore.open(accountsFile);
    expect(accounts.create('Spieler', 'hash', 1)).toMatchObject({ username: 'Spieler' });
    expect(accounts.findByUsername('spieler')).toMatchObject({ passwordHash: 'hash' });
    accounts.close();
    const push = PushStore.open(pushFile);
    push.save({ endpoint: 'https://push.example/1', accountId: 1, sessionHash: 's', p256dh: 'p', auth: 'a', kinds: {}, createdAt: 1, updatedAt: 1 });
    expect(push.forAccount(1)).toHaveLength(1);
    push.close();
    const achievements = AchievementStore.open(achievementsFile);
    achievements.record([{ accountId: 1, best: { points: 10_000 }, tiers: [{ id: 'points', tier: 1 }] }], { at: 1, world: null, matchId: 'm' });
    expect(achievements.earned(1)).toHaveLength(1);
    achievements.close();
    // Die höhere Version bleibt stehen, sonst liefen die Migrationen des neueren Servers noch einmal
    const db = openDatabase(accountsFile);
    expect(db.prepare('PRAGMA user_version').get()).toEqual({ user_version: 99 });
    db.close();
  });

  it('zwei Prozesse (Verbindungen) teilen sich eine Datei: warten statt SQLITE_BUSY (Phase 153)', () => {
    dir = mkdtempSync(join(tmpdir(), 'qr-sqlite-'));
    const file = join(dir, 'shared.db');
    const a = new TestStore(openDatabase(file));
    const b = new TestStore(openDatabase(file));
    try {
      a.add('aus a');
      b.addAllOrNothing(['aus b']);
      expect(a.count()).toBe(2);
      expect(b.count()).toBe(2);
      const db = openDatabase(file);
      try {
        expect(db.prepare('PRAGMA busy_timeout').get()).toEqual({ timeout: SQLITE_BUSY_TIMEOUT_MS });
      } finally {
        db.close();
      }
    } finally {
      a.close();
      b.close();
    }
  });

  it('nimmt eine fehlgeschlagene Transaktion vollständig zurück', () => {
    const store = new TestStore(openDatabase(':memory:'));
    expect(() => store.addAllOrNothing(['a', '', 'b'])).toThrow('leer');
    expect(store.count()).toBe(0);
    store.addAllOrNothing(['a', 'b']);
    expect(store.count()).toBe(2);
  });

});
