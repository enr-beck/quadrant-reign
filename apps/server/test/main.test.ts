import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// Der echte Startpunkt main.ts als eigener Prozess (Phase 166): Speicherfehler im Betrieb
let dir: string;
let dataFile: string;
const children: ChildProcess[] = [];

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'qr-main-'));
  dataFile = join(dir, 'game.json');
});
afterEach(async () => {
  for (const child of children.splice(0)) {
    if (child.exitCode !== null || child.signalCode !== null) continue;
    const exited = new Promise((done) => child.once('exit', done));
    child.kill('SIGKILL');
    await exited;
  }
  rmSync(dir, { recursive: true, force: true });
});

const freePort = () =>
  new Promise<number>((done, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => done(port));
    });
  });

async function launch(env: Record<string, string> = {}) {
  const port = await freePort();
  const file = (name: string) => join(dir, name);
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/main.ts'], {
    cwd: resolve(import.meta.dirname, '..'),
    env: {
      PATH: process.env.PATH,
      HOST: '127.0.0.1', PORT: String(port), DATA_FILE: dataFile, TICK_SECONDS: '3600', TEST_TICK_ENDPOINT: 'true', AI_OPPONENTS: '1', AI_PER_RACE: '0',
      CHAT_FILE: file('chat.db'), ACCOUNTS_FILE: file('accounts.db'), FEEDBACK_FILE: file('feedback.db'), HOSTILITY_FILE: file('hostility.db'),
      SEASONS_FILE: file('seasons.db'), SETTINGS_FILE: file('settings.json'), PUSH_ENABLED: 'false', BACKUP_INTERVAL_MINUTES: '0',
      ...env,
    },
  });
  children.push(child);
  let output = '';
  child.stdout.on('data', (chunk) => (output += String(chunk)));
  child.stderr.on('data', (chunk) => (output += String(chunk)));
  const exit = new Promise<number | null>((done) => child.once('exit', (code) => done(code)));
  const http = async (path: string, method = 'GET') => {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { method });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };
  return { child, exit, http, output: () => output, started: () => expect.poll(() => output, { timeout: 20_000, interval: 50 }).toContain('Spielserver') };
}

const savedTick = () => (JSON.parse(readFileSync(dataFile, 'utf8')) as { state: { tick: number } }).state.tick;

describe('main.ts', () => {
  it('läuft bei einem Fehler beim Speichern weiter, meldet ihn und speichert, sobald es wieder geht', { timeout: 40_000 }, async () => {
    const s = await launch();
    await s.started();
    // ein Ordner an der Stelle der temporären Datei: Schreiben schlägt fehl
    mkdirSync(`${dataFile}.tmp`);
    expect(await s.http('/test/tick', 'POST')).toMatchObject({ status: 200, body: { tick: 1 } });
    expect(await s.http('/test/tick', 'POST')).toMatchObject({ status: 200, body: { tick: 2 } });
    expect(await s.http('/health')).toMatchObject({ status: 503, body: { status: 'save-failed', tick: 2, saveFailure: { attempts: 2, code: 'EISDIR' } } });
    expect(savedTick()).toBe(0);
    rmdirSync(`${dataFile}.tmp`);
    // ohne weitere Änderung: der Server versucht es von selbst erneut
    await expect.poll(savedTick, { timeout: 15_000, interval: 200 }).toBe(2);
    expect(await s.http('/health')).toMatchObject({ status: 200, body: { status: 'ok', saveFailure: null } });
    s.child.kill('SIGTERM');
    expect(await s.exit).toBe(0);
  });
});
