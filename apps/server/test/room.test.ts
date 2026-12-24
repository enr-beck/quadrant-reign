import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AI_NAME_PARTS,
  allianceReportsChannel,
  CHAT_SYSTEM_EMPIRE,
  createInitialState,
  getBuildingCost,
  initialMarket,
  isValidEmblem,
  NEWBIE_PROTECTION_TICKS,
  parseSystemNotice,
  STATE_VERSION,
  type GameState,
  type SpyIntel,
  type RaceId,
} from '@quadrant-reign/game-core';
import { readConfig, DEFAULT_CONFIG } from '../src/config';
import { aiPlayers, checkSnapshot, GameRoom, SNAPSHOT_FORMAT, TICK_ENTROPY_KEEP, type RoomOptions } from '../src/room';
import { hashToken } from '../src/security';
import { loadSnapshot, saveSnapshot, setAsideSnapshot } from '../src/storage';

/** Konto-Verweis für Tests */
const account = (id: number, createdAt = id) => ({ id, createdAt });

/** Name beginnt mit einem Präfix der Rasse (Phase 76). */
const hasRacePrefix = (race: RaceId, name: string) => AI_NAME_PARTS[race].prefixes.some((p) => name.startsWith(p));

function options(maxPlayers = 4): RoomOptions {
  let n = 0;
  return { maxPlayers, createToken: () => `token-${++n}` };
}

function room(maxPlayers = 4): GameRoom {
  return GameRoom.create(42, 3, options(maxPlayers));
}

describe('GameRoom – Beitritt', () => {
  it('startet nur mit KI-Imperien', () => {
    const r = room();
    expect(Object.values(r.state.empires).every((e) => e.isAI)).toBe(true);
    expect(Object.keys(r.state.empires)).toHaveLength(3);
    expect(r.playerIds()).toEqual([]);
  });

  it('legt beim Beitritt ein neues Imperium mit Anfängerschutz ab dem aktuellen Tick an', () => {
    const r = room();
    for (let i = 0; i < 5; i++) r.tick();
    const join = r.join('  Liga  von Sol ', 'nyxari');
    expect(join).toEqual({ ok: true, empireId: 'empire-04', token: 'token-1', rejoined: false });
    const e = r.state.empires['empire-04']!;
    expect(e).toMatchObject({ name: 'Liga von Sol', race: 'nyxari', isAI: false });
    // Späteinsteiger: zusätzlich ein Viertel der vergangenen Ticks (5 → 1)
    expect(e.protectedUntilTick).toBe(5 + NEWBIE_PROTECTION_TICKS + 1);
  });

  it('übernimmt mit Token das bestehende Imperium (Name und Rasse werden ignoriert)', () => {
    const r = room();
    r.join('A', 'terran');
    expect(r.join('anderer Name', 'drakonid', 'token-1')).toEqual({
      ok: true,
      empireId: 'empire-04',
      token: 'token-1',
      rejoined: true,
    });
    expect(Object.keys(r.state.empires)).toHaveLength(4);
  });

  it('lehnt unbekannte Tokens, ungültige Namen/Rassen und volle Partien ab', () => {
    const r = room(1);
    expect(r.join('A', 'terran', 'falsch')).toEqual({ ok: false, code: 'UNKNOWN_TOKEN' });
    expect(r.join('   ', 'terran')).toEqual({ ok: false, code: 'INVALID_NAME' });
    expect(r.join('A', 'toString')).toEqual({ ok: false, code: 'INVALID_NAME' });
    expect(r.join('A', 'terran').ok).toBe(true);
    expect(r.join('B', 'terran')).toEqual({ ok: false, code: 'GAME_FULL' });
  });
});

describe('GameRoom – Aktionen und Ticks', () => {
  it('wendet gültige Aktionen an und setzt das Imperium aus der Verbindung ein', () => {
    const r = room();
    const { empireId } = r.join('A', 'terran') as { empireId: string };
    const before = r.state.empires['empire-01']!.resources.credits;
    // empireId in der Nachricht zeigt auf ein fremdes Imperium – der Server ignoriert sie
    const result = r.act(empireId, { type: 'BUILD', empireId: 'empire-01', building: 'spaceport', count: 1 });
    expect(result).toEqual({ ok: true });
    expect(r.state.empires[empireId]!.buildQueue).toHaveLength(1);
    expect(r.state.empires['empire-01']!.resources.credits).toBe(before);
    expect(r.state.empires[empireId]!.resources.credits).toBe(
      r.state.empires['empire-01']!.resources.credits - getBuildingCost(r.state.empires[empireId]!, 'spaceport', 1).credits,
    );
  });

  it('lehnt ungültige Aktionen ab, ohne den Stand zu ändern', () => {
    const r = room();
    const { empireId } = r.join('A', 'terran') as { empireId: string };
    const state = r.state;
    expect(r.act(empireId, { type: 'BUILD', empireId, building: 'spaceport', count: 10_000 })).toEqual({
      ok: false,
      reason: 'NO_FREE_QUADRANTS',
    });
    expect(r.state).toBe(state);
  });

  it('tick() lässt KI ziehen und erhöht den Tick', () => {
    const r = room();
    r.tick();
    expect(r.state.tick).toBe(1);
  });

  it('view() liefert die gefilterte Sicht des Spielers', () => {
    const r = room();
    const { empireId } = r.join('A', 'terran') as { empireId: string };
    const view = r.view(empireId);
    expect(view.playerId).toBe(empireId);
    expect(view.self.name).toBe('A');
    expect(view.empires['empire-01']).not.toHaveProperty('resources');
  });

  it('ist bei gleichem Seed und gleichen Eingaben (samt Zufall je Tick) reproduzierbar', () => {
    const run = () => {
      const r = GameRoom.create(42, 3, { ...options(), tickEntropy: () => 7 });
      const { empireId } = r.join('A', 'terran') as { empireId: string };
      for (let i = 0; i < 20; i++) {
        r.act(empireId, { type: 'BUILD', empireId, building: 'titaniumMine', count: 1 });
        r.tick();
      }
      return JSON.stringify(r.state);
    };
    expect(run()).toBe(run());
  });
});

describe('aiPlayers', () => {
  it('verteilt Rassen reihum und vergibt eindeutige Namen', () => {
    const players = aiPlayers(42, 12);
    expect(players.slice(0, 4).map((p) => p.race)).toEqual(['terran', 'drakonid', 'nyxari', 'collective']);
    expect(new Set(players.map((p) => p.name)).size).toBe(12);
    expect(players.every((p) => p.isAI)).toBe(true);
    // Zufällige Namen der Rasse (Phase 76), reproduzierbar aus dem Seed
    expect(players.every((p) => hasRacePrefix(p.race, p.name))).toBe(true);
    expect(aiPlayers(42, 12)).toEqual(players);
    expect(aiPlayers(43, 12).map((p) => p.name)).not.toEqual(players.map((p) => p.name));
  });
});

