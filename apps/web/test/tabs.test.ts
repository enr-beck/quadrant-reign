import { describe, expect, it } from 'vitest';
import { KEY_TABS, keyOfTab, ONLINE_ONLY_TABS, tabForKey, type KeyPress } from '../src/tabs';

const press = (code: string, change: Partial<KeyPress> = {}): KeyPress => ({ code, key: code.replace(/^(Digit|Numpad)/, ''), altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, repeat: false, ...change });

describe('Zifferntasten für die Reiter (Phase 164)', () => {
  it('zehn Reiter, die es auch im Einzelspiel gibt; 0 ist der zehnte', () => {
    expect(KEY_TABS).toEqual(['overview', 'quadrants', 'shipyard', 'research', 'queue', 'galaxy', 'calculator', 'reports', 'market', 'ranking']);
    for (const id of ONLINE_ONLY_TABS) expect(keyOfTab(id)).toBeNull();
    for (const id of KEY_TABS) expect(tabForKey(press(`Digit${keyOfTab(id)}`))).toBe(id);
    expect(keyOfTab('ranking')).toBe('0');
  });

  it('obere Reihe nach Lage der Taste, Ziffernblock nur mit Num-Lock', () => {
    expect(tabForKey(press('Digit1', { key: '&' }))).toBe('overview');
    expect(tabForKey(press('Numpad6'))).toBe('galaxy');
    expect(tabForKey(press('Numpad6', { key: 'ArrowRight' }))).toBeNull();
    expect(tabForKey(press('KeyA', { key: 'a' }))).toBeNull();
  });

  it('nicht mit Zusatztasten und nicht bei gehaltener Taste', () => {
    for (const change of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { repeat: true }]) expect(tabForKey(press('Digit2', change))).toBeNull();
  });
});
