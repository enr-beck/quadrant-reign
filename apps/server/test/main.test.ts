import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STATE_VERSION } from '@quadrant-reign/game-core';
import { GameRoom } from '../src/room';
import { runSeasonCommand } from '../src/seasonCli';
import { Client } from './server/helpers';

// Der echte Startpunkt main.ts als eigener Prozess (Phase 166): Speicherfehler im Betrieb, unlesbarer Spielstand beim Start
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
  return { child, port, exit, http, output: () => output, started: () => expect.poll(() => output, { timeout: 20_000, interval: 50 }).toContain('Spielserver') };
}

const savedTick = () => (JSON.parse(readFileSync(dataFile, 'utf8')) as { state: { tick: number } }).state.tick;

describe('main.ts', () => {
  it('beim normalen Beenden geht keine Aktion verloren, auch wenn sie noch nicht gespeichert war (Phase 167)', { timeout: 40_000 }, async () => {
    const running = await launch();
    await running.started();
    const player = await Client.connect(running.port);
    const { playerId } = await player.join('Alice');
    const act = async (requestId: number) => {
      const updated = player.next('STATE_UPDATE');
      player.send({ type: 'ACTION', requestId, action: { type: 'BUILD', empireId: playerId, building: 'dock', count: 1 } });
      await updated;
    };
    const queued = () => (JSON.parse(readFileSync(dataFile, 'utf8')) as { state: { empires: Record<string, { buildQueue: { count: number }[] }> } }).state.empires[playerId]!.buildQueue.reduce((sum, order) => sum + order.count, 0);
    for (let i = 1; i <= 3; i++) await act(i);
    // gebündelt: Die Datei enthält das neue Imperium, die Aktionen noch nicht
    expect(queued()).toBe(0);
    running.child.kill('SIGTERM');
    expect(await running.exit).toBe(0);
    expect(queued()).toBe(3);
  });

  it('nach dem Einspielen einer älteren Kontendatenbank bekommt ein neues Konto nie ein fremdes Imperium (Phase 167)', { timeout: 60_000 }, async () => {
    const first = await launch();
    await first.started();
    const alice = await Client.connect(first.port);
    const { playerId } = await alice.join('Alice');
    first.child.kill('SIGTERM');
    await first.exit;
    // Sicherung von vor Alices Anmeldung: Ihr Konto fehlt, ihr Imperium steht noch im Spielstand
    const saved = () => JSON.parse(readFileSync(dataFile, 'utf8')) as { state: { empires: Record<string, { isAI: boolean }> }; players: { empireId: string; accountId: number }[] };
    const { accountId } = saved().players[0]!;
    for (const suffix of ['', '-wal', '-shm']) rmSync(join(dir, `accounts.db${suffix}`), { force: true });

    const second = await launch();
    await second.started();
    expect(second.output()).toContain(`Imperien ohne Konto, bleiben unverändert stehen: ${playerId} (Konto #${accountId})`);
    const bob = await Client.connect(second.port);
    expect(await bob.auth('Bob')).toMatchObject({ empireId: null });
    expect((await bob.joinOnly('Bobs Reich')).playerId).not.toBe(playerId);
    second.child.kill('SIGTERM');
    await second.exit;
    // Alices Imperium steht weiter da und spielt nicht als KI; Bobs Konto hat eine eigene Nummer
    expect(saved().state.empires[playerId]!.isAI).toBe(false);
    expect(saved().players.map((p) => p.empireId)).toContain(playerId);
    expect(new Set(saved().players.map((p) => p.accountId)).size).toBe(2);
  });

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

  const snapshot = () => GameRoom.create(1, 1, { maxPlayers: 4, createToken: () => 't' }).snapshot();
  const cases: [string, () => string, string][] = [
    ['beschädigt', () => JSON.stringify(snapshot()).slice(0, 500), 'beschädigt'],
    ['leer', () => '', 'beschädigt'],
    ['aus einer neueren Version', () => JSON.stringify({ ...snapshot(), state: { ...snapshot().state, version: STATE_VERSION + 1 } }), `Version ${STATE_VERSION + 1}`],
  ];
  for (const [name, content, reason] of cases) {
    it(`startet nicht, wenn der Spielstand ${name} ist, nennt den Grund und lässt die Datei unverändert`, { timeout: 30_000 }, async () => {
      const text = content();
      writeFileSync(dataFile, text);
      const s = await launch();
      expect(await Promise.race([s.exit, s.started().then(() => 'gestartet')])).toBe(1);
      expect(s.output()).toContain('Start abgebrochen');
      expect(s.output()).toContain(reason);
      expect(s.output()).toContain(dataFile);
      expect(readFileSync(dataFile, 'utf8')).toBe(text);
      expect(readdirSync(dir).filter((f) => f.startsWith('game.json'))).toEqual(['game.json']);
    });
  }

  it('legt nach „season discard“ eine neue Partie an, der alte Stand bleibt daneben liegen', { timeout: 30_000 }, async () => {
    writeFileSync(dataFile, '{kaputt');
    const config = { dataFile, seasonsFile: join(dir, 'seasons.db'), tickSeconds: 3600, seasonSampleTicks: 100 };
    expect(runSeasonCommand(['discard'], config, 42, () => {}, () => {})).toBe(0);
    expect(existsSync(dataFile)).toBe(false);
    expect(readFileSync(`${dataFile}.42.bak`, 'utf8')).toBe('{kaputt');
    const s = await launch();
    await s.started();
    expect(savedTick()).toBe(0);
  });
});