describe('GameRoom – KI je Rasse ergänzen', () => {
  const aiByRace = (r: GameRoom) => {
    const counts: Record<string, string[]> = {};
    for (const e of Object.values(r.state.empires)) if (e.isAI) (counts[e.race] ??= []).push(e.name);
    return counts;
  };

  it('ergänzt fehlende KI je Rasse mit freien Namen, als Späteinsteiger, ohne Spielerplätze zu belegen', () => {
    const r = room(1);
    for (let i = 0; i < 10; i++) r.tick();
    // Ein Mensch der Rasse zählt nicht als KI
    expect(r.join('Mensch', 'collective').ok).toBe(true);
    const added = r.ensureAiPerRace(2);
    // je Rasse auf 2 ergänzt (Kollektiv hat schon den Menschen, der nicht zählt), Namen frei und zur Rasse passend
    expect(added.map((a) => a.race)).toEqual(['terran', 'drakonid', 'nyxari', 'collective', 'collective', 'korund', 'korund', 'lumen', 'lumen', 'sylph', 'sylph', 'chitari', 'chitari', 'pyrarch', 'pyrarch', 'umbrite', 'umbrite']);
    expect(added.every((a) => hasRacePrefix(a.race, a.name))).toBe(true);
    const byRace = aiByRace(r);
    expect(Object.values(byRace).every((names) => names.length === 2)).toBe(true);
    const all = Object.values(r.state.empires).map((e) => e.name);
    expect(new Set(all).size).toBe(all.length);
    const newcomer = r.state.empires[added[0]!.empireId]!;
    expect(newcomer.protectedUntilTick).toBeGreaterThan(r.state.tick);
    expect(r.playerIds()).toHaveLength(1);
    // Die neuen KI-Imperien spielen mit
    expect(() => r.tick()).not.toThrow();
  });

  it('ändert nichts, wenn genug KI da ist; 0 ist aus', () => {
    const r = room();
    expect(r.ensureAiPerRace(0)).toEqual([]);
    expect(r.ensureAiPerRace(1)).toHaveLength(7); // alle Rassen außer den drei vorhandenen fehlten
    expect(r.ensureAiPerRace(1)).toEqual([]);
    expect(Object.keys(r.state.empires)).toHaveLength(10);
  });

  it('aiEmpireCount zählt Start-KIs und ergänzte KI-Imperien zusammen', () => {
    const r = room();
    expect(r.aiEmpireCount()).toBe(3);
    const added = r.ensureAiPerRace(5);
    expect(r.aiEmpireCount()).toBe(3 + added.length);
    expect(r.aiEmpireCount()).toBe(50);
  });

  it('bleibt nach Speichern und Laden erhalten', () => {
    const r = room();
    r.ensureAiPerRace(2);
    const loaded = GameRoom.fromSnapshot(JSON.parse(JSON.stringify(r.snapshot())), options());
    expect(Object.keys(loaded.state.empires)).toHaveLength(20);
    expect(loaded.ensureAiPerRace(2)).toEqual([]);
  });
});

describe('GameRoom – Kennung der Partie', () => {
  it('jede neue Partie bekommt eine eigene matchId; Speichern und Laden behalten sie', () => {
    const a = room();
    expect(a.matchId).toMatch(/^[0-9a-f-]{36}$/);
    expect(room().matchId).not.toBe(a.matchId);
    const checked = checkSnapshot(JSON.parse(JSON.stringify(a.snapshot())));
    expect(checked.ok && checked.snapshot.matchId).toBe(a.matchId);
    expect(GameRoom.fromSnapshot(a.snapshot(), options()).matchId).toBe(a.matchId);
  });

  it('Phase 88: neue Partie merkt sich ihren Start; alte Spielstände bekommen einen geschätzten', () => {
    const T = Date.UTC(2026, 11, 12, 10, 0, 0);
    const fresh = GameRoom.create(42, 3, { ...options(), now: () => T });
    expect(fresh.startedAt).toBe(T);
    const checked = checkSnapshot(JSON.parse(JSON.stringify(fresh.snapshot())));
    expect(checked.ok && checked.snapshot.startedAt).toBe(T);
    expect(GameRoom.fromSnapshot(fresh.snapshot(), { ...options(), now: () => T + 999_999 }).startedAt).toBe(T);

    // ohne startedAt: jetzt − Tick × Tickdauer
    for (let i = 0; i < 5; i++) fresh.tick();
    const { startedAt: _gone, ...legacy } = fresh.snapshot();
    const legacyChecked = checkSnapshot(JSON.parse(JSON.stringify(legacy)));
    expect(legacyChecked.ok).toBe(true);
    if (!legacyChecked.ok) return;
    expect(legacyChecked.snapshot).not.toHaveProperty('startedAt');
    const loaded = GameRoom.fromSnapshot(legacyChecked.snapshot, { ...options(), now: () => T + 3_600_000, tickSeconds: 60 });
    expect(loaded.startedAt).toBe(T + 3_600_000 - 5 * 60_000);
    // ungültiger Wert zählt als fehlend
    expect(checkSnapshot({ ...JSON.parse(JSON.stringify(legacy)), startedAt: 'gestern' }).ok && 'startedAt' in legacyChecked.snapshot).toBe(false);
  });

  it('Spielstand vor Phase 33 ohne matchId: wird geladen und bekommt eine neue', () => {
    const { matchId: _old, ...legacy } = room().snapshot();
    const checked = checkSnapshot(JSON.parse(JSON.stringify(legacy)));
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;
    expect(checked.snapshot).not.toHaveProperty('matchId');
    expect(GameRoom.fromSnapshot(checked.snapshot, options()).matchId).toMatch(/^[0-9a-f-]{36}$/);
    expect(checkSnapshot({ ...JSON.parse(JSON.stringify(legacy)), matchId: 7 }).ok).toBe(true);
  });
});

