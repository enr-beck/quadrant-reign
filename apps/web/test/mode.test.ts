import { describe, expect, it, vi } from 'vitest';
import { ONLINE_KEY } from '../src/game/online';
import { SAVE_KEY } from '../src/game/persistence';
import { worldEntries } from '../src/game/worlds';
import { belongsToOverview, LAST_PLAYED_KEY, modeFromPath, rememberLastPlayed, startTarget } from '../src/mode';
import { fetchWorldsFile, loadSite } from '../src/site';
import { DEV_WORLDS_FILE, stripArea } from '../build/siteLayout';

const SERVER = 'wss://game.example';
const WORLDS = worldEntries(SERVER, [
  { id: 'vega', name: 'Vega', path: '/w/vega' },
  { id: 'prisma', name: 'Prisma', path: '/' },
]);

function storageWith(entries: Record<string, string>) {
  const data = new Map(Object.entries(entries));
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
}
const record = (url: string, active = true) => JSON.stringify({ url, active, session: 's', username: 'Cap', token: null, playerId: null, name: null });

describe('Bereiche der Seite (Phase 165)', () => {
  it('Modus aus dem Pfad', () => {
    expect(modeFromPath('/')).toEqual({ kind: 'overview' });
    expect(modeFromPath('/index.html')).toEqual({ kind: 'overview' });
    expect(modeFromPath('/quadrant-reign/')).toEqual({ kind: 'overview' });
    expect(modeFromPath('/solo/')).toEqual({ kind: 'solo' });
    expect(modeFromPath('/solo')).toEqual({ kind: 'solo' });
    expect(modeFromPath('/solowelt/')).toEqual({ kind: 'overview' });
    expect(modeFromPath('/w/vega/')).toEqual({ kind: 'world', id: 'vega' });
    expect(modeFromPath('/w/neu-2/index.html')).toEqual({ kind: 'world', id: 'neu-2' });
    expect(modeFromPath('/w/')).toEqual({ kind: 'overview' });
  });

  it('eigene Adressen der Übersicht leiten nicht weiter, Reiter des Spiels schon', () => {
    for (const hash of ['#worlds', '#gameplay', '#privacy', '#imprint', '#help', '#help/combat', '#news/0.113.0', '#account', '#import=abc']) expect(belongsToOverview(hash), hash).toBe(true);
    for (const hash of ['', '#', '#reports/12', '#chat', '#gibtsnicht']) expect(belongsToOverview(hash), hash).toBe(false);
  });
});

describe('Weiterleitung von / (Phase 165)', () => {
  const none = vi.fn(async () => []);
  it('in die zuletzt gespielte Welt nur mit Anmeldung, ins Einzelspiel nur mit Spielstand', async () => {
    expect(await startTarget(storageWith({ [LAST_PLAYED_KEY]: 'vega', [ONLINE_KEY]: record(SERVER, false) }), none)).toBe('/w/vega/');
    expect(await startTarget(storageWith({ [LAST_PLAYED_KEY]: 'vega', [SAVE_KEY]: '{}' }), none)).toBeNull();
    expect(await startTarget(storageWith({ [LAST_PLAYED_KEY]: 'solo', [SAVE_KEY]: '{}', [ONLINE_KEY]: record(SERVER) }), none)).toBe('/solo/');
    expect(await startTarget(storageWith({ [LAST_PLAYED_KEY]: 'solo', [ONLINE_KEY]: record(SERVER) }), none)).toBeNull();
    expect(await startTarget(storageWith({ [LAST_PLAYED_KEY]: '//evil.test', [ONLINE_KEY]: record(SERVER) }), none)).toBeNull();
    expect(none).toHaveBeenCalledTimes(1);
  });

  it('ohne Eintrag (vor Phase 165): laufende Online-Partie vor Spielstand vor gespeicherter Anmeldung', async () => {
    const worlds = async () => WORLDS;
    expect(await startTarget(storageWith({ [ONLINE_KEY]: record(SERVER), [SAVE_KEY]: '{}' }), worlds)).toBe('/w/prisma/');
    expect(await startTarget(storageWith({ [ONLINE_KEY]: record(`${SERVER}/w/vega`, false), [SAVE_KEY]: '{}' }), worlds)).toBe('/solo/');
    expect(await startTarget(storageWith({ [ONLINE_KEY]: record(`${SERVER}/w/vega`, false) }), worlds)).toBe('/w/vega/');
    expect(await startTarget(storageWith({ [ONLINE_KEY]: record('ws://anders') }), worlds)).toBeNull();
    expect(await startTarget(storageWith({}), worlds)).toBeNull();
    expect(await startTarget(null, worlds)).toBeNull();
  });

  it('merkt sich Welt oder Einzelspiel, die Übersicht nicht', () => {
    const s = storageWith({});
    rememberLastPlayed(s, { kind: 'world', id: 'vega' });
    rememberLastPlayed(s, { kind: 'overview' });
    expect(s.data.get('quadrant-reign.last-world')).toBe('vega');
    rememberLastPlayed(s, { kind: 'solo' });
    expect(s.data.get('quadrant-reign.last-world')).toBe('solo');
  });
});

