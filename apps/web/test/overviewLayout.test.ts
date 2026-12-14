import { describe, expect, it } from 'vitest';
import {
  OVERVIEW_LAYOUT_KEY,
  OVERVIEW_PANELS,
  defaultOverviewLayout,
  loadOverviewLayout,
  moveOverviewPanel,
  saveOverviewLayout,
  setOverviewHidden,
  setOverviewSpan,
} from '../src/game/overviewLayout';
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

describe('Anordnung der Kommandozentrale', () => {
  it('Standard: Imperium zuerst, auf breiten Bildschirmen der Auftrag', () => {
    expect(defaultOverviewLayout(false).map((p) => p.id)).toEqual([...OVERVIEW_PANELS]);
    expect(defaultOverviewLayout(true)[0]).toEqual({ id: 'quest', span: 3 });
  });

  it('verschiebt Panels und ändert die Breite', () => {
    let layout = defaultOverviewLayout(false);
    layout = moveOverviewPanel(layout, 'queue', -1);
    expect(layout.map((p) => p.id).slice(0, 3)).toEqual(['empire', 'queue', 'quest']);
    expect(moveOverviewPanel(layout, 'empire', -1)).toBe(layout);
    expect(moveOverviewPanel(layout, 'history', 1)).toBe(layout);
    layout = setOverviewSpan(layout, 'fleets', 2);
    expect(layout.find((p) => p.id === 'fleets')?.span).toBe(2);
  });

  it('speichert, lädt und setzt zurück', () => {
    const storage = memoryStorage();
    expect(loadOverviewLayout(storage)).toBeNull();
    const layout = setOverviewSpan(moveOverviewPanel(defaultOverviewLayout(false), 'history', -1), 'empire', 1);
    saveOverviewLayout(storage, layout);
    expect(loadOverviewLayout(storage)).toEqual(layout);
    saveOverviewLayout(storage, null);
    expect(storage.data.has(OVERVIEW_LAYOUT_KEY)).toBe(false);
  });

  it('verwirft Unsinn und ergänzt fehlende Panels am Ende', () => {
    const storage = memoryStorage();
    storage.setItem(OVERVIEW_LAYOUT_KEY, JSON.stringify([{ id: 'recent', span: 2 }, { id: 'recent', span: 1 }, { id: 'nope', span: 1 }, { id: 'queue', span: 7 }, 5]));
    const layout = loadOverviewLayout(storage)!;
    expect(layout.slice(0, 2)).toEqual([{ id: 'recent', span: 2 }, { id: 'queue', span: 1 }]);
    expect(layout.map((p) => p.id).sort()).toEqual([...OVERVIEW_PANELS].sort());
    storage.setItem(OVERVIEW_LAYOUT_KEY, '{kaputt');
    expect(loadOverviewLayout(storage)).toBeNull();
  });

  it('blendet Panels aus und ein, Platz und Breite bleiben (0.92.2)', () => {
    let layout = setOverviewSpan(defaultOverviewLayout(false), 'fleets', 2);
    expect(layout.some((p) => p.hidden)).toBe(false);
    layout = setOverviewHidden(layout, 'fleets', true);
    expect(layout[3]).toEqual({ id: 'fleets', span: 2, hidden: true });
    // Breite ändern lässt das Panel ausgeblendet
    expect(setOverviewSpan(layout, 'fleets', 1)[3]).toEqual({ id: 'fleets', span: 1, hidden: true });
    layout = setOverviewHidden(layout, 'fleets', false);
    expect(layout[3]).toEqual({ id: 'fleets', span: 2 });
  });

  it('merkt ausgeblendete Panels; alte Anordnungen ohne Flag bleiben sichtbar (0.92.2)', () => {
    const storage = memoryStorage();
    const layout = setOverviewHidden(setOverviewHidden(defaultOverviewLayout(false), 'history', true), 'quest', true);
    saveOverviewLayout(storage, layout);
    expect(loadOverviewLayout(storage)).toEqual(layout);
    storage.setItem(OVERVIEW_LAYOUT_KEY, JSON.stringify([{ id: 'recent', span: 2 }, { id: 'queue', span: 1, hidden: 'ja' }]));
    expect(loadOverviewLayout(storage)!.some((p) => p.hidden)).toBe(false);
  });
});
