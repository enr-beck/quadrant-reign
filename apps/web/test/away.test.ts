import { describe, expect, it } from 'vitest';
import { getPlayerView, seenMarker, STANDARD_BUILD_TICKS } from '@quadrant-reign/game-core';
import { alertTitle, AWAY_KEY, AWAY_MIN_TICKS, awayGameKey, awaySummaryFor, loadMarker, saveMarker } from '../src/game/away';
import type { StorageLike } from '../src/game/persistence';
import { createSession } from '../src/game/setup';
import { nextTurnState } from '../src/game/useGame';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('Lesemarke', () => {
  it('Schlüssel je Server und Imperium, im Einzelspiel einer', () => {
    expect(awayGameKey({ serverUrl: 'ws://a' }, 'empire-01')).toBe('online|ws://a|empire-01');
    expect(awayGameKey(null, 'empire-01')).toBe('local');
  });

  it('speichert und lädt Marken getrennt je Partie', () => {
    const storage = memoryStorage();
    expect(loadMarker(storage, 'local')).toBeNull();
    saveMarker(storage, 'local', { tick: 5, eventId: 12 });
    saveMarker(storage, 'online|ws://a|empire-02', { tick: 9, eventId: -1 });
    expect(loadMarker(storage, 'local')).toEqual({ tick: 5, eventId: 12 });
    expect(loadMarker(storage, 'online|ws://a|empire-02')).toEqual({ tick: 9, eventId: -1 });
  });

  it('übersteht kaputte Daten und Prototyp-Schlüssel', () => {
    const storage = memoryStorage();
    storage.setItem(AWAY_KEY, '{kaputt');
    expect(loadMarker(storage, 'local')).toBeNull();
    storage.setItem(AWAY_KEY, JSON.stringify({ local: { tick: 'x', eventId: 1 }, other: { tick: 1, eventId: 2 } }));
    expect(loadMarker(storage, 'local')).toBeNull();
    expect(loadMarker(storage, 'other')).toEqual({ tick: 1, eventId: 2 });
    expect(loadMarker(storage, 'toString')).toBeNull();
    saveMarker(storage, '__proto__', { tick: 1, eventId: 1 });
    expect(loadMarker(storage, '__proto__')).toEqual({ tick: 1, eventId: 1 });
    expect(({} as Record<string, unknown>).tick).toBeUndefined();
  });

  it('schreibt nur bei Änderung', () => {
    let writes = 0;
    const inner = memoryStorage();
    const storage: StorageLike = { ...inner, setItem: (k, v) => { writes++; inner.setItem(k, v); } };
    saveMarker(storage, 'local', { tick: 1, eventId: 1 });
    saveMarker(storage, 'local', { tick: 1, eventId: 1 });
    expect(writes).toBe(1);
  });
});

describe('Zusammenfassung beim Zurückkehren', () => {
  let s = createSession({ playerName: 'Test', race: 'terran', opponents: 1, seed: 3 });
  const start = seenMarker(getPlayerView(s.state, s.playerId));
  // länger als eine Bauzeit, damit die KI-Gegner fertig werden und sich die Rangliste bewegt
  for (let t = 0; t < STANDARD_BUILD_TICKS + 10; t++) s = nextTurnState(s);
  const view = getPlayerView(s.state, s.playerId);

  it('erst ab AWAY_MIN_TICKS und mit Neuigkeiten', () => {
    expect(awaySummaryFor(view, null)).toBeNull();
    expect(awaySummaryFor(view, { tick: view.tick - (AWAY_MIN_TICKS - 1), eventId: -1 })).toBeNull();
    const summary = awaySummaryFor(view, start);
    expect(summary).not.toBeNull();
    expect(summary!.fromTick).toBe(start.tick);
    expect(summary!.toTick).toBe(view.tick);
  });

  it('eine Marke aus der Zukunft (neue Partie) zählt nicht', () => {
    expect(awaySummaryFor(view, { tick: view.tick + 50, eventId: 999 })).toBeNull();
  });

  it('nichts Neues seit der Marke: keine Zusammenfassung', () => {
    const later = seenMarker(view);
    expect(awaySummaryFor(view, { ...later, tick: view.tick - AWAY_MIN_TICKS })).toBeNull();
  });
});

describe('Tab-Titel', () => {
  it('zeigt neue Angriffe vorne an', () => {
    expect(alertTitle('Quadrant Reign', 0)).toBe('Quadrant Reign');
    expect(alertTitle('Quadrant Reign', 2)).toBe('(2) Quadrant Reign');
  });
});