describe('GameRoom – Season-Ende (Phase 90)', () => {
  it('kündigt das Ende an, beendet die Season und friert die Welt ein; Speichern und Laden behalten beides', () => {
    const r = room();
    const join = r.joinAccount(account(1), 'Sol', 'terran');
    expect(join.ok).toBe(true);
    const empireId = join.ok ? join.empireId : '';
    expect(r.season).toMatchObject({ endsAt: null, endedAt: null });
    expect(r.endDue(Date.now())).toBe(false);
    expect(r.scheduleEnd(1000)).toEqual({ ok: true });
    expect(r.endDue(999)).toBe(false);
    expect(r.endDue(1000)).toBe(true);
    r.end(1005);
    expect(r.ended).toBe(true);
    expect(r.endDue(2000)).toBe(false);
    r.end(3000);
    expect(r.season).toMatchObject({ endsAt: 1000, endedAt: 1005 });

    r.tick();
    expect(r.state.tick).toBe(0);
    expect(r.act(empireId, { type: 'END_PROTECTION', empireId })).toEqual({ ok: false, reason: 'SEASON_ENDED' });
    expect(r.adminAct(empireId, { type: 'ADMIN_SET_EMPIRE', targetId: empireId, changes: { credits: 5 } }, 1)).toEqual({ ok: false, reason: 'SEASON_ENDED' });
    expect(r.scheduleEnd(null)).toEqual({ ok: false, reason: 'SEASON_ENDED' });
    expect(r.joinAccount(account(2), 'Spät', 'terran')).toEqual({ ok: false, code: 'SEASON_ENDED' });
    // Wiederverbinden des eigenen Imperiums geht weiter (Ansehen, Chat, Berichte)
    expect(r.joinAccount(account(1), 'Sol', 'terran')).toEqual({ ok: true, empireId, rejoined: true });

    const checked = checkSnapshot(JSON.parse(JSON.stringify(r.snapshot())));
    expect(checked.ok && [checked.snapshot.endsAt, checked.snapshot.endedAt]).toEqual([1000, 1005]);
    const loaded = GameRoom.fromSnapshot(checked.ok ? checked.snapshot : r.snapshot(), options());
    expect(loaded.season).toMatchObject({ endsAt: 1000, endedAt: 1005 });
    // ohne Ende: keine Felder in der Datei; ungültige Werte werden ignoriert
    expect(room().snapshot()).not.toHaveProperty('endsAt');
    const bad = checkSnapshot({ ...JSON.parse(JSON.stringify(room().snapshot())), endsAt: 'morgen' });
    expect(bad.ok && 'endsAt' in bad.snapshot).toBe(false);
  });

  it('Phase 125: Start der nächsten Season nach dem Ende – Pause, Speichern und Laden, neue Season ohne Termin', () => {
    const r = room();
    expect(r.season.startedAt).toBe(r.startedAt);
    expect(r.scheduleEnd(1000, 5000)).toEqual({ ok: true });
    expect(r.season).toMatchObject({ endsAt: 1000, nextStartsAt: 5000 });
    expect(r.restartDue(6000)).toBe(false); // noch nicht beendet
    r.end(1000);
    expect(r.nextStartsAt).toBe(5000);
    expect(r.restartDue(4999)).toBe(false);
    expect(r.restartDue(5000)).toBe(true);
    const checked = checkSnapshot(JSON.parse(JSON.stringify(r.snapshot())));
    expect(checked.ok && checked.snapshot.nextStartsAt).toBe(5000);
    const loaded = GameRoom.fromSnapshot(checked.ok ? checked.snapshot : r.snapshot(), options());
    expect(loaded.restartDue(5000)).toBe(true);
    loaded.restart(7, 2, 9000);
    expect(loaded.nextStartsAt).toBeNull();
    expect(loaded.season).toEqual({ endsAt: null, endedAt: null, startedAt: 9000 });
    expect(loaded.snapshot()).not.toHaveProperty('nextStartsAt');
    // ohne geplanten Start (z. B. Season, die vor Phase 125 endete): keine Pause, kein automatischer Start
    const old = room();
    old.scheduleEnd(1000);
    old.end(1000);
    expect(old.nextStartsAt).toBeNull();
    expect(old.restartDue(Number.MAX_SAFE_INTEGER)).toBe(false);
  });
});

describe('Speichern und Laden', () => {
  let dir: string | null = null;
  const tempFile = () => {
    dir = mkdtempSync(join(tmpdir(), 'quadrant-reign-'));
    return join(dir, 'sub', 'game.json');
  };
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = null;
  });

  it('stellt Partie und Spieler nach dem Laden wieder her', () => {
    const file = tempFile();
    const r = room();
    const join = r.join('A', 'terran');
    r.tick();
    saveSnapshot(file, r.snapshot());

    const loaded = loadSnapshot(file);
    expect(loaded.status).toBe('ok');
    if (loaded.status !== 'ok') return;
    const again = GameRoom.fromSnapshot(loaded.snapshot, options());
    expect(again.state).toEqual(r.state);
    expect(again.join('egal', 'terran', 'token-1')).toEqual({ ...join, rejoined: true });
  });

  it('meldet fehlende, defekte und inkompatible Dateien', () => {
    const file = tempFile();
    expect(loadSnapshot(file).status).toBe('none');
    saveSnapshot(file, room().snapshot());
    writeFileSync(file, '{kaputt');
    expect(loadSnapshot(file).status).toBe('corrupt');
    const snap = room().snapshot();
    writeFileSync(file, JSON.stringify({ ...snap, state: { ...snap.state, version: STATE_VERSION + 1 } }));
    expect(loadSnapshot(file).status).toBe('incompatible');
  });

  it('verwirft Spielstände vor Version 11 (seit Phase 32 kein Anheben mehr)', () => {
    const file = tempFile();
    const snap = room().snapshot();
    saveSnapshot(file, snap); // legt das Verzeichnis an
    writeFileSync(file, JSON.stringify({ ...snap, state: { ...snap.state, version: 10 } }));
    expect(loadSnapshot(file).status).toBe('incompatible');
  });

  it('hebt Version 11 an: Markt startet leer (Phase 37), der Rest bleibt', () => {
    const file = tempFile();
    const snap = room().snapshot();
    saveSnapshot(file, snap);
    const { markets: _markets, ...rest } = snap.state;
    writeFileSync(file, JSON.stringify({ ...snap, state: { ...rest, version: 11, market: { price: 5, history: [5] } } }));
    const loaded = loadSnapshot(file);
    expect(loaded.status).toBe('ok');
    if (loaded.status !== 'ok') return;
    expect(loaded.snapshot.state.version).toBe(STATE_VERSION);
    expect(loaded.snapshot.state.markets).toEqual({ titanium: initialMarket('titanium'), nexium: initialMarket('nexium') });
    expect(loaded.snapshot.state.empires).toEqual(snap.state.empires);
  });

  it('setAsideSnapshot verschiebt die alte Datei', () => {
    const file = tempFile();
    saveSnapshot(file, room().snapshot());
    const backup = setAsideSnapshot(file, 123);
    expect(backup).toBe(`${file}.123.bak`);
    expect(loadSnapshot(file).status).toBe('none');
    expect(JSON.parse(readFileSync(backup, 'utf8')).format).toBe(SNAPSHOT_FORMAT);
  });

  it('checkSnapshot erkennt Spieler, deren Imperium fehlt oder deren Token fehlt', () => {
    const snap = room().snapshot();
    expect(checkSnapshot({ ...snap, players: [{ tokenHash: 't', empireId: 'empire-99' }] })).toEqual({ ok: false, reason: 'corrupt' });
    expect(checkSnapshot({ ...snap, players: [{ empireId: 'empire-01' }] })).toEqual({ ok: false, reason: 'corrupt' });
    expect(checkSnapshot({ ...snap, players: [null] })).toEqual({ ok: false, reason: 'corrupt' });
    expect(checkSnapshot(null)).toEqual({ ok: false, reason: 'corrupt' });
    expect(checkSnapshot(snap).ok).toBe(true);
  });

  it('speichert Tokens nur als Hash', () => {
    const file = tempFile();
    const r = room();
    r.join('A', 'terran');
    saveSnapshot(file, r.snapshot());
    const text = readFileSync(file, 'utf8');
    expect(text).not.toContain('token-1');
    expect(text).toContain(hashToken('token-1'));
  });

  it('stellt Spielstände im alten Format 1 (Klartext-Token) um', () => {
    const r = room();
    const join = r.join('A', 'terran');
    const snap = r.snapshot();
    const legacy = { format: 1, state: snap.state, players: [{ token: 'token-1', empireId: 'empire-04' }] };
    const checked = checkSnapshot(JSON.parse(JSON.stringify(legacy)));
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;
    expect(checked.snapshot.format).toBe(SNAPSHOT_FORMAT);
    expect(checked.snapshot.players).toEqual([{ tokenHash: hashToken('token-1'), empireId: 'empire-04' }]);
    const again = GameRoom.fromSnapshot(checked.snapshot, options());
    expect(again.join('egal', 'terran', 'token-1')).toEqual({ ...join, rejoined: true });
    // Format 1 mit Hash bzw. Format 2 mit Klartext ist ungültig
    expect(checkSnapshot({ ...legacy, players: [{ tokenHash: 'x', empireId: 'empire-04' }] }).ok).toBe(false);
    expect(checkSnapshot({ ...snap, players: [{ token: 'x', empireId: 'empire-04' }] }).ok).toBe(false);
  });
});

