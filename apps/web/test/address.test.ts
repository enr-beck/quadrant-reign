import { describe, expect, it } from 'vitest';
import { currentServerUrl, officialTarget } from '../src/move/address';

const NEW = 'https://quadrant-reign.softcapgames.com';
const at = (url: string) => officialTarget(NEW, new URL(url));

describe('Eigene Adresse (Phase 172)', () => {
  it('zeigt unter der offiziellen Adresse das Spiel, unter jeder anderen den Weg dorthin', () => {
    expect(at(`${NEW}/`)).toBeNull();
    expect(at(`${NEW}/w/vega/`)).toBeNull();
    const old = 'https://quadrant-reign.5-222-85-223.sslip.io';
    expect(at(`${old}/`)).toBe(`${NEW}/`);
    expect(at(`${old}/w/vega/`)).toBe(`${NEW}/w/vega/`);
    expect(at(`${old}/solo/`)).toBe(`${NEW}/solo/`);
    expect(at(`${old}/irgendwas`)).toBe(`${NEW}/`);
  });

  it('bleibt ohne oder mit unlesbarer Einstellung beim Spiel', () => {
    for (const setting of [undefined, '', '  ', 'quadrant-reign.softcapgames.com']) expect(officialTarget(setting, new URL('https://example.org/'))).toBeNull();
    // Mit Pfad oder Schrägstrich am Ende zählt nur die Adresse selbst
    expect(officialTarget(` ${NEW}/ `, new URL(`${NEW}/solo/`))).toBeNull();
  });

  it('schreibt nur Zugänge zur früheren Serveradresse um und behält die Welt', () => {
    const server = 'wss://quadrant-reign.softcapgames.com';
    expect(currentServerUrl('wss://5-222-85-223.sslip.io', server)).toBe(server);
    expect(currentServerUrl('wss://5-222-85-223.sslip.io/w/vega', server)).toBe(`${server}/w/vega`);
    expect(currentServerUrl('wss://alter-tunnel.example.org', server)).toBe('wss://alter-tunnel.example.org');
    expect(currentServerUrl('kaputt', server)).toBe('kaputt');
  });
});
