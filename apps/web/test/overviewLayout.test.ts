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
    expect(layout.map((p) => p.id).slice(0, 4)).toEqual(['empire', 'quest', 'queue', 'idle']);
    expect(moveOverviewPanel(layout, 'empire', -1)).toBe(layout);
    expect(moveOverviewPanel(layout, 'notes', 1)).toBe(layout);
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
    const fleets = () => layout.find((p) => p.id === 'fleets');
    expect(fleets()?.hidden).toBeUndefined();
    layout = setOverviewHidden(layout, 'fleets', true);
    expect(fleets()).toEqual({ id: 'fleets', span: 2, hidden: true });
    // Breite ändern lässt das Panel ausgeblendet
    expect(setOverviewSpan(layout, 'fleets', 1).find((p) => p.id === 'fleets')).toEqual({ id: 'fleets', span: 1, hidden: true });
    layout = setOverviewHidden(layout, 'fleets', false);
    expect(fleets()).toEqual({ id: 'fleets', span: 2 });
  });

  it('merkt ausgeblendete Panels; alte Anordnungen ohne Flag bleiben sichtbar (0.92.2)', () => {
    const storage = memoryStorage();
    const layout = setOverviewHidden(setOverviewHidden(defaultOverviewLayout(false), 'history', true), 'quest', true);
    saveOverviewLayout(storage, layout);
    expect(loadOverviewLayout(storage)).toEqual(layout);
    storage.setItem(OVERVIEW_LAYOUT_KEY, JSON.stringify([{ id: 'recent', span: 2 }, { id: 'queue', span: 1, hidden: 'ja' }, { id: 'idle', span: 1 }]));
    expect(loadOverviewLayout(storage)!.slice(0, 3).some((p) => p.hidden)).toBe(false);
  });

  it('optionale Panels sind anfangs ausgeblendet, auch in älteren Anordnungen; Leerlauf sichtbar (Phase 121)', () => {
    const optional = ['threats', 'forecast', 'ranking', 'market', 'notes'];
    expect(defaultOverviewLayout(false).find((p) => p.id === 'idle')).toEqual({ id: 'idle', span: 3 });
    expect(defaultOverviewLayout(false).filter((p) => p.hidden).map((p) => p.id)).toEqual(optional);
    expect(defaultOverviewLayout(true).filter((p) => p.hidden).map((p) => p.id).sort()).toEqual([...optional].sort());
    const storage = memoryStorage();
    storage.setItem(OVERVIEW_LAYOUT_KEY, JSON.stringify(['empire', 'quest', 'queue', 'fleets', 'recent', 'history'].map((id) => ({ id, span: 1 }))));
    const layout = loadOverviewLayout(storage)!;
    // fehlende Panels kommen ans Ende: Leerlauf sichtbar, die übrigen ausgeblendet
    expect(layout.slice(6)).toEqual([{ id: 'idle', span: 3 }, ...optional.map((id) => ({ id, span: 1, hidden: true }))]);
  });

  it('speichert mit Version; ältere Listen zeigen Leerlauf einmalig wieder an (Phase 121)', () => {
    const storage = memoryStorage();
    const hiddenIdle = setOverviewHidden(defaultOverviewLayout(false), 'idle', true);
    saveOverviewLayout(storage, hiddenIdle);
    expect(JSON.parse(storage.data.get(OVERVIEW_LAYOUT_KEY)!)).toEqual({ version: 2, panels: hiddenIdle });
    // Im neuen Format bleibt Leerlauf ausgeblendet, wenn der Spieler es so gewählt hat
    expect(loadOverviewLayout(storage)!.find((p) => p.id === 'idle')?.hidden).toBe(true);
    // Liste aus 0.93.0: Leerlauf war dort beim ersten „Anordnen“ ausgeblendet gespeichert, andere Flags bleiben
    storage.setItem(OVERVIEW_LAYOUT_KEY, JSON.stringify([{ id: 'idle', span: 1, hidden: true }, { id: 'notes', span: 1, hidden: true }, { id: 'quest', span: 3, hidden: true }]));
    const legacy = loadOverviewLayout(storage)!;
    expect(legacy.slice(0, 3)).toEqual([{ id: 'idle', span: 1 }, { id: 'notes', span: 1, hidden: true }, { id: 'quest', span: 3, hidden: true }]);
    // Unbekannte Version: wie ohne Anordnung
    storage.setItem(OVERVIEW_LAYOUT_KEY, JSON.stringify({ version: 99, panels: [] }));
    expect(loadOverviewLayout(storage)).toBeNull();
  });
});
