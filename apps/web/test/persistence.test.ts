import { describe, expect, it } from 'vitest';
import { advanceTick, STATE_VERSION } from '@quadrant-reign/game-core';
import {
  clearSession,
  LEGACY_STORAGE_KEYS,
  loadSession,
  migrateLegacyKeys,
  SAVE_KEY,
  saveSession,
  type StorageLike,
} from '../src/game/persistence';
import { ONLINE_KEY } from '../src/game/online';
import { createSession } from '../src/game/setup';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const session = () => createSession({ playerName: 'Test', race: 'terran', opponents: 3, seed: 42 });

describe('persistence', () => {
  it('speichert und lädt einen Spielstand verlustfrei', () => {
    const storage = memoryStorage();
    const s = { ...session(), autoTickSeconds: 15 as const };
    s.state = advanceTick(s.state);
    saveSession(storage, s, 1000);
    expect(loadSession(storage)).toEqual({ status: 'ok', session: s });
  });

  it('meldet fehlende Spielstände', () => {
    expect(loadSession(memoryStorage())).toEqual({ status: 'none' });
  });

  it('erkennt defekte Daten', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, '{kaputt');
    expect(loadSession(storage).status).toBe('corrupt');
    storage.setItem(SAVE_KEY, JSON.stringify({ format: 1, session: { state: {}, playerId: 'x' } }));
    expect(loadSession(storage).status).toBe('incompatible');
  });

  it('verwirft Stände mit anderer STATE_VERSION', () => {
    const storage = memoryStorage();
    const s = session();
    saveSession(storage, { ...s, state: { ...s.state, version: 1 as unknown as typeof STATE_VERSION } }, 0);
    expect(loadSession(storage)).toEqual({ status: 'incompatible', version: 1 });
  });

  it('hebt Stände der Version 2 an (Forschungsbaum: neue Forschungen mit Stufe 0)', () => {
    const storage = memoryStorage();
    const s = session();
    const empires = Object.fromEntries(
      Object.entries(s.state.empires).map(([id, e]) => {
        const { hyperdrive: _h, ...research } = e.research;
        return [id, { ...e, research }];
      }),
    );
    saveSession(storage, { ...s, state: { ...s.state, version: 2 as unknown as typeof STATE_VERSION, empires: empires as typeof s.state.empires } }, 0);
    const r = loadSession(storage);
    expect(r.status).toBe('ok');
    if (r.status !== 'ok') return;
    expect(r.session.state.version).toBe(STATE_VERSION);
    expect(r.session.state.empires[s.playerId]!.research.hyperdrive).toBe(0);
  });

  it('setzt ungültige Auto-Tick-Werte auf 0 zurück', () => {
    const storage = memoryStorage();
    saveSession(storage, { ...session(), autoTickSeconds: 7 as unknown as 0 }, 0);
    const r = loadSession(storage);
    expect(r.status === 'ok' && r.session.autoTickSeconds).toBe(0);
  });

  it('clearSession löscht den Spielstand', () => {
    const storage = memoryStorage();
    saveSession(storage, session(), 0);
    clearSession(storage);
    expect(storage.data.size).toBe(0);
  });
});

describe('Übernahme alter Schlüssel (Arbeitstitel)', () => {
  it('verschiebt Spielstand und Online-Zugang auf die neuen Schlüssel', () => {
    const storage = memoryStorage();
    const s = session();
    saveSession(storage, s, 1);
    const saved = storage.getItem(SAVE_KEY)!;
    storage.removeItem(SAVE_KEY);
    storage.setItem('star-attack2.save', saved);
    storage.setItem('star-attack2.online', '{"x":1}');

    migrateLegacyKeys(storage);
    expect(loadSession(storage)).toEqual({ status: 'ok', session: s });
    expect(storage.getItem(ONLINE_KEY)).toBe('{"x":1}');
    expect(storage.getItem('star-attack2.save')).toBeNull();
    expect(storage.getItem('star-attack2.online')).toBeNull();
  });

  it('überschreibt keine vorhandenen neuen Stände', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, 'neu');
    storage.setItem('star-attack2.save', 'alt');
    migrateLegacyKeys(storage);
    expect(storage.getItem(SAVE_KEY)).toBe('neu');
    expect(storage.getItem('star-attack2.save')).toBeNull();
  });

  it('zeigt auf die aktuell verwendeten Schlüssel', () => {
    expect([...new Set(Object.values(LEGACY_STORAGE_KEYS))].sort()).toEqual([ONLINE_KEY, SAVE_KEY].sort());
    expect(Object.keys(LEGACY_STORAGE_KEYS)).toContain('void-dominion.save');
  });
});
