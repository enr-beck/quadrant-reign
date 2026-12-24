import { afterEach, describe, expect, it } from 'vitest';
import { request } from 'node:http';
import { closeAll, connect, room, server, start } from './helpers';

// Spielserver: Eine Ausnahme beendet den Prozess nicht, sie steht im Log und der Client bekommt eine Antwort (Phase 166)
afterEach(closeAll);

const broken = (): never => {
  throw new Error('kaputt');
};

function health(port: number): Promise<{ status: number; body: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    request({ host: '127.0.0.1', port, path: '/health' }, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += String(chunk)));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode ?? 0, body: JSON.parse(body) as Record<string, unknown> });
        } catch (error) {
          reject(error as Error);
        }
      });
    })
      .on('error', reject)
      .end();
  });
}

describe('Ausnahmen im laufenden Server', () => {
  it('im Handler: Antwort SERVER_ERROR, Eintrag im Log, die Verbindung bleibt nutzbar', async () => {
    const lines: string[] = [];
    await start(60_000, {}, { log: (line) => lines.push(line) });
    const c = await connect();
    await c.join('Test');
    const original = room.snapshot;
    room.snapshot = broken;
    const error = c.next('ERROR');
    c.send({ type: 'SEASONS_INFO_QUERY', requestId: 1 });
    // mit der Nummer der Anfrage, damit das wartende Formular wieder frei wird (Phase 167)
    expect(await error).toEqual({ type: 'ERROR', code: 'SERVER_ERROR', requestId: 1 });
    expect(lines.some((l) => l.includes('SEASONS_INFO_QUERY') && l.includes('kaputt'))).toBe(true);
    room.snapshot = original;
    const info = c.next('SEASONS_INFO');
    c.send({ type: 'SEASONS_INFO_QUERY', requestId: 2 });
    expect((await info).requestId).toBe(2);
  });

  it('im asynchronen Handler (Anmeldung): Antwort SERVER_ERROR, danach klappt die Anmeldung', async () => {
    const lines: string[] = [];
    await start(60_000, {}, { log: (line) => lines.push(line) });
    const c = await connect();
    const original = room.accountEmpire;
    room.accountEmpire = broken;
    await expect(c.auth('Tester')).rejects.toThrow('SERVER_ERROR');
    expect(lines.some((l) => l.includes('AUTH') && l.includes('kaputt'))).toBe(true);
    room.accountEmpire = original;
    const again = await connect();
    expect((await again.auth('Tester', undefined, 'login')).username).toBe('Tester');
  });

  it('beim Speichern: Beitritt, Aktion und Tick laufen weiter', async () => {
    const lines: string[] = [];
    await start(60_000, {}, { onChange: broken, log: (line) => lines.push(line) });
    const c = await connect();
    const { playerId } = await c.join('Test');
    const result = c.next('ACTION_RESULT');
    c.send({ type: 'ACTION', requestId: 5, action: { type: 'ANNEX_QUADRANTS', empireId: playerId, count: 1 } });
    expect((await result).requestId).toBe(5);
    const update = c.next('TICK_UPDATE');
    server!.tickNow();
    expect((await update).view.tick).toBe(1);
    expect(lines.some((l) => l.includes('kaputt'))).toBe(true);
  });

  it('bei der Sicht eines Spielers: Die anderen bekommen ihre trotzdem', async () => {
    await start(60_000);
    const a = await connect();
    const { playerId } = await a.join('Erster');
    const b = await connect();
    await b.join('Zweiter', 'collective');
    const view = room.view.bind(room);
    room.view = (id) => (id === playerId ? broken() : view(id));
    const update = b.next('TICK_UPDATE');
    server!.tickNow();
    expect((await update).view.tick).toBe(1);
  });

  it('im Zeitgeber (Season-Ende): Der Server versucht es erneut', async () => {
    const lines: string[] = [];
    await start(60_000, {}, { seasonEndAt: Date.now() + 50, timerRetryMs: 50, log: (line) => lines.push(line) });
    const match = room.matchId;
    const end = room.end.bind(room);
    let calls = 0;
    room.end = (at, winner) => (++calls < 3 ? broken() : end(at, winner));
    await expect.poll(() => room.matchId, { timeout: 3000 }).not.toBe(match);
    expect(calls).toBe(3);
    expect(lines.filter((l) => l.includes('kaputt'))).toHaveLength(2);
  });

  it('/health meldet andauernde Fehler beim Speichern mit 503', async () => {
    const saveFailure = { since: 7, attempts: 3, code: 'ENOSPC' };
    let failing = true;
    const s = await start(60_000, {}, { healthDetails: () => ({ lastSave: null, saveFailure: failing ? saveFailure : null, lastBackup: null }) });
    expect(await health(s.port)).toMatchObject({ status: 503, body: { status: 'save-failed', saveFailure } });
    failing = false;
    expect(await health(s.port)).toMatchObject({ status: 200, body: { status: 'ok', saveFailure: null } });
  });
});
