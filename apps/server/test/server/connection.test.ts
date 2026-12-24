import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { appendHistory, CLOSE_CODE_REPLACED, PROTOCOL_VERSION } from '@quadrant-reign/game-core';
import { CLOSE_CODE_POLICY, MAX_MESSAGE_BYTES } from '../../src/server';
import { Client, PASSWORD, upgradeStatus, room, clients, saves, start, connect, closeAll } from './helpers';

// Spielserver: Verbindung, Beitritt, Ticks und Schutzmaßnahmen
afterEach(closeAll);

describe('Spielserver über WebSocket', () => {
  it('Beitritt liefert Spielersicht, Token und Tick-Takt', async () => {
    const s = await start(30_000);
    const a = await connect();
    const welcome = await a.join('Alpha', 'drakonid');
    expect(welcome.playerId).toBe('empire-04');
    // Konto-Imperium: kein Token, stattdessen der Benutzername
    expect(welcome).not.toHaveProperty('token');
    expect(welcome.username).toBe('Alpha');
    expect(welcome.view.self.name).toBe('Alpha');
    expect(welcome.view.empires['empire-01']).not.toHaveProperty('resources');
    expect(welcome.tickIntervalMs).toBe(30_000);
    expect(welcome.msUntilNextTick).toBeGreaterThan(29_000);
    expect(welcome.msUntilNextTick).toBeLessThanOrEqual(30_000);
    void s;
    expect(saves).toBe(1);
  });

  it('neue Spieler erscheinen bei den anderen; Aktionen werden geprüft und verteilt', async () => {
    await start();
    const a = await connect();
    const b = await connect();
    const wa = await a.join('Alpha');
    const update = a.next('STATE_UPDATE');
    const wb = await b.join('Beta');
    expect((await update).view.empires[wb.playerId]?.name).toBe('Beta');

    // Gültige Aktion: Ergebnis und neue Sicht an den Absender, an andere nur bei Änderungen für sie (Phase 167)
    const result = a.next('ACTION_RESULT');
    const updA = a.next('STATE_UPDATE');
    a.send({ type: 'ACTION', requestId: 7, action: { type: 'BUILD', empireId: wb.playerId, building: 'dock', count: 1 } });
    expect(await result).toEqual({ type: 'ACTION_RESULT', requestId: 7, result: { ok: true } });
    expect((await updA).view.self.buildQueue).toHaveLength(1);
    // Die fremde empireId in der Nachricht wurde ignoriert: Beta hat keinen Auftrag
    expect(room.view(wb.playerId).self.buildQueue).toHaveLength(0);
    await sleep(100);
    expect(b.messages.some((m) => m.type === 'STATE_UPDATE')).toBe(false);
    expect(wa.view.self.buildQueue).toHaveLength(0);

    // Ungültige Aktion: nur Ergebnis, kein Update
    const rejected = a.next('ACTION_RESULT');
    a.send({ type: 'ACTION', requestId: 8, action: { type: 'BUILD', empireId: 'x', building: 'dock', count: 99_999 } });
    expect((await rejected).result).toEqual({ ok: false, reason: 'NO_FREE_QUADRANTS' });
  });

  it('Verlauf: Mit keepsHistory kommt je Tick nur der neue Messpunkt, ohne wie bisher alles (Phase 167)', async () => {
    const running = await start();
    const [a, b] = [await connect(), await connect()];
    await a.auth('Alpha');
    const welcome = a.next('WELCOME');
    a.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'Alpha', race: 'terran', keepsHistory: true });
    const { playerId, view } = await welcome;
    const wb = await b.join('Beta');
    let history = view.self.history;
    for (let i = 0; i < 3; i++) {
      const [ta, tb] = [a.next('TICK_UPDATE'), b.next('TICK_UPDATE')];
      running.tickNow();
      const tick = await ta;
      expect(tick.historyTail).toBe(true);
      expect(tick.view.self.history).toHaveLength(1);
      history = appendHistory(history, tick.view.self.history);
      expect((await tb).view.self.history).toEqual(room.view(wb.playerId).self.history);
    }
    expect(history).toEqual(room.view(playerId).self.history);
  });

  it('Notizen (Phase 121): am Imperium gespeichert, nur in der eigenen Sicht, zu lange abgelehnt', async () => {
    await start();
    const a = await connect();
    const b = await connect();
    const wa = await a.join('Alpha');
    const joined = a.next('STATE_UPDATE');
    const wb = await b.join('Beta');
    await joined;
    const result = a.next('ACTION_RESULT');
    const updA = a.next('STATE_UPDATE');
    a.send({ type: 'ACTION', requestId: 1, action: { type: 'SET_NOTES', empireId: wa.playerId, text: 'Geheimplan Nord' } });
    expect((await result).result).toEqual({ ok: true });
    expect((await updA).view.self.notes).toBe('Geheimplan Nord');
    await sleep(100);
    expect(JSON.stringify([room.view(wb.playerId), b.messages])).not.toContain('Geheimplan Nord');
    const rejected = a.next('ACTION_RESULT');
    a.send({ type: 'ACTION', requestId: 2, action: { type: 'SET_NOTES', empireId: wa.playerId, text: 'x'.repeat(2001) } });
    expect((await rejected).result).toEqual({ ok: false, reason: 'NOTES_TOO_LONG' });
  });

  it('Anordnung der Kommandozentrale (Phase 122): am Imperium gespeichert, nur in der eigenen Sicht, ungültige abgelehnt', async () => {
    await start();
    const a = await connect();
    const b = await connect();
    const wa = await a.join('Alpha');
    const joined = a.next('STATE_UPDATE');
    const wb = await b.join('Beta');
    await joined;
    const result = a.next('ACTION_RESULT');
    const updA = a.next('STATE_UPDATE');
    const layout = [{ id: 'recent', span: 2, collapsed: true, options: { count: 20 } }];
    a.send({ type: 'ACTION', requestId: 1, action: { type: 'SET_OVERVIEW_LAYOUT', empireId: wa.playerId, layout } });
    expect((await result).result).toEqual({ ok: true });
    expect((await updA).view.self.overviewLayout).toEqual({ version: 3, panels: layout });
    await sleep(100);
    expect(JSON.stringify([room.view(wb.playerId), b.messages])).not.toContain('overviewLayout');
    const rejected = a.next('ACTION_RESULT');
    a.send({ type: 'ACTION', requestId: 2, action: { type: 'SET_OVERVIEW_LAYOUT', empireId: wa.playerId, layout: [{ id: 'recent', span: 9 }] } });
    expect((await rejected).result).toEqual({ ok: false, reason: 'OVERVIEW_LAYOUT_INVALID' });
  });

  it('Allianz (Phase 91): Beitritt liefert den Verlauf des Allianz-Kanals, Nachrichten nur an Mitglieder', async () => {
    await start();
    const a = await connect();
    const b = await connect();
    const c = await connect();
    const wa = await a.join('Alpha');
    const wb = await b.join('Beta');
    await c.join('Gamma');
    const act = async (client: Client, requestId: number, action: Record<string, unknown>) => {
      const result = client.next('ACTION_RESULT');
      client.send({ type: 'ACTION', requestId, action });
      expect((await result).result).toEqual({ ok: true });
    };
    await act(a, 1, { type: 'ALLIANCE_FOUND', empireId: wa.playerId, name: 'Sternenbund', tag: 'SB' });
    const own = a.next('CHAT_MESSAGE');
    a.send({ type: 'CHAT_SEND', channel: 'alliance:1', text: 'Willkommen' });
    expect((await own).message.text).toBe('Willkommen');
    await act(a, 2, { type: 'ALLIANCE_INVITE', empireId: wa.playerId, targetId: wb.playerId });
    const history = b.next('CHAT_HISTORY');
    await act(b, 3, { type: 'ALLIANCE_ACCEPT', empireId: wb.playerId, allianceId: 1 });
    const h = await history;
    expect(h.channel).toBe('alliance:1');
    expect(h.messages.map((m) => m.text)).toEqual(['Willkommen']);
    const error = c.next('ERROR');
    c.send({ type: 'CHAT_SEND', channel: 'alliance:1', text: 'Darf ich?' });
    expect((await error).code).toBe('NOT_IN_CHANNEL');
  });

  it('Tick schickt jedem Spieler seine Sicht und den nächsten Tick-Zeitpunkt', async () => {
    const s = await start();
    const a = await connect();
    const w = await a.join('Alpha');
    const tick = a.next('TICK_UPDATE');
    s.tickNow();
    const msg = await tick;
    expect(msg.view.tick).toBe(w.view.tick + 1);
    expect(msg.view.self.resources.credits).toBeGreaterThan(w.view.self.resources.credits);
    expect(msg.msUntilNextTick).toBe(60_000);
  });

  it('tickt selbstständig im eingestellten Takt', async () => {
    await start(50);
    const a = await connect();
    await a.join('Alpha');
    const first = await a.next('TICK_UPDATE');
    const second = await a.next('TICK_UPDATE');
    expect(second.view.tick).toBe(first.view.tick + 1);
  });

  it('Wiederverbinden mit Sitzung übernimmt das Imperium und meldet die alte Verbindung ab', async () => {
    await start();
    const a = await connect();
    const w = await a.join('Alpha');
    const closed = new Promise<number>((resolve) => a.socket.once('close', (code) => resolve(code)));

    const again = await connect();
    const ok = await again.resume(a.session!);
    expect(ok).toMatchObject({ username: 'Alpha', session: a.session, empireId: w.playerId, empireName: 'Alpha' });
    const w2 = await again.joinOnly('', 'terran');
    expect(w2.playerId).toBe(w.playerId);
    expect(w2.view.self.name).toBe('Alpha');
    expect(await closed).toBe(CLOSE_CODE_REPLACED);
  });

  it('Imperien ohne Konto (Altbestand) verbinden weiter mit Token', async () => {
    await start();
    const legacy = room.join('Altreich', 'nyxari');
    if (!legacy.ok) throw new Error('join');
    const c = await connect();
    const w = await c.joinOnly('egal', 'terran', legacy.token);
    expect(w).toMatchObject({ playerId: legacy.empireId, token: legacy.token, username: null });
  });

  it('meldet Protokollfehler', async () => {
    await start();
    const c = await connect();

    let err = c.next('ERROR');
    c.send('kein json');
    expect((await err).code).toBe('INVALID_MESSAGE');

    err = c.next('ERROR');
    c.send({ type: 'ACTION', requestId: 1, action: { type: 'BUILD', empireId: 'x', building: 'dock', count: 1 } });
    expect((await err).code).toBe('NOT_JOINED');

    err = c.next('ERROR');
    c.send({ type: 'JOIN', protocol: PROTOCOL_VERSION + 1, name: 'A', race: 'terran' });
    expect((await err).code).toBe('PROTOCOL_MISMATCH');

    err = c.next('ERROR');
    c.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'A', race: 'terran', token: 'falsch' });
    expect((await err).code).toBe('UNKNOWN_TOKEN');

    err = c.next('ERROR');
    c.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'A', race: 'terran' });
    expect((await err).code).toBe('ACCOUNT_REQUIRED');

    err = c.next('ERROR');
    c.send({ type: 'AUTH', protocol: PROTOCOL_VERSION + 1, mode: 'register', username: 'Alpha', password: PASSWORD });
    expect((await err).code).toBe('PROTOCOL_MISMATCH');

    await c.join('A');
    err = c.next('ERROR');
    c.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'A', race: 'terran' });
    expect((await err).code).toBe('ALREADY_JOINED');
    err = c.next('ERROR');
    c.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'login', username: 'A__', password: PASSWORD });
    expect((await err).code).toBe('ALREADY_AUTHENTICATED');
  });

  it('trennt Clients mit übergroßen Nachrichten', async () => {
    await start();
    const c = await connect();
    const closed = new Promise<number>((resolve) => c.socket.once('close', (code) => resolve(code)));
    c.send('x'.repeat(MAX_MESSAGE_BYTES + 1));
    expect(await closed).toBe(1009);
  });
});

