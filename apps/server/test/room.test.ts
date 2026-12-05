import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { getBuildingCost, NEWBIE_PROTECTION_TICKS, STATE_VERSION } from '@quadrant-reign/game-core';
import { readConfig, DEFAULT_CONFIG } from '../src/config';
import { aiPlayers, checkSnapshot, GameRoom, type RoomOptions } from '../src/room';
import { loadSnapshot, saveSnapshot, setAsideSnapshot } from '../src/storage';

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
    const join = r.join('  Liga  von Sol ', 'elonid');
    expect(join).toEqual({ ok: true, empireId: 'empire-04', token: 'token-1', rejoined: false });
    const e = r.state.empires['empire-04']!;
    expect(e).toMatchObject({ name: 'Liga von Sol', race: 'elonid', isAI: false });
    expect(e.protectedUntilTick).toBe(5 + NEWBIE_PROTECTION_TICKS);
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
      r.state.empires['empire-01']!.resources.credits - getBuildingCost('spaceport', 1).credits,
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

  it('ist bei gleichem Seed und gleichen Eingaben reproduzierbar', () => {
    const run = () => {
      const r = room();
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
    const players = aiPlayers(12);
    expect(players.slice(0, 4).map((p) => p.race)).toEqual(['terran', 'drakonid', 'elonid', 'collective']);
    expect(new Set(players.map((p) => p.name)).size).toBe(12);
    expect(players.every((p) => p.isAI)).toBe(true);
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

  it('setAsideSnapshot verschiebt die alte Datei', () => {
    const file = tempFile();
    saveSnapshot(file, room().snapshot());
    const backup = setAsideSnapshot(file, 123);
    expect(backup).toBe(`${file}.123.bak`);
    expect(loadSnapshot(file).status).toBe('none');
    expect(JSON.parse(readFileSync(backup, 'utf8')).format).toBe(1);
  });

  it('checkSnapshot erkennt Spieler, deren Imperium fehlt', () => {
    const snap = room().snapshot();
    expect(checkSnapshot({ ...snap, players: [{ token: 't', empireId: 'empire-99' }] })).toEqual({ ok: false, reason: 'corrupt' });
    expect(checkSnapshot(null)).toEqual({ ok: false, reason: 'corrupt' });
    expect(checkSnapshot(snap).ok).toBe(true);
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
  });

  it('lehnt ungültige Werte ab', () => {
    expect(() => readConfig({ PORT: 'abc' })).toThrow(/PORT/);
    expect(() => readConfig({ TICK_SECONDS: '0' })).toThrow(/TICK_SECONDS/);
    expect(() => readConfig({ AI_OPPONENTS: '1.5' })).toThrow(/AI_OPPONENTS/);
  });
});
