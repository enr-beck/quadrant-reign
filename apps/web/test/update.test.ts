import { describe, expect, it } from 'vitest';
import { CURRENT_BUILD, fetchBuildInfo, newerBuild, parseBuildInfo, reloadHref, VERSION_URL } from '../src/update';

const ok = (data: unknown) => async () => ({ ok: true, json: async () => data });

describe('Update-Prüfung', () => {
  it('die eingebaute Kennung kommt aus der Build-Konfiguration', () => {
    expect(CURRENT_BUILD).toEqual({ version: '0.0.0-test', build: 'test-build' });
  });

  it('parseBuildInfo akzeptiert nur Version und nicht leeren Build als Text', () => {
    expect(parseBuildInfo({ version: '0.16.0', build: 'abc' })).toEqual({ version: '0.16.0', build: 'abc' });
    for (const bad of [null, 'x', 1, {}, { version: '0.16.0' }, { version: 1, build: 'abc' }, { version: '0.16.0', build: '' }]) {
      expect(parseBuildInfo(bad)).toBeNull();
    }
  });

  it('fetchBuildInfo lädt ohne Cache mit eigener Adresse je Abruf', async () => {
    const calls: [string, RequestInit][] = [];
    const info = await fetchBuildInfo(async (url, init) => {
      calls.push([url, init]);
      return { ok: true, json: async () => ({ version: '0.16.0', build: 'abc' }) };
    }, 42);
    expect(info).toEqual({ version: '0.16.0', build: 'abc' });
    expect(calls).toEqual([[`${VERSION_URL}?t=42`, { cache: 'no-store' }]]);
  });

  it('fetchBuildInfo liefert bei Fehlern null statt zu werfen', async () => {
    expect(await fetchBuildInfo(async () => ({ ok: false, json: async () => ({}) }))).toBeNull();
    expect(await fetchBuildInfo(async () => { throw new Error('offline'); })).toBeNull();
    expect(await fetchBuildInfo(async () => ({ ok: true, json: async () => { throw new SyntaxError('kein JSON'); } }))).toBeNull();
    expect(await fetchBuildInfo(ok({ version: '0.16.0' }))).toBeNull();
  });

  it('newerBuild meldet nur einen anderen Build', () => {
    const current = { version: '0.15.0', build: 'aaa' };
    expect(newerBuild(current, null)).toBeNull();
    expect(newerBuild(current, { version: '0.15.0', build: 'aaa' })).toBeNull();
    expect(newerBuild(current, { version: '0.16.0', build: 'bbb' })).toEqual({ version: '0.16.0', build: 'bbb' });
    // Neuer Build derselben Version (z. B. manuelle Veröffentlichung) zählt auch
    expect(newerBuild(current, { version: '0.15.0', build: 'ccc' })).toEqual({ version: '0.15.0', build: 'ccc' });
  });

  it('reloadHref: relative Adresse mit dem Build, kodiert, öffnet die Neuigkeiten der Version', () => {
    expect(reloadHref({ version: '0.16.0', build: 'abc123' })).toBe('?v=abc123#news/0.16.0');
    expect(reloadHref({ version: '0.16.0', build: 'a b&c' })).toBe('?v=a%20b%26c#news/0.16.0');
    expect(reloadHref({ version: '1 2', build: 'x' })).toBe('?v=x#news/1%202');
  });
});