describe('Schutzmaßnahmen', () => {
  it('lehnt fremde Origins ab und erlaubt lokale sowie Clients ohne Origin', async () => {
    const s = await start();
    expect(await upgradeStatus(s.port, { origin: 'https://evil.example' })).toBe(403);
    expect(await upgradeStatus(s.port, { origin: 'http://localhost:5173' })).toBe(101);
    expect(await upgradeStatus(s.port)).toBe(101);
  });

  it('erlaubt konfigurierte Origins', async () => {
    const s = await start(60_000, { allowedOrigins: ['https://game.example'] });
    expect(await upgradeStatus(s.port, { origin: 'https://game.example' })).toBe(101);
    expect(await upgradeStatus(s.port, { origin: 'http://localhost:5173' })).toBe(403);
  });

  it('begrenzt Verbindungen pro IP und gesamt', async () => {
    let s = await start(60_000, { maxConnectionsPerIp: 2 });
    const a = await connect();
    await connect();
    expect(await upgradeStatus(s.port)).toBe(429);
    a.close();
    await a.closed();
    expect(await upgradeStatus(s.port)).toBe(101);
    for (const c of clients.splice(0)) c.close();
    await s.close();

    s = await start(60_000, { maxConnections: 1 });
    await connect();
    expect(await upgradeStatus(s.port)).toBe(503);
  });

  it('nutzt X-Forwarded-For nur mit TRUST_PROXY', async () => {
    let s = await start(60_000, { maxConnectionsPerIp: 1 });
    await connect({ headers: { 'X-Forwarded-For': '203.0.113.1' } });
    expect(await upgradeStatus(s.port, { headers: { 'X-Forwarded-For': '203.0.113.2' } })).toBe(429);
    for (const c of clients.splice(0)) c.close();
    await s.close();

    s = await start(60_000, { maxConnectionsPerIp: 1, trustProxy: true });
    await connect({ headers: { 'X-Forwarded-For': '203.0.113.1' } });
    expect(await upgradeStatus(s.port, { headers: { 'X-Forwarded-For': '203.0.113.2' } })).toBe(101);
    expect(await upgradeStatus(s.port, { headers: { 'X-Forwarded-For': '203.0.113.1' } })).toBe(429);
  });

  it('verwirft zu viele Nachrichten und trennt bei anhaltender Flut', async () => {
    await start(60_000, { messagesPerSecond: 1, messageBurst: 3 });
    const c = await connect();
    const errors = () => c.messages.flatMap((m) => (m.type === 'ERROR' ? [m.code] : []));
    for (let i = 0; i < 4; i++) c.send('kein json');
    await c.next('ERROR'); // RATE_LIMITED kommt nach den drei INVALID_MESSAGE
    await new Promise((r) => setTimeout(r, 50));
    expect(errors()).toEqual(['INVALID_MESSAGE', 'INVALID_MESSAGE', 'INVALID_MESSAGE', 'RATE_LIMITED']);
    for (let i = 0; i < 10; i++) c.send('kein json');
    expect(await c.closed()).toBe(CLOSE_CODE_POLICY);
    expect(errors().filter((e) => e === 'RATE_LIMITED')).toHaveLength(1);
  });

  it('begrenzt neue Imperien pro IP, Wiederverbinden bleibt möglich', async () => {
    await start(60_000, { newEmpiresPerIpPerHour: 1 });
    const a = await connect();
    const w = await a.join('Alpha');
    const b = await connect();
    await b.auth('Beta');
    const err = b.next('ERROR');
    b.send({ type: 'JOIN', protocol: PROTOCOL_VERSION, name: 'Beta', race: 'terran' });
    expect((await err).code).toBe('TOO_MANY_EMPIRES');
    const c = await connect();
    await c.resume(a.session!);
    expect((await c.joinOnly('', 'terran')).playerId).toBe(w.playerId);
  });

  it('begrenzt fehlgeschlagene Anmeldungen und neue Konten pro IP', async () => {
    await start(60_000, { loginAttemptsPerIpPerHour: 2, accountsPerIpPerHour: 1 });
    const a = await connect();
    await a.auth('Alpha');
    const b = await connect();
    for (let i = 0; i < 2; i++) {
      const err = b.next('ERROR');
      b.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'login', username: 'Alpha', password: 'falsch1234' });
      expect((await err).code).toBe('BAD_CREDENTIALS');
    }
    let err = b.next('ERROR');
    b.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'login', username: 'Alpha', password: PASSWORD });
    expect((await err).code).toBe('AUTH_RATE_LIMITED');
    err = b.next('ERROR');
    b.send({ type: 'AUTH', protocol: PROTOCOL_VERSION, mode: 'register', username: 'Beta', password: PASSWORD });
    expect((await err).code).toBe('AUTH_RATE_LIMITED');
  });

  it('trennt Verbindungen, die nicht rechtzeitig beitreten', async () => {
    // Die Frist zählt ab dem Verbinden: jede Verbindung meldet sich sofort an, mit Reserve für langsame Rechner
    await start(60_000, { joinTimeoutMs: 1000 });
    const joined = await connect();
    await joined.join('Alpha');
    // Angemeldete Verbindungen dürfen sich mit dem Beitritt Zeit lassen (Imperium gründen)
    const authenticated = await connect();
    await authenticated.auth('Beta');
    // Zuletzt verbunden: Läuft ihre Frist ab, ist die der beiden anderen schon vorbei
    const idle = await connect();
    expect(await idle.closed()).toBe(CLOSE_CODE_POLICY);
    await new Promise((r) => setTimeout(r, 100));
    expect(joined.closeCode).toBeNull();
    expect(authenticated.closeCode).toBeNull();
  });

  it('trennt Clients, die nicht auf Pings antworten', async () => {
    await start(60_000, { heartbeatMs: 40 });
    const silent = await connect({ autoPong: false });
    const healthy = await connect();
    expect(await silent.closed()).toBe(1006);
    await new Promise((r) => setTimeout(r, 120));
    expect(healthy.closeCode).toBeNull();
  });

  it('beantwortet normale HTTP-Anfragen mit 426', async () => {
    const s = await start();
    const status = await new Promise<number>((resolve, reject) => {
      request({ host: '127.0.0.1', port: s.port, path: '/' }, (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      })
        .on('error', reject)
        .end();
    });
    expect(status).toBe(426);
  });

  describe('Statusabfrage /health', () => {
    function get(port: number, path: string, method = 'GET'): Promise<{ status: number; headers: Record<string, unknown>; body: string }> {
      return new Promise((resolve, reject) => {
        request({ host: '127.0.0.1', port, path, method }, (res) => {
          let body = '';
          res.setEncoding('utf8');
          res.on('data', (chunk: string) => (body += chunk));
          res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }));
        })
          .on('error', reject)
          .end();
      });
    }

    it('meldet Version, Tick, Spieler, Speichern und Sicherung – ohne Namen', async () => {
      let t = 1_000_000;
      const s = await start(10_000, {}, {
        now: () => t,
        version: '0.29.0',
        healthDetails: () => ({ lastSave: { at: 5, ms: 4.2, bytes: 1234 }, saveFailure: null, lastBackup: { at: 6, ok: true, name: 'set', error: null } }),
      });
      const c = await connect();
      await c.join('Statusreich');
      t += 4_000;
      const res = await get(s.port, '/health?x=1');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/json; charset=utf-8');
      expect(res.headers['cache-control']).toBe('no-store');
      expect(JSON.parse(res.body)).toEqual({
        status: 'ok',
        version: '0.29.0',
        world: null,
        protocol: PROTOCOL_VERSION,
        tick: 0,
        tickSeconds: 10,
        lastTickSecondsAgo: 4,
        players: 1,
        connections: 1,
        uptimeSeconds: 4,
        lastSave: { at: 5, ms: 4.2, bytes: 1234 },
        saveFailure: null,
        lastBackup: { at: 6, ok: true, name: 'set', error: null },
      });
      expect(res.body).not.toContain('Statusreich');
      // HEAD: nur Kopfzeilen; andere Methoden und Pfade wie bisher
      const head = await get(s.port, '/health', 'HEAD');
      expect(head.status).toBe(200);
      expect(head.body).toBe('');
      expect((await get(s.port, '/health', 'POST')).status).toBe(426);
      expect((await get(s.port, '/healthz')).status).toBe(426);
    });

    it('POST /test/tick löst nur mit TEST_TICK_ENDPOINT sofort einen Tick aus (Browser-Tests)', async () => {
      const off = await start(60_000);
      expect((await get(off.port, '/test/tick', 'POST')).status).toBe(426);
      await off.close();
      const s = await start(60_000, {}, { testTickEndpoint: true });
      const before = room.state.tick;
      const res = await get(s.port, '/test/tick', 'POST');
      expect(res.status).toBe(200);
      expect(JSON.parse(res.body)).toEqual({ tick: before + 1 });
      expect(room.state.tick).toBe(before + 1);
      // nur POST, nur dieser Pfad
      expect((await get(s.port, '/test/tick')).status).toBe(426);
      expect((await get(s.port, '/test/ticks', 'POST')).status).toBe(426);
    });

    it('hängt der Tick, antwortet sie mit 503; ein Tick, der nur Fehler wirft, zählt nicht', async () => {
      let t = 1_000_000;
      const s = await start(10_000, {}, { now: () => t, healthStallTicks: 3 });
      t += 30_000;
      expect((await get(s.port, '/health')).status).toBe(200);
      t += 1;
      const stalled = await get(s.port, '/health');
      expect(stalled.status).toBe(503);
      expect(JSON.parse(stalled.body)).toMatchObject({ status: 'stalled', version: 'unknown', lastTickSecondsAgo: 30, lastSave: null, lastBackup: null });
      // erfolgreicher Tick: wieder in Ordnung
      s.tickNow();
      expect(JSON.parse((await get(s.port, '/health')).body)).toMatchObject({ status: 'ok', tick: 1, lastTickSecondsAgo: 0 });
      // kaputter Tick: der Server läuft weiter, die Statusabfrage merkt es
      room!.tick = () => {
        throw new Error('kaputt');
      };
      t += 31_000;
      s.tickNow();
      expect(JSON.parse((await get(s.port, '/health')).body)).toMatchObject({ status: 'stalled', tick: 1 });
    });

    it('vor der Eröffnung einer Welt ruhen die Ticks gewollt: kein „stalled“ (Phase 156)', async () => {
      let t = 1_000_000;
      const s = await start(10_000, {}, { now: () => t, healthStallTicks: 3 });
      room!.setOpening(t + 10_000_000);
      t += 5_000_000;
      const waiting = await get(s.port, '/health');
      expect(waiting.status).toBe(200);
      expect(JSON.parse(waiting.body)).toMatchObject({ status: 'ok', tick: 0, lastTickSecondsAgo: 5_000 });
      // geöffnet, aber es kommt kein Tick: wieder ein echter Alarm
      room!.restart(2, 3, t);
      expect(room!.opensAt).toBeNull();
      expect((await get(s.port, '/health')).status).toBe(503);
    });
  });

  it('läuft mit Zertifikat als wss://', async () => {
    const fixture = (name: string) => readFileSync(join(import.meta.dirname, '..', 'fixtures', name));
    const cert = fixture('test-cert.pem');
    const s = await start(60_000, {}, { tls: { cert, key: fixture('test-key.pem') } });
    const c = await Client.connect(s.port, { ca: cert }, 'wss');
    clients.push(c);
    expect((await c.join('Alpha')).view.self.name).toBe('Alpha');
  });

  it('protokolliert auffällige Anfragen zusammengefasst und ohne Inhalt (Phase 152)', async () => {
    const lines: string[] = [];
    await start(60_000, {}, { log: (line) => lines.push(line) });
    const suspicious = () => lines.filter((l) => l.startsWith('Auffällige Anfragen'));
    const a = await connect();
    await a.join('Alpha');
    const send = async (value: unknown, answer: 'ERROR' | 'ACTION_RESULT') => {
      const next = a.next(answer);
      a.send(value);
      return next;
    };
    await send('geheim{', 'ERROR');
    await send({ type: 'geheim\nGefälschte Zeile' }, 'ERROR');
    await send({ type: 'toString' }, 'ERROR');
    await send({ type: 'CHAT_SEND', text: 'geheim' }, 'ERROR');
    const action = { type: 'ACTION', requestId: 1, action: { type: 'BUILD', empireId: 'x', building: 'geheim', count: 1 } };
    expect(await send(action, 'ACTION_RESULT')).toMatchObject({ result: { ok: false, reason: 'UNKNOWN_BUILDING' } });
    // normale Ablehnung unter der Schwelle: kommt nicht ins Protokoll
    await send({ ...action, action: { ...action.action, building: 'dock', count: 99_999 } }, 'ACTION_RESULT');
    expect(suspicious()).toEqual([]);

    // Beim Beenden schreibt der Server auch das laufende Zeitfenster
    await closeAll();
    expect(suspicious()).toEqual([
      'Auffällige Anfragen von Konto Alpha (empire-04): 5 verdächtig (unbekannt INVALID_MESSAGE ×3, CHAT_SEND INVALID_MESSAGE ×1, BUILD UNKNOWN_BUILDING ×1)',
    ]);
    expect(lines.join('\n')).not.toContain('geheim');
  });
});
