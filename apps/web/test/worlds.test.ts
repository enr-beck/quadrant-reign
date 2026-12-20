import { describe, expect, it } from 'vitest';
import { sameServer, worldEntries, worldForUrl, worldUrl } from '../src/game/worlds';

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
