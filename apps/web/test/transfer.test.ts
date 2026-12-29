import { describe, expect, it } from 'vitest';
import { ONLINE_KEY } from '../src/game/online';
import { SAVE_KEY } from '../src/game/persistence';
import {
  applyTransfer,
  collectTransfer,
  decodeTransfer,
  encodeTransfer,
  importFromHash,
  MAX_TRANSFER_LENGTH,
  saveConflict,
  transferUrl,
} from '../src/move/transfer';

/** Speicher-Attrappe mit `length`/`key` wie localStorage. */
function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    dump: () => Object.fromEntries(map),
  };
}

const SERVER = 'wss://spiel.example.org';
const record = (extra: object) =>
  JSON.stringify({ url: 'wss://server', active: true, session: null, username: null, token: null, playerId: null, name: 'Alpha', ...extra });

describe('Umzug (Phase 138)', () => {
  it('nimmt nur Einträge des Spiels mit, keine fremden Seiten unter derselben Adresse', () => {
    const storage = memoryStorage({ [SAVE_KEY]: '{"x":1}', 'quadrant-reign.settings': '{}', 'andere-seite.daten': 'x' });
    expect(collectTransfer(storage, SERVER)).toEqual({ [SAVE_KEY]: '{"x":1}', 'quadrant-reign.settings': '{}' });
  });

  it('lässt die Sitzung eines Kontos zurück, behält aber das Token eines Imperiums ohne Konto', () => {
    expect(collectTransfer(memoryStorage({ [ONLINE_KEY]: record({ session: 'geheim', username: 'Cap' }) }), SERVER)).toEqual({});
    const legacy = collectTransfer(memoryStorage({ [ONLINE_KEY]: record({ token: 't-1', playerId: 'empire-02' }) }), SERVER);
    expect(JSON.parse(legacy[ONLINE_KEY]!)).toMatchObject({ token: 't-1', playerId: 'empire-02', session: null, username: null });
  });

  it('nennt im mitgenommenen Zugang die heutige Serveradresse (Phase 172)', () => {
    const taken = collectTransfer(memoryStorage({ [ONLINE_KEY]: record({ url: 'wss://5-222-85-223.sslip.io/w/vega', token: 't-1' }) }), SERVER);
    expect(JSON.parse(taken[ONLINE_KEY]!)).toMatchObject({ url: `${SERVER}/w/vega`, token: 't-1' });
  });

  it('packt und entpackt verlustfrei; Kaputtes und Fremdes ergibt null', async () => {
    const entries = { [SAVE_KEY]: JSON.stringify({ big: 'ä'.repeat(50_000) }), 'quadrant-reign.seen': '7' };
    const encoded = await encodeTransfer(entries);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(encoded.length).toBeLessThan(5_000);
    expect(await decodeTransfer(encoded)).toEqual(entries);
    expect(await decodeTransfer('kaputt')).toBeNull();
    expect(await decodeTransfer(await encodeTransfer({ 'fremd.key': 'x' }))).toBeNull();
  });

  it('baut die Ziel-URL mit Fragment und liest es wieder aus', () => {
    expect(transferUrl('https://neu.example/', 'abc')).toBe('https://neu.example/#import=abc');
    expect(transferUrl('https://neu.example', 'x'.repeat(MAX_TRANSFER_LENGTH + 1))).toBeNull();
    expect(importFromHash('#import=abc')).toBe('abc');
    expect(importFromHash('#import=')).toBeNull();
    expect(importFromHash('#galaxy')).toBeNull();
  });

  it('übernimmt nur Fehlendes; das Einzelspiel ersetzt es nur auf Wunsch', () => {
    const entries = { [SAVE_KEY]: 'alt', 'quadrant-reign.settings': 'mitgebracht', 'quadrant-reign.seen': '3' };
    const empty = memoryStorage();
    expect(saveConflict(empty, entries)).toBe(false);
    expect(applyTransfer(empty, entries, false)).toBe(3);
    expect(empty.dump()).toEqual(entries);

    const here = () => memoryStorage({ [SAVE_KEY]: 'hier', 'quadrant-reign.settings': 'hiesig' });
    expect(saveConflict(here(), entries)).toBe(true);
    const keep = here();
    applyTransfer(keep, entries, false);
    expect(keep.dump()).toEqual({ [SAVE_KEY]: 'hier', 'quadrant-reign.settings': 'hiesig', 'quadrant-reign.seen': '3' });
    const take = here();
    applyTransfer(take, entries, true);
    expect(take.dump()).toEqual({ [SAVE_KEY]: 'alt', 'quadrant-reign.settings': 'hiesig', 'quadrant-reign.seen': '3' });
  });
});
