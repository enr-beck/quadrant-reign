import { describe, expect, it } from 'vitest';
import { parseWorldsFile, SOLO_WEB_PATH, WORLDS_FILE_FORMAT, worldWebPath } from '../src';

/**
 * Festgeschriebene Datei der ersten Fassung (Phase 165). Sie ist ein dauerhafter Vertrag: alte Oberflächen lesen neue
 * Dateien und umgekehrt. Dieses Beispiel nie ändern; neue Felder nur zusätzlich prüfen.
 */
const V1 = {
  formatVersion: 1,
  worlds: [
    { id: 'vega', name: 'Vega', path: '/w/vega', webPath: '/w/vega/', channel: 'stable', opensAt: '2027-01-01T18:00:00+01:00' },
    { id: 'prisma', name: 'Prisma', path: '/', webPath: '/w/prisma/', channel: 'edge', opensAt: null },
  ],
  solo: { webPath: '/solo/' },
};

describe('/worlds.json (Vertrag, Phase 165)', () => {
  it('liest die erste Fassung unverändert', () => {
    expect(WORLDS_FILE_FORMAT).toBe(1);
    expect(parseWorldsFile(V1)).toEqual(V1);
    expect(worldWebPath('vega')).toBe('/w/vega/');
    expect(SOLO_WEB_PATH).toBe('/solo/');
  });

  it('neue Felder und eine höhere Formatnummer stören nicht', () => {
    const next = { ...V1, formatVersion: 2, extra: true, worlds: V1.worlds.map((w) => ({ ...w, region: 'eu', channel: 'beta' })) };
    const parsed = parseWorldsFile(next)!;
    expect(parsed.worlds.map((w) => w.webPath)).toEqual(['/w/vega/', '/w/prisma/']);
    expect(parsed.worlds[0]!.channel).toBe('beta');
  });

  it('ungültige Welten fallen weg, auch Ziele auf anderen Seiten', () => {
    const bad = [null, { id: 'x' }, ...['//evil.test/', 'https://evil.test/', '/w/x', 'javascript:alert(1)'].map((webPath) => ({ ...V1.worlds[0], webPath }))];
    expect(parseWorldsFile({ ...V1, worlds: [...bad, V1.worlds[1]] })!.worlds.map((w) => w.id)).toEqual(['prisma']);
    expect(parseWorldsFile({ ...V1, solo: { webPath: '//evil.test/' } })!.solo).toBeNull();
  });

  it('kein passendes Dokument: null', () => {
    for (const v of [null, 1, [], {}, { worlds: [] }, { formatVersion: 1, worlds: {} }]) expect(parseWorldsFile(v)).toBeNull();
  });
});
