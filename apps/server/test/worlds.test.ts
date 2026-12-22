import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { readConfig } from '../src/config';
import { loadWorlds, parseWorlds, worldSetup } from '../src/worlds';

// Spielwelten (Phase 153): Weltdatei und Welt dieses Prozesses
const DEPLOY_WORLDS = resolve(__dirname, '../../../deploy/worlds.json');

const world = (id: string, extra: Record<string, unknown> = {}) => ({ id, name: id.toUpperCase(), path: `/w/${id}`, port: 9000 + id.length, ...extra });

let dir: string | null = null;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = null;
});

describe('Weltdatei', () => {
  it('die Welten im Betrieb: Vega (60 min), Altair (30 min), Prisma (Dev) in dieser Reihenfolge', () => {
    const worlds = loadWorlds(DEPLOY_WORLDS);
    expect(worlds.map((w) => [w.id, w.name, w.path, w.tickSeconds])).toEqual([
      ['vega', 'Vega', '/w/vega', 3600],
      ['altair', 'Altair', '/w/altair', 1800],
      ['prisma', 'Prisma', '/', null],
    ]);
    // Prisma ist die bisherige Welt: Port des bisherigen Dienstes
    expect(worlds.find((w) => w.id === 'prisma')?.port).toBe(8787);
    // Phase 157: die Produktivwelten bekommen Versionen nur nach Freigabe, Prisma jeden Minor-Tag
    expect(worlds.map((w) => [w.id, w.channel])).toEqual([['vega', 'stable'], ['altair', 'stable'], ['prisma', 'edge']]);
  });

  it('lehnt fehlerhafte Einträge mit Hinweis ab', () => {
    expect(() => parseWorlds({})).toThrow('mindestens einer Welt');
    expect(() => parseWorlds({ worlds: [] })).toThrow('mindestens einer Welt');
    expect(() => parseWorlds({ worlds: [world('Vega')] })).toThrow('Eintrag 1: ungültige id');
    expect(() => parseWorlds({ worlds: [world('vega', { name: ' ' })] })).toThrow('ungültiger name');
    expect(() => parseWorlds({ worlds: [world('vega', { name: 'x'.repeat(33) })] })).toThrow('ungültiger name');
    expect(() => parseWorlds({ worlds: [world('vega', { path: 'w/vega' })] })).toThrow('ungültiger path');
    expect(() => parseWorlds({ worlds: [world('vega', { path: '/w/vega/' })] })).toThrow('ungültiger path');
    expect(() => parseWorlds({ worlds: [world('vega', { port: 0 })] })).toThrow('ungültiger port');
    expect(() => parseWorlds({ worlds: [world('vega', { tickSeconds: 0 })] })).toThrow('ungültige tickSeconds');
    expect(() => parseWorlds({ worlds: [world('vega', { opensAt: '2027-01-10T18:00' })] })).toThrow('ungültiges opensAt');
    expect(() => parseWorlds({ worlds: [world('vega', { opensAt: 5 })] })).toThrow('ungültiges opensAt');
    expect(() => parseWorlds({ worlds: [world('vega', { channel: 'live' })] })).toThrow('ungültiger channel');
    expect(() => parseWorlds({ worlds: [world('vega', { channel: null })] })).toThrow('ungültiger channel');
    expect(() => parseWorlds({ worlds: [world('vega'), world('vega', { port: 1 })] })).toThrow('Eintrag 2: id vega doppelt');
    expect(() => parseWorlds({ worlds: [world('vega'), world('rigel', { path: '/w/vega' })] })).toThrow('path /w/vega doppelt');
    expect(() => parseWorlds({ worlds: [world('vega', { port: 1 }), world('rigel', { port: 1 })] })).toThrow('port 1 doppelt');
  });

  it('übernimmt gültige Einträge; tickSeconds, opensAt und channel sind optional, der Name wird getrimmt', () => {
    expect(parseWorlds({ worlds: [world('vega', { name: ' Vega ', tickSeconds: 60, channel: 'stable', opensAt: '2027-01-10T18:00:00+01:00' }), { id: 'prisma', name: 'Prisma', path: '/', port: 8787 }] })).toEqual([
      { id: 'vega', name: 'Vega', path: '/w/vega', port: 9004, tickSeconds: 60, opensAt: Date.UTC(2027, 0, 10, 17), channel: 'stable' },
      { id: 'prisma', name: 'Prisma', path: '/', port: 8787, tickSeconds: null, opensAt: null, channel: 'edge' },
    ]);
  });
});

describe('Welt dieses Prozesses (WORLDS_FILE, WORLD_ID)', () => {
  it('ohne Weltdatei: keine Weltkonfiguration wie bisher', () => {
    expect(worldSetup(null, null)).toEqual({ world: null, worlds: [], opensAt: null });
    const config = readConfig({});
    expect([config.worldsFile, config.worldId]).toEqual([null, null]);
  });

  it('liefert die eigene Welt und die öffentliche Liste ohne Port und Tickzeit', () => {
    const config = readConfig({ WORLDS_FILE: DEPLOY_WORLDS, WORLD_ID: 'altair' });
    const setup = worldSetup(config.worldsFile, config.worldId);
    expect(setup.world).toEqual({ id: 'altair', name: 'Altair', path: '/w/altair' });
    expect(setup.worlds.map((w) => w.id)).toEqual(['vega', 'altair', 'prisma']);
    expect(setup.worlds[0]).toEqual({ id: 'vega', name: 'Vega', path: '/w/vega' });
  });

  it('bricht bei unvollständiger oder falscher Angabe ab', () => {
    expect(() => worldSetup(null, 'vega')).toThrow('WORLDS_FILE fehlt');
    expect(() => worldSetup(DEPLOY_WORLDS, null)).toThrow('WORLD_ID fehlt');
    expect(() => worldSetup(DEPLOY_WORLDS, 'rigel')).toThrow('WORLD_ID rigel steht nicht in');
    dir = mkdtempSync(join(tmpdir(), 'qr-worlds-'));
    const file = join(dir, 'worlds.json');
    writeFileSync(file, '{kaputt');
    expect(() => worldSetup(file, 'vega')).toThrow('nicht lesbar');
  });
});