describe('readConfig', () => {
  it('nutzt Standardwerte und liest Umgebungsvariablen', () => {
    expect(readConfig({})).toEqual(DEFAULT_CONFIG);
    expect(readConfig({ PORT: '9000', TICK_SECONDS: '5', SEED: '7', DATA_FILE: 'x.json' })).toMatchObject({
      port: 9000,
      tickSeconds: 5,
      seed: 7,
      dataFile: 'x.json',
    });

    expect(readConfig({ DATA_FILE: join('srv', 'game.json') }).seasonsFile).toBe(join('srv', 'seasons.db'));
    expect(readConfig({ DATA_FILE: 'x.json', SEASONS_FILE: 's.db', SEASON_SAMPLE_TICKS: '0' })).toMatchObject({ seasonsFile: 's.db', seasonSampleTicks: 0 });
  });

  it('lehnt ungültige Werte ab', () => {
    expect(() => readConfig({ PORT: 'abc' })).toThrow(/PORT/);
    expect(() => readConfig({ TICK_SECONDS: '0' })).toThrow(/TICK_SECONDS/);
    expect(() => readConfig({ AI_OPPONENTS: '1.5' })).toThrow(/AI_OPPONENTS/);
    expect(readConfig({ AI_PER_RACE: '2' }).aiPerRace).toBe(2);
    expect(() => readConfig({ AI_PER_RACE: '6' })).toThrow(/AI_PER_RACE/);
    expect(() => readConfig({ MESSAGES_PER_SECOND: '0' })).toThrow(/MESSAGES_PER_SECOND/);
    expect(() => readConfig({ TRUST_PROXY: 'vielleicht' })).toThrow(/TRUST_PROXY/);
    expect(() => readConfig({ CHAT_BURST: '0' })).toThrow(/CHAT_BURST/);
    expect(() => readConfig({ BACKUP_KEEP: '0' })).toThrow(/BACKUP_KEEP/);
    expect(() => readConfig({ BACKUP_INTERVAL_MINUTES: '-1' })).toThrow(/BACKUP_INTERVAL_MINUTES/);
    expect(() => readConfig({ HEALTH_STALL_TICKS: '0' })).toThrow(/HEALTH_STALL_TICKS/);
    expect(() => readConfig({ SAVE_WARN_MS: 'schnell' })).toThrow(/SAVE_WARN_MS/);
  });

  it('liest die Einstellungen für Sicherungen und Statusabfrage', () => {
    expect(readConfig({})).toMatchObject({ backupDir: null, backupIntervalMinutes: 60, backupKeep: 48, healthStallTicks: 3, saveWarnMs: 250 });
    expect(readConfig({ BACKUP_DIR: ' /mnt/b ', BACKUP_INTERVAL_MINUTES: '0', BACKUP_KEEP: '7', HEALTH_STALL_TICKS: '5', SAVE_WARN_MS: '100' })).toMatchObject({
      backupDir: '/mnt/b',
      backupIntervalMinutes: 0,
      backupKeep: 7,
      healthStallTicks: 5,
      saveWarnMs: 100,
    });
  });

  it('Test-Tick (TEST_TICK_ENDPOINT) ist standardmäßig aus', () => {
    expect(readConfig({}).testTickEndpoint).toBe(false);
    expect(readConfig({ TEST_TICK_ENDPOINT: '1' }).testTickEndpoint).toBe(true);
    expect(() => readConfig({ TEST_TICK_ENDPOINT: 'vielleicht' })).toThrow(/TEST_TICK_ENDPOINT/);
  });

  it('liest die Sicherheitseinstellungen', () => {
    const c = readConfig({
      HOST: '127.0.0.1',
      ALLOWED_ORIGINS: 'https://game.example, http://localhost:5173',
      TRUST_PROXY: '1',
      MAX_CONNECTIONS: '50',
      MAX_CONNECTIONS_PER_IP: '3',
      MESSAGES_PER_SECOND: '5',
      MESSAGE_BURST: '8',
      NEW_EMPIRES_PER_IP_PER_HOUR: '2',
      CHAT_MESSAGES_PER_MINUTE: '30',
      CHAT_BURST: '6',
      CHAT_REACTIONS_PER_MINUTE: '40',
      CHAT_REACTION_BURST: '12',
      CHAT_HISTORY: '50',
      FEEDBACK_PER_IP_PER_HOUR: '3',
      FEEDBACK_FILE: 'x/feedback.db',
      JOIN_TIMEOUT_SECONDS: '4',
      HEARTBEAT_SECONDS: '15',
      REQUEST_LOG_WINDOW_SECONDS: '300',
    });
    expect(c.host).toBe('127.0.0.1');
    expect(c.chatHistory).toBe(50);
    expect(c.feedbackFile).toBe('x/feedback.db');
    expect(readConfig({}).feedbackFile).toBe('data/feedback.db');
    expect(c.security).toEqual({
      allowedOrigins: ['https://game.example', 'http://localhost:5173'],
      trustProxy: true,
      maxConnections: 50,
      maxConnectionsPerIp: 3,
      messagesPerSecond: 5,
      messageBurst: 8,
      newEmpiresPerIpPerHour: 2,
      loginAttemptsPerIpPerHour: 20,
      accountsPerIpPerHour: 5,
      chatMessagesPerMinute: 30,
      chatBurst: 6,
      chatReactionsPerMinute: 40,
      chatReactionBurst: 12,
      feedbackPerIpPerHour: 3,
      feedbackPerHour: 30,
      joinTimeoutMs: 4000,
      heartbeatMs: 15_000,
      requestLogWindowMs: 300_000,
      requestLogRejectedThreshold: 30,
      requestLogMaxSenders: 200,
      stateBroadcastMs: 1_000,
      stateSkipBytes: 524_288,
      maxBufferedBytes: 8_388_608,
    });
    expect(readConfig({}).security.allowedOrigins).toBe('localhost');
    expect(readConfig({ ALLOWED_ORIGINS: '*' }).security.allowedOrigins).toBe('*');
  });

  it('prüft Origins und TLS-Dateien', () => {
    expect(() => readConfig({ ALLOWED_ORIGINS: 'https://game.example/' })).toThrow(/ALLOWED_ORIGINS/);
    expect(() => readConfig({ ALLOWED_ORIGINS: 'game.example' })).toThrow(/ALLOWED_ORIGINS/);
    expect(readConfig({}).tls).toBeNull();
    expect(readConfig({ TLS_CERT_FILE: 'c.pem', TLS_KEY_FILE: 'k.pem' }).tls).toEqual({ certFile: 'c.pem', keyFile: 'k.pem' });
    expect(() => readConfig({ TLS_CERT_FILE: 'c.pem' })).toThrow(/TLS/);
  });
});