describe('Weltliste der Seite (Phase 165)', () => {
  const missing = async () => null;
  it('liest /worlds.json ungecacht; fehlt sie oder ist sie ungültig, null', async () => {
    const urls: string[] = [];
    const ok = await fetchWorldsFile(async (url) => (urls.push(url), { ok: true, json: async () => DEV_WORLDS_FILE }), SERVER, 5);
    expect(urls).toEqual(['/worlds.json?t=5']);
    expect(ok).toEqual({ worlds: [{ id: 'test', name: 'Testwelt', path: '/', url: SERVER, webPath: '/w/test/' }], solo: '/solo/' });
    expect(await fetchWorldsFile(async () => ({ ok: false, json: async () => DEV_WORLDS_FILE }), SERVER)).toBeNull();
    expect(await fetchWorldsFile(async () => ({ ok: true, json: async () => ({}) }), SERVER)).toBeNull();
    expect(await fetchWorldsFile(async () => Promise.reject(new Error('offline')), SERVER)).toBeNull();
  });

  it('mit Datei alle Welten, auch wenn der Server nichts sagt', async () => {
    const server = vi.fn(async () => []);
    const site = await loadSite({ kind: 'world', id: 'vega' }, { file: async () => ({ worlds: WORLDS, solo: '/solo/' }), server });
    expect(site).toMatchObject({ worlds: WORLDS, world: WORLDS[0], solo: '/solo/' });
    expect(server).not.toHaveBeenCalled();
  });

  it('ohne Datei nur die eigene Welt mit der Adresse vom Spielserver, sonst nach dem Pfad', async () => {
    const known = await loadSite({ kind: 'world', id: 'prisma' }, { file: missing, server: async () => WORLDS });
    expect(known).toMatchObject({ worlds: [WORLDS[1]], world: { url: SERVER }, solo: null });
    const guessed = await loadSite({ kind: 'world', id: 'vega' }, { file: missing, server: async () => [] });
    expect(guessed.world).toMatchObject({ id: 'vega', name: 'Vega', path: '/w/vega', webPath: '/w/vega/' });
    expect(guessed.worlds).toHaveLength(1);
    expect(await loadSite({ kind: 'overview' }, { file: missing, server: async () => WORLDS })).toMatchObject({ worlds: WORLDS, world: null, solo: '/solo/' });
    expect((await loadSite({ kind: 'solo' }, { file: missing, server: async () => WORLDS })).worlds).toEqual([]);
  });

  it('Dev-Server: Dateien der App liegen unter jedem Bereich', () => {
    expect(stripArea('/w/test/')).toBe('/');
    expect(stripArea('/w/test/version.json?t=1')).toBe('/version.json?t=1');
    expect(stripArea('/solo/icons/icon.svg')).toBe('/icons/icon.svg');
    expect(stripArea('/src/solo/x.ts')).toBe('/src/solo/x.ts');
  });
});
