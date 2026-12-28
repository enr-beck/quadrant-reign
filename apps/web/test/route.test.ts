import { describe, expect, it } from 'vitest';
import { GAMEPLAY_HASH, legalHash, parseRoute, routeHash } from '../src/route';
import { TAB_IDS } from '../src/tabs';

describe('Adressen der Ansichten', () => {
  it('jeder Reiter hat einen Hash, der wieder auf ihn führt', () => {
    for (const tab of TAB_IDS) {
      expect(routeHash(tab)).toBe(`#${tab}`);
      expect(parseRoute(routeHash(tab))).toEqual({ kind: 'tab', tab });
    }
  });

  it('Hilfe-Thema als Unterziel', () => {
    expect(routeHash('help', 'combat')).toBe('#help/combat');
    expect(parseRoute('#help/combat')).toEqual({ kind: 'tab', tab: 'help', sub: 'combat' });
    expect(parseRoute('#help/')).toEqual({ kind: 'tab', tab: 'help' });
  });

  it('Unterziele werden kodiert und wieder dekodiert', () => {
    const hash = routeHash('help', 'a b/c');
    expect(hash).toBe('#help/a%20b/c');
    expect(parseRoute(hash)).toEqual({ kind: 'tab', tab: 'help', sub: 'a b/c' });
    expect(parseRoute('#help/%E0%A4%A')).toEqual({ kind: 'tab', tab: 'help' });
  });

  it('alte Sprungmarken der Hilfe führen zum Thema', () => {
    expect(parseRoute('#help-protection')).toEqual({ kind: 'tab', tab: 'help', sub: 'protection' });
  });

  it('Spielanleitung', () => {
    expect(parseRoute(GAMEPLAY_HASH)).toEqual({ kind: 'gameplay' });
  });

  it('leerer oder unbekannter Hash zeigt nichts Bestimmtes', () => {
    for (const hash of ['', '#', 'unbekannt', '#unbekannt', '#Market', '#__proto__', '#constructor', '#gameplay/x']) {
      expect(parseRoute(hash), hash).toEqual({ kind: 'none' });
    }
  });

  it('auch ohne führendes #', () => {
    expect(parseRoute('market')).toEqual({ kind: 'tab', tab: 'market' });
  });
});

describe('rechtliche Seiten (Phase 138)', () => {
  it('#privacy, #imprint und #licenses sind eigene Seiten, keine Reiter', () => {
    expect(parseRoute(legalHash('privacy'))).toEqual({ kind: 'legal', page: 'privacy' });
    expect(parseRoute('#imprint')).toEqual({ kind: 'legal', page: 'imprint' });
    expect(parseRoute('#licenses')).toEqual({ kind: 'legal', page: 'licenses' });
    expect(parseRoute('#imprint/x')).toEqual({ kind: 'none' });
  });
});