describe('GameRoom – Admin', () => {
  it('wendet gültige Admin-Aktionen an, protokolliert sie und lehnt ungültige ab', () => {
    const r = room();
    const { empireId: cap } = r.join('Cap', 'collective') as { empireId: string };
    const { empireId } = r.join('Test', 'collective') as { empireId: string };
    r.tick();
    const quadrants = r.state.empires[empireId]!.quadrants;
    const result = r.adminAct(cap, { type: 'ADMIN_SET_EMPIRE', targetId: empireId, changes: {}, deltas: { quadrants: 1000 } }, 5000);
    expect(result).toEqual({
      ok: true,
      entry: {
        id: 1,
        at: 5000,
        tick: 1,
        adminId: cap,
        adminName: 'Cap',
        targetId: empireId,
        targetName: 'Test',
        fields: [{ field: 'quadrants', before: quadrants, after: quadrants + 1000 }],
      },
    });
    expect(r.state.empires[empireId]!.quadrants).toBe(quadrants + 1000);
    expect(r.adminAct(cap, { type: 'ADMIN_SET_EMPIRE', targetId: empireId, changes: { credits: -1 } }, 6000)).toEqual({ ok: false, reason: 'INVALID_VALUE' });
    expect(r.state.empires[empireId]!.resources.credits).toBeGreaterThanOrEqual(0);
    expect(r.adminLog().map((e) => e.id)).toEqual([1]);
  });

  it('Protokoll ist begrenzt und übersteht Speichern und Laden', () => {
    const r = GameRoom.create(42, 3, { ...options(), adminLogSize: 2 });
    for (let i = 1; i <= 3; i++) r.adminAct('empire-01', { type: 'ADMIN_SET_EMPIRE', targetId: 'empire-02', changes: { credits: i } }, i);
    expect(r.adminLog().map((e) => e.id)).toEqual([2, 3]);
    const checked = checkSnapshot(JSON.parse(JSON.stringify(r.snapshot())));
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;
    const loaded = GameRoom.fromSnapshot(checked.snapshot, { ...options(), adminLogSize: 2 });
    expect(loaded.adminLog()).toEqual(r.adminLog());
    // neue Einträge zählen weiter
    expect(loaded.adminAct('empire-01', { type: 'ADMIN_SET_EMPIRE', targetId: 'empire-02', changes: { credits: 9 } }, 9)).toMatchObject({ entry: { id: 4 } });
  });

  it('ungültige Protokolleinträge in der Speicherdatei fallen weg, fehlendes Protokoll ist leer', () => {
    const snap = room().snapshot();
    const good = { id: 1, at: 1, tick: 0, adminId: 'a', adminName: 'A', targetId: 'b', targetName: 'B', fields: [{ field: 'ship', id: 'x', before: 0, after: 1 }] };
    const checked = checkSnapshot({ ...snap, adminLog: [good, { ...good, id: 'x' }, { ...good, fields: [{ field: 'research', before: 0, after: 1 }] }, null] });
    expect(checked.ok && checked.snapshot.adminLog).toEqual([good]);
    const { adminLog: _, ...old } = snap;
    const legacy = checkSnapshot(old);
    expect(legacy.ok && legacy.snapshot.adminLog).toEqual([]);
  });

  it('Übersicht enthält alle Imperien', () => {
    const r = room();
    r.join('Test', 'terran');
    expect(r.adminView().empires.map((e) => e.id).sort()).toEqual(['empire-01', 'empire-02', 'empire-03', 'empire-04']);
  });
});

describe('readConfig – Season-Ende (Phase 88)', () => {
  it('liest SEASON_END_AT als ISO-Zeit, leer = kein Ende, sonst Fehler', () => {
    expect(readConfig({}).seasonEndAt).toBeNull();
    expect(readConfig({ SEASON_END_AT: '2027-03-01T18:00:00+01:00' }).seasonEndAt).toBe(Date.UTC(2027, 2, 1, 17, 0, 0));
    expect(readConfig({ SEASON_END_AT: '  ' }).seasonEndAt).toBeNull();
    expect(() => readConfig({ SEASON_END_AT: 'morgen' })).toThrow(/SEASON_END_AT/);
    expect(() => readConfig({ SEASON_END_AT: '1700000000000' })).toThrow(/SEASON_END_AT/);
  });
});

describe('readConfig – Admin', () => {
  it('liest ADMIN_LOG_SIZE und TEST_ALL_ADMINS; ADMIN_EMPIRES gibt es nicht mehr', () => {
    expect(readConfig({ ADMIN_LOG_SIZE: '50' }).adminLogSize).toBe(50);
    expect(() => readConfig({ ADMIN_LOG_SIZE: '-1' })).toThrow(/ADMIN_LOG_SIZE/);
    expect(readConfig({}).testAllAdmins).toBe(false);
    expect(readConfig({ TEST_ALL_ADMINS: '1' }).testAllAdmins).toBe(true);
    const config = readConfig({ ADMIN_EMPIRES: 'empire-04' });
    expect(config).not.toHaveProperty('adminEmpires');
    expect(config.adminAccounts).toEqual([]);
  });
});

