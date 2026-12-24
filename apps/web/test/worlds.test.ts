import { describe, expect, it } from 'vitest';
import type { SeasonsInfoOutcome } from '../src/game/seasonsInfo';
import { defaultWorld, sameServer, worldEntries, worldForUrl, worldUrl } from '../src/game/worlds';

// Spielwelten (Phase 153): Adressen der Welten eines Servers
const SERVER = 'wss://5-222-85-223.sslip.io';

describe('Adressen der Welten', () => {
  it('der Pfad hängt an der Serveradresse, / lässt sie unverändert', () => {
    expect(worldUrl(SERVER, '/')).toBe(SERVER);
    expect(worldUrl(SERVER, '/w/vega')).toBe(`${SERVER}/w/vega`);
    expect(worldUrl(`${SERVER}/`, '/w/vega')).toBe(`${SERVER}/w/vega`);
    expect(worldUrl('ws://localhost:8787', 'w/altair')).toBe('ws://localhost:8787/w/altair');
  });

  it('gleicher Server = gleiches Schema, gleicher Rechner und Port', () => {
    expect(sameServer(SERVER, `${SERVER}/w/vega`)).toBe(true);
    expect(sameServer(`${SERVER}/w/altair`, `${SERVER}/w/vega`)).toBe(true);
    expect(sameServer(SERVER, 'ws://5-222-85-223.sslip.io')).toBe(false);
    expect(sameServer('ws://localhost:8787', 'ws://localhost:8788')).toBe(false);
    expect(sameServer('kaputt', 'kaputt')).toBe(false);
  });

  it('Welten in Serverreihenfolge mit Adresse; Welt zu einer gespeicherten Adresse', () => {
    const worlds = worldEntries(SERVER, [
      { id: 'vega', name: 'Vega', path: '/w/vega' },
      { id: 'altair', name: 'Altair', path: '/w/altair' },
      { id: 'prisma', name: 'Prisma', path: '/' },
    ]);
    expect(worlds.map((w) => w.url)).toEqual([`${SERVER}/w/vega`, `${SERVER}/w/altair`, SERVER]);
    expect(worldForUrl(worlds, SERVER)?.id).toBe('prisma');
    expect(worldForUrl(worlds, `${SERVER}/`)?.id).toBe('prisma');
    expect(worldForUrl(worlds, `${SERVER}/w/altair`)?.id).toBe('altair');
    expect(worldForUrl(worlds, 'ws://anders')).toBeNull();
    expect(worldForUrl(worlds, null)).toBeNull();
  });
});

describe('Vorauswahl der Welt (0.110.1)', () => {
  const worlds = worldEntries(SERVER, [
    { id: 'vega', name: 'Vega', path: '/w/vega' },
    { id: 'altair', name: 'Altair', path: '/w/altair' },
    { id: 'prisma', name: 'Prisma', path: '/' },
  ]);
  const info = (opensAt?: number): SeasonsInfoOutcome => ({
    ok: true,
    current: { startedAt: 0, endedAt: null, plannedEndAt: null, tick: 0, humans: 0, empires: 0, standings: [], tickSeconds: 60, ...(opensAt === undefined ? {} : { opensAt }) } as unknown as Extract<SeasonsInfoOutcome, { ok: true }>['current'],
    past: [],
    world: null,
    worlds: [],
    serverVersion: null,
    protocol: null,
  });
  const [vega, altair, prisma] = worlds.map((w) => w.url) as [string, string, string];

  it('überspringt Welten, die noch auf ihre Eröffnung warten', () => {
    expect(defaultWorld(worlds, { [vega]: info(1), [altair]: info(1), [prisma]: info() })?.id).toBe('prisma');
    expect(defaultWorld(worlds, { [vega]: info(1), [altair]: info() })?.id).toBe('altair');
    expect(defaultWorld(worlds, { [vega]: info(), [altair]: info(1) })?.id).toBe('vega');
  });

  it('ohne Antwort oder ohne offene Welt: die erste der Liste', () => {
    expect(defaultWorld(worlds, {})?.id).toBe('vega');
    expect(defaultWorld(worlds, { [vega]: { ok: false } })?.id).toBe('vega');
    expect(defaultWorld(worlds, { [vega]: info(1), [altair]: info(1), [prisma]: info(1) })?.id).toBe('vega');
    expect(defaultWorld([], {})).toBeNull();
  });
});
