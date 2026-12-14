import { defaultOverviewLayout, OVERVIEW_PANELS } from '@quadrant-reign/game-core';
import { describe, expect, it } from 'vitest';
import {
  clearLegacyOverviewLayout,
  loadLegacyOverviewLayout,
  loadSeenTick,
  OVERVIEW_LAYOUT_KEY,
  OVERVIEW_SEEN_KEY,
  saveSeenTick,
} from '../src/game/overviewLayout';
import { tickTimeEstimate } from '../src/game/progress';
import type { StorageLike } from '../src/game/persistence';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

/**
 * Seit Phase 122 liegt die Anordnung am Imperium (Format und Prüfung: game-core `test/overviewLayout.test.ts`).
 * Der Browser-Eintrag bis Phase 121 wird nur noch einmalig gelesen und übernommen.
 */
describe('Anordnung der Kommandozentrale: Übernahme aus dem Browser', () => {
  it('liest die Liste bis 0.93.0: Unsinn fällt weg, Leerlauf wieder sichtbar, fehlende Panels am Ende', () => {
    const storage = memoryStorage();
    storage.setItem(OVERVIEW_LAYOUT_KEY, JSON.stringify([{ id: 'recent', span: 2 }, { id: 'recent', span: 1 }, { id: 'nope', span: 1 }, { id: 'queue', span: 7 }, 5, { id: 'idle', span: 1, hidden: true }]));
    const layout = loadLegacyOverviewLayout(storage)!;
    expect(layout.slice(0, 3)).toEqual([{ id: 'recent', span: 2 }, { id: 'queue', span: 1 }, { id: 'idle', span: 1 }]);
    expect(layout.map((p) => p.id).sort()).toEqual([...OVERVIEW_PANELS].sort());
    expect(layout.find((p) => p.id === 'notes')?.hidden).toBe(true);
  });

  it('liest Version 2 (Phase 121): ausgeblendeter Leerlauf bleibt', () => {
    const storage = memoryStorage();
    const panels = defaultOverviewLayout(false).map((p) => (p.id === 'idle' ? { ...p, hidden: true as const } : p));
    storage.setItem(OVERVIEW_LAYOUT_KEY, JSON.stringify({ version: 2, panels }));
    expect(loadLegacyOverviewLayout(storage)).toEqual(panels);
  });

  it('ohne, mit kaputtem oder unbekanntem Eintrag null; Entfernen', () => {
    const storage = memoryStorage();
    expect(loadLegacyOverviewLayout(storage)).toBeNull();
    storage.setItem(OVERVIEW_LAYOUT_KEY, '{kaputt');
    expect(loadLegacyOverviewLayout(storage)).toBeNull();
    storage.setItem(OVERVIEW_LAYOUT_KEY, JSON.stringify({ version: 99, panels: [] }));
    expect(loadLegacyOverviewLayout(storage)).toBeNull();
    clearLegacyOverviewLayout(storage);
    expect(storage.data.has(OVERVIEW_LAYOUT_KEY)).toBe(false);
    expect(loadLegacyOverviewLayout(null)).toBeNull();
  });
});

describe('„Neu“ unter „Letzte Ereignisse“ (Phase 122)', () => {
  it('merkt den zuletzt gesehenen Tick je Imperium; späterer Tick (neue Partie) zählt nicht', () => {
    const storage = memoryStorage();
    expect(loadSeenTick(storage, 'empire-01', 10)).toBeNull();
    saveSeenTick(storage, 'empire-01', 8);
    saveSeenTick(storage, 'empire-02', 3);
    expect(loadSeenTick(storage, 'empire-01', 10)).toBe(8);
    expect(loadSeenTick(storage, 'empire-02', 10)).toBe(3);
    expect(loadSeenTick(storage, 'empire-01', 5)).toBeNull();
    storage.setItem(OVERVIEW_SEEN_KEY, '[1]');
    expect(loadSeenTick(storage, 'empire-01', 10)).toBeNull();
  });

  it('ungefährer Zeitpunkt eines vergangenen Ticks online', () => {
    expect(tickTimeEstimate(10, 10, 100_000, 30_000)).toBe(70_000);
    expect(tickTimeEstimate(8, 10, 100_000, 30_000)).toBe(10_000);
    expect(tickTimeEstimate(11, 10, 100_000, 30_000)).toBeNull();
    expect(tickTimeEstimate(8, 10, null, 30_000)).toBeNull();
  });
});