describe('GameRoom – Konten', () => {
  it('Konto-Imperium anlegen, übernehmen; ein Imperium je Konto', () => {
    const r = room();
    const first = r.joinAccount(account(7), 'Reich', 'terran');
    expect(first).toEqual({ ok: true, empireId: 'empire-04', rejoined: false });
    expect(r.accountEmpire(account(7))).toBe('empire-04');
    expect(r.joinAccount(account(7), 'Anderes', 'nyxari')).toEqual({ ok: true, empireId: 'empire-04', rejoined: true });
    expect(r.joinAccount(account(8), '', 'terran')).toEqual({ ok: false, code: 'INVALID_NAME' });
    expect(r.accountEmpire(account(8))).toBeNull();
  });

  it('übernimmt ein gewähltes Wappen beim Anlegen; ungültige werden abgelehnt, im Match nicht änderbar (Phase 67)', () => {
    const r = room();
    const emblem = { shape: 2, pattern: 1, symbol: 5, colors: [0, 3, 6] as [number, number, number] };
    expect(r.joinAccount(account(9), 'Wappen', 'terran', undefined, { ...emblem, colors: [0, 3, 0] })).toEqual({ ok: false, code: 'INVALID_EMBLEM' });
    expect(r.joinAccount(account(9), 'Wappen', 'terran', undefined, { ...emblem, symbol: 99 })).toEqual({ ok: false, code: 'INVALID_EMBLEM' });
    // 0.99.0: Symbol in kontrastarmer Farbe (Magenta auf Rot) ist für neue Wappen nicht wählbar
    expect(r.joinAccount(account(9), 'Wappen', 'terran', undefined, { ...emblem, colors: [0, 3, 9] })).toEqual({ ok: false, code: 'INVALID_EMBLEM' });
    expect(r.accountEmpire(account(9))).toBeNull();
    const joined = r.joinAccount(account(9), 'Wappen', 'terran', undefined, emblem);
    if (!joined.ok) throw new Error('join');
    expect(r.state.empires[joined.empireId]!.emblem).toEqual(emblem);
    // Wiederverbinden mit anderem Wappen ändert nichts
    r.joinAccount(account(9), 'Wappen', 'terran', undefined, { ...emblem, symbol: 1 });
    expect(r.state.empires[joined.empireId]!.emblem).toEqual(emblem);
    // Ohne Wahl vergibt der Server ein gültiges Zufallswappen
    const other = r.joinAccount(account(10), 'Ohne', 'terran');
    if (!other.ok) throw new Error('join');
    expect(isValidEmblem(r.state.empires[other.empireId]!.emblem)).toBe(true);
  });

  it('verknüpft ein Token-Imperium; das Token wird ungültig, die Speicherdatei behält das Konto', () => {
    const r = room();
    const legacy = r.join('Alt', 'terran');
    if (!legacy.ok || !legacy.token) throw new Error('join');
    expect(r.joinAccount(account(3), '', 'terran', 'falsch')).toEqual({ ok: false, code: 'UNKNOWN_TOKEN' });
    expect(r.joinAccount(account(3), '', 'terran', legacy.token)).toEqual({ ok: true, empireId: legacy.empireId, rejoined: true, linked: true });
    expect(r.join('', 'terran', legacy.token)).toEqual({ ok: false, code: 'UNKNOWN_TOKEN' });
    const checked = checkSnapshot(JSON.parse(JSON.stringify(r.snapshot())));
    expect(checked.ok && checked.snapshot.players).toEqual([{ tokenHash: null, empireId: legacy.empireId, accountId: 3, accountCreatedAt: 3 }]);
    if (!checked.ok) return;
    expect(GameRoom.fromSnapshot(checked.snapshot, options()).accountEmpire(account(3))).toBe(legacy.empireId);
  });

  it('Speicherdatei: Spieler braucht Token-Hash oder Konto', () => {
    const snap = room().snapshot();
    const players = (p: unknown) => checkSnapshot({ ...snap, players: [p] }).ok;
    expect(players({ tokenHash: null, empireId: 'empire-01', accountId: 1 })).toBe(true);
    expect(players({ tokenHash: 'h', empireId: 'empire-01' })).toBe(true);
    expect(players({ tokenHash: null, empireId: 'empire-01' })).toBe(false);
    expect(players({ tokenHash: 'h', empireId: 'empire-01', accountId: 'x' })).toBe(false);
    expect(players({ tokenHash: 5, empireId: 'empire-01', accountId: 1 })).toBe(false);
  });
});

describe('GameRoom – Zufall je Tick (Phase 167)', () => {
  it('jeder Tick beginnt mit frischem Zufall, bleibt aber aus Spielstand und festgehaltenen Werten nachrechenbar', () => {
    const start = room().snapshot();
    const run = (entropy: number[]) => {
      const values = [...entropy];
      const r = GameRoom.fromSnapshot(start, { ...options(), tickEntropy: () => values.shift()! });
      for (const _ of entropy) r.tick();
      return r;
    };
    const a = run([11, 22]);
    expect(run([11, 23]).state.rng).not.toBe(a.state.rng);
    expect(a.snapshot().tickEntropy).toEqual([{ tick: 1, entropy: 11 }, { tick: 2, entropy: 22 }]);
    // Nachrechnen mit den Werten aus der Datei
    const checked = checkSnapshot(JSON.parse(JSON.stringify(a.snapshot())));
    if (!checked.ok) throw new Error('snapshot');
    expect(run(checked.snapshot.tickEntropy!.map((t) => t.entropy)).state).toEqual(a.state);
    // die Werte sind nie Teil der Spielersicht
    const joined = a.join('Neu', 'terran');
    if (!joined.ok) throw new Error('join');
    expect(JSON.stringify(a.view(joined.empireId))).not.toMatch(/entropy|"rng"/i);
    // ohne Vorgabe echter Zufall
    const [x, y] = [0, 1].map(() => {
      const r = GameRoom.fromSnapshot(start, options());
      r.tick();
      return r.state.rng;
    });
    expect(x).not.toBe(y);
  });

  it('hebt nur die letzten Werte auf und verwirft Ungültiges beim Laden', () => {
    const r = room();
    for (let i = 0; i < TICK_ENTROPY_KEEP + 5; i++) r.tick();
    const kept = r.snapshot().tickEntropy!;
    expect(kept).toHaveLength(TICK_ENTROPY_KEEP);
    expect(kept.at(-1)!.tick).toBe(r.state.tick);
    const checked = checkSnapshot({ ...r.snapshot(), tickEntropy: [{ tick: 'x' }, { tick: 3, entropy: 4 }] });
    expect(checked.ok && checked.snapshot.tickEntropy).toEqual([{ tick: 3, entropy: 4 }]);
  });
});

