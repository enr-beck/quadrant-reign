import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { acquireLock, describeHolder, lockFileFor, processAlive, readLock, type LockHolder } from '../src/lock';

const dirs: string[] = [];
function lockFile(): string {
  const dir = mkdtempSync(join(tmpdir(), 'qr-lock-'));
  dirs.push(dir);
  return lockFileFor(join(dir, 'game.json'));
}
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const server: LockHolder = { pid: 1001, role: 'server', startedAt: Date.UTC(2026, 11, 7, 10), port: 8787 };
const restore: LockHolder = { pid: 2002, role: 'restore', startedAt: Date.UTC(2026, 11, 7, 11) };
const allAlive = () => true;

describe('Sperrdatei', () => {
  it('liegt neben dem Spielstand', () => {
    expect(lockFileFor('/srv/qr/game.json')).toBe('/srv/qr/game.json.lock');
  });

  it('zweiter Prozess bekommt die Sperre nicht, solange der erste läuft', () => {
    const file = lockFile();
    const first = acquireLock(file, server, allAlive);
    expect(first.ok).toBe(true);
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(server);
    expect(readLock(file, allAlive)).toEqual(server);

    const second = acquireLock(file, restore, allAlive);
    expect(second).toEqual({ ok: false, holder: server });

    if (first.ok) first.release();
    expect(existsSync(file)).toBe(false);
    expect(readLock(file, allAlive)).toBeNull();
    const third = acquireLock(file, restore, allAlive);
    expect(third.ok).toBe(true);
  });

  it('verwaiste Sperre (Prozess beendet) wird ersetzt', () => {
    const file = lockFile();
    writeFileSync(file, JSON.stringify(server));
    const alive = (pid: number) => pid !== server.pid;
    expect(readLock(file, alive)).toBeNull();
    const result = acquireLock(file, restore, alive);
    expect(result.ok).toBe(true);
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(restore);
  });

  it('unlesbare Sperrdatei zählt als frei', () => {
    const file = lockFile();
    writeFileSync(file, '{kaputt');
    expect(readLock(file, allAlive)).toBeNull();
    expect(acquireLock(file, server, allAlive).ok).toBe(true);
  });

  it('release entfernt keine fremde Sperre', () => {
    const file = lockFile();
    const own = acquireLock(file, server, allAlive);
    if (!own.ok) throw new Error('lock');
    // z. B. von Hand gelöscht und von einem anderen Prozess neu angelegt
    writeFileSync(file, JSON.stringify(restore));
    own.release();
    expect(readLock(file, allAlive)).toEqual(restore);
  });

  it('erkennt den eigenen Prozess als laufend', () => {
    expect(processAlive(process.pid)).toBe(true);
  });

  it('Beschreibung für Meldungen', () => {
    expect(describeHolder(server)).toBe('Server (PID 1001, Port 8787) seit 2026-12-07T10:00:00.000Z');
    expect(describeHolder(restore)).toBe('Wiederherstellung (PID 2002) seit 2026-12-07T11:00:00.000Z');
  });
});
