import { describe, expect, it } from 'vitest';
import { advanceTick } from '@star-attack/game-core';
import { clearSession, loadSession, SAVE_KEY, saveSession, type StorageLike } from '../src/game/persistence';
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
    saveSession(storage, { ...s, state: { ...s.state, version: 1 as unknown as 2 } }, 0);
    expect(loadSession(storage)).toEqual({ status: 'incompatible', version: 1 });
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