describe('GameRoom – Konto löschen', () => {
  it('gibt das Imperium an die KI, entfernt Chat und anonymisiert das Änderungsprotokoll', () => {
    const r = room();
    const own = r.joinAccount(account(5), 'Mein Reich', 'terran');
    const other = r.joinAccount(account(6), 'Nachbar', 'nyxari');
    if (!own.ok || !other.ok) throw new Error('join');
    r.chat.send(own.empireId, 'general', 'Hallo', 1);
    r.chat.send(other.empireId, 'general', 'Servus', 2);
    r.chat.room(own.empireId, 'create', 'Bund', 2);
    r.chat.room(other.empireId, 'join', 'Bund', 2);
    r.chat.block(other.empireId, own.empireId, true, 2);
    r.adminAct(own.empireId, { type: 'ADMIN_SET_EMPIRE', targetId: other.empireId, changes: {}, deltas: { quadrants: 1 } }, 3);
    r.adminAct(other.empireId, { type: 'ADMIN_SET_EMPIRE', targetId: own.empireId, changes: {}, deltas: { quadrants: 1 } }, 4);

    const exported = r.exportEmpire(own.empireId);
    expect(exported.empire.self.name).toBe('Mein Reich');
    expect(exported.chat.map((m) => m.text)).toEqual(['Hallo']);
    expect(exported.chatRooms).toEqual(['Bund']);
    expect(exported.adminLog).toHaveLength(2);

    expect(r.releaseAccount(account(5))).toBe(own.empireId);
    const empire = r.state.empires[own.empireId]!;
    expect(empire.isAI).toBe(true);
    expect(empire.name).not.toBe('Mein Reich');
    expect(r.accountEmpire(account(5))).toBeNull();
    expect(r.playerIds()).toEqual([other.empireId]);
    expect(r.chat.history(other.empireId).map((m) => m.text)).toEqual(['Servus']);
    expect(r.chat.state(other.empireId)).toEqual({ rooms: [{ key: 'bund', name: 'Bund', members: 1 }], blocked: [] });
    expect(JSON.stringify(r.snapshot())).not.toContain('Mein Reich');
    expect(r.adminLog().map((e) => [e.adminName, e.targetName])).toEqual([
      [empire.name, 'Nachbar'],
      ['Nachbar', empire.name],
    ]);
    // Die KI spielt das Imperium weiter; der Platz ist frei
    r.tick();
    expect(r.releaseAccount(account(5))).toBeNull();
  });

  it('ein Konto mit gleicher Nummer, aber anderem Anlagezeitpunkt bekommt das Imperium nicht (Phase 167)', () => {
    const r = room();
    const own = r.joinAccount(account(5, 100), 'Original', 'terran');
    if (!own.ok) throw new Error('join');
    expect(r.accountEmpire(account(5, 200))).toBeNull();
    expect(r.releaseAccount(account(5, 200))).toBeNull();
    const other = r.joinAccount(account(5, 200), 'Fremd', 'terran');
    expect(other).toMatchObject({ ok: true, rejoined: false });
    expect(r.accountEmpire(account(5, 100))).toBe(own.empireId);
    // bleibt beim Speichern erhalten; ältere Spielstände bekommen den Zeitpunkt beim Start
    const checked = checkSnapshot(JSON.parse(JSON.stringify(r.snapshot())));
    if (!checked.ok) throw new Error('snapshot');
    expect(checked.snapshot.players[0]).toMatchObject({ accountId: 5, accountCreatedAt: 100 });
    const legacy = GameRoom.fromSnapshot({ ...checked.snapshot, players: [{ tokenHash: null, empireId: own.empireId, accountId: 5 }] }, options());
    expect(legacy.accountEmpire(account(5, 100))).toBe(own.empireId);
    expect(legacy.completeAccounts(() => 100)).toBe(true);
    expect(legacy.completeAccounts(() => 100)).toBe(false);
    expect(legacy.accountEmpire(account(5, 200))).toBeNull();
  });

  it('gibt beim Start Imperien gelöschter Konten frei (nach Zurückspielen nur des Spielstands)', () => {
    const r = room();
    const kept = r.joinAccount(account(5), 'Bleibt', 'terran');
    const gone = r.joinAccount(account(6), 'Weg', 'nyxari');
    const legacy = r.join('Alt', 'terran');
    if (!kept.ok || !gone.ok || !legacy.ok) throw new Error('join');
    expect(r.releaseDeletedAccounts((id) => id === 6)).toEqual([{ accountId: 6, empireId: gone.empireId }]);
    expect(r.state.empires[gone.empireId]!.isAI).toBe(true);
    expect(r.accountEmpire(account(5))).toBe(kept.empireId);
    expect(r.playerIds()).toEqual([kept.empireId, legacy.empireId]);
    expect(r.releaseDeletedAccounts(() => true)).toEqual([{ accountId: 5, empireId: kept.empireId }]);
  });
});

describe('readConfig – Konten', () => {
  it('Kontendatei, Sitzungsdauer, Admin-Konten und Anmeldelimits', () => {
    expect(readConfig({})).toMatchObject({ accountsFile: 'data/accounts.db', sessionDays: 30, adminAccounts: [] });
    const c = readConfig({ ACCOUNTS_FILE: 'x.db', SESSION_DAYS: '7', ADMIN_ACCOUNTS: 'Cap, Mod-2', LOGIN_ATTEMPTS_PER_IP_PER_HOUR: '3', ACCOUNTS_PER_IP_PER_HOUR: '2' });
    expect(c).toMatchObject({ accountsFile: 'x.db', sessionDays: 7, adminAccounts: ['Cap', 'Mod-2'] });
    expect(c.security).toMatchObject({ loginAttemptsPerIpPerHour: 3, accountsPerIpPerHour: 2 });
    expect(() => readConfig({ ADMIN_ACCOUNTS: 'a b' })).toThrow(/ADMIN_ACCOUNTS/);
    expect(() => readConfig({ SESSION_DAYS: '0' })).toThrow(/SESSION_DAYS/);
  });
});

