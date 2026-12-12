import { describe, expect, it } from 'vitest';
import { RACE_IDS } from '@quadrant-reign/game-core';
import { raceSpecialShip } from '../src/game/text';
import { createI18n, LANGUAGES } from '../src/i18n/i18n';

// Phase 102: Spielanleitung, Rassenwahl und Sonderprojekte nennen das Spezialschiff jeder Rasse mit Fähigkeit
describe('raceSpecialShip', () => {
  for (const lang of LANGUAGES) {
    it(`${lang}: jede Rasse hat ein Spezialschiff mit Namen und Fähigkeitstext`, () => {
      const i18n = createI18n(lang);
      for (const race of RACE_IDS) {
        const special = raceSpecialShip(i18n, race);
        expect(special, race).not.toBeNull();
        expect(special!.name.length, race).toBeGreaterThan(0);
        expect(special!.ability.length, race).toBeGreaterThan(20);
        expect(i18n.m.raceGuide.specialShipLine(special!.name, special!.ability)).toContain(special!.name);
      }
    });
  }

  it('de: Lumen-Orden mit Leitstern', () => {
    const special = raceSpecialShip(createI18n('de'), 'lumen');
    expect(special?.name).toBe('Leitstern');
    expect(special?.ability).toContain('Angriff und Verteidigung der Flotte');
  });
});