describe('GameRoom – Kampfmeldung im Allianz-Kanal (Phase 124)', () => {
  /** Alpha gründet, Beta und Delta treten bei; Gamma und Epsilon haben Kampfschiffe. */
  function room(): GameRoom {
    let state = createInitialState({
      seed: 3,
      players: ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon'].map((name) => ({ name, race: 'terran' as RaceId, isAI: false })),
    });
    state = { ...state, tick: NEWBIE_PROTECTION_TICKS };
    for (const id of ['empire-03', 'empire-05']) {
      state = { ...state, empires: { ...state.empires, [id]: { ...state.empires[id]!, ships: { terranEscortFrigate: 20 } } } };
    }
    const r = new GameRoom(state, [], options());
    for (const action of [
      { type: 'ALLIANCE_FOUND', empireId: 'empire-01', name: 'Sternenbund', tag: 'SB' },
      { type: 'ALLIANCE_INVITE', empireId: 'empire-01', targetId: 'empire-02' },
      { type: 'ALLIANCE_ACCEPT', empireId: 'empire-02', allianceId: 1 },
      { type: 'ALLIANCE_INVITE', empireId: 'empire-01', targetId: 'empire-04' },
      { type: 'ALLIANCE_ACCEPT', empireId: 'empire-04', allianceId: 1 },
    ] as const) expect(r.act(action.empireId, action)).toEqual({ ok: true });
    return r;
  }
  const attack = { type: 'LAUNCH_ATTACK', empireId: 'empire-03', targetId: 'empire-01', ships: { terranEscortFrigate: 5 } } as const;
  /** Tickt, bis eine Kampfmeldung kommt; gibt die Nachrichten zurück. */
  function untilNotice(r: GameRoom, now: number) {
    for (let i = 0; i < 20; i++) {
      r.tick();
      const messages = r.postAllyNotices(now);
      if (messages.length > 0) return messages;
    }
    return [];
  }

  it('keine Vorwarnung beim Start; nach dem Kampf eine Systemnachricht je Kampf mit Angreifer', () => {
    const r = room();
    expect(r.postAllyNotices(1000)).toEqual([]);
    expect(r.act('empire-03', attack)).toEqual({ ok: true });
    expect(r.postAllyNotices(2000)).toEqual([]);
    const [notice, ...rest] = untilNotice(r, 3000);
    // Beta und Delta bekommen je ein Ereignis, im Kanal steht der Kampf einmal
    expect(rest).toEqual([]);
    expect(notice).toMatchObject({ channel: allianceReportsChannel(1), empireId: CHAT_SYSTEM_EMPIRE });
    expect(parseSystemNotice(notice!.text)).toMatchObject({ kind: 'allyCombat', targetId: 'empire-01', attackerId: 'empire-03' });
    expect(r.chat.canSee('empire-02', notice!)).toBe(true);
    expect(r.chat.canSee('empire-03', notice!)).toBe(false);
    // nur einmal
    expect(r.postAllyNotices(4000)).toEqual([]);
  });

  it('zwei Kämpfe im selben Tick ergeben zwei Nachrichten', () => {
    const r = room();
    expect(r.act('empire-03', attack)).toEqual({ ok: true });
    expect(r.act('empire-05', { ...attack, empireId: 'empire-05' })).toEqual({ ok: true });
    const messages = untilNotice(r, 1000);
    expect(messages.map((m) => parseSystemNotice(m.text))).toMatchObject([{ attackerId: 'empire-03' }, { attackerId: 'empire-05' }]);
  });

  it.each([
    ['einen Verbündeten', 'empire-02'],
    ['den Entdecker selbst', 'empire-01'],
  ])('Phase 128: Aufklärung entdeckt eine Flotte auf %s → eine Systemnachricht im Berichte-Kanal', (_label, victim) => {
    // Gamma fliegt victim an; Alphas Spione kommen mit dem nächsten Tick bei Gamma an (Startwert erhöhen, bis die Aufklärung gelingt)
    for (let seed = 1; seed < 100; seed++) {
      const base = room();
      const state = (base as unknown as { gameState: GameState }).gameState;
      const fleets = (id: string, list: GameState['empires'][string]['fleets']) => ({ ...state.empires[id]!, fleets: list });
      const next: GameState = {
        ...state,
        rng: seed,
        empires: {
          ...state.empires,
          'empire-03': fleets('empire-03', [{ id: 50, targetId: victim, ships: { terranEscortFrigate: 5 }, phase: 'outbound', ticksLeft: 6 }]),
          'empire-01': fleets('empire-01', [{ id: 51, targetId: 'empire-03', ships: { terranNightjar: 500 }, phase: 'outbound', ticksLeft: 1, mission: 'recon' }]),
        },
      };
      const r = new GameRoom(next, [], options());
      r.tick();
      const messages = r.postAllyNotices(1000);
      if (messages.length === 0) continue;
      expect(messages).toHaveLength(1);
      expect(messages[0]).toMatchObject({ channel: allianceReportsChannel(1), empireId: CHAT_SYSTEM_EMPIRE });
      expect(parseSystemNotice(messages[0]!.text)).toEqual({
        kind: 'allyThreat',
        targetId: victim,
        attackerId: 'empire-03',
        spotterId: 'empire-01',
        arrivalTick: NEWBIE_PROTECTION_TICKS + 6,
      });
      expect(r.postAllyNotices(2000)).toEqual([]);
      return;
    }
    throw new Error('keine erfolgreiche Aufklärung');
  });

  it('Phase 148: neu geteilte Aufklärung → eine Systemnachricht im Berichte-Kanal, in den niemand schreiben kann', () => {
    const base = (room() as unknown as { gameState: GameState }).gameState;
    const intel = { quadrants: 1, resources: { credits: 0, titanium: 0 } } as SpyIntel;
    const report = { attackerId: 'empire-01', targetId: 'empire-03', mission: 'recon' as const, success: true, spiesSent: 1, spiesLost: 0, intel };
    const id = base.nextEventId;
    const state: GameState = { ...base, nextEventId: id + 1, events: [...base.events, { id, tick: base.tick, empireId: 'empire-01', type: 'SPY_REPORT', report }] };
    const r = new GameRoom(state, [], options());
    expect(r.postAllyNotices(1000)).toEqual([]);
    expect(r.act('empire-01', { type: 'ALLIANCE_SHARE_REPORT', empireId: 'empire-01', eventId: id })).toEqual({ ok: true });
    const [notice, ...rest] = r.postAllyNotices(2000);
    expect(rest).toEqual([]);
    expect(notice).toMatchObject({ channel: allianceReportsChannel(1), empireId: CHAT_SYSTEM_EMPIRE });
    expect(parseSystemNotice(notice!.text)).toEqual({ kind: 'allyReport', sharedBy: 'empire-01', targetId: 'empire-03', tick: base.tick, eventId: id });
    expect(r.chat.canSee('empire-02', notice!)).toBe(true);
    expect(r.chat.canSee('empire-03', notice!)).toBe(false);
    expect(r.chat.history('empire-02').map((m) => m.id)).toContain(notice!.id);
    expect(r.postAllyNotices(3000)).toEqual([]);
    // Nach einem Neustart wird der gespeicherte Bericht nicht erneut gemeldet
    expect(new GameRoom(r.state, [], options()).postAllyNotices(4000)).toEqual([]);
    expect(r.chat.send('empire-02', allianceReportsChannel(1), 'Hallo', 5000)).toEqual({ ok: false, code: 'NOT_IN_CHANNEL' });
  });
});
