import { describe, expect, it } from 'vitest';
import {
  BUILDING_IDS,
  BUILDINGS,
  CONSTRUCTION_HALL_DISCOUNT_MAX,
  RACE_IDS,
  SHIP_DISMISS_REFUND_SHARE,
  SHIP_TYPE_IDS,
  SHIPS,
} from '../src/constants';
import { getConstructionHallDiscount, getShipCost, getShipDismissRefund } from '../src/modifiers';
import { makeEmpire } from './helpers';

describe('Erstattung beim Entlassen (Phase 73)', () => {
  it('erstattet SHIP_DISMISS_REFUND_SHARE des Grundpreises, abgerundet', () => {
    const e = makeEmpire('terran');
    const def = SHIPS.terranLineCruiser;
    expect(getShipDismissRefund(e, 'terranLineCruiser', 3)).toEqual({
      credits: Math.floor(def.costCredits * SHIP_DISMISS_REFUND_SHARE * 3),
      titanium: Math.floor(def.costTitanium * SHIP_DISMISS_REFUND_SHARE * 3),
      nexium: 0,
    });
  });

  it('berücksichtigt den Schiffskostenbonus der Rasse (Kollektiv −15 % für Kampfschiffe)', () => {
    const e = makeEmpire('collective');
    const def = SHIPS.collectiveMonolith;
    expect(getShipDismissRefund(e, 'collectiveMonolith', 10)).toEqual({
      credits: Math.floor(def.costCredits * SHIP_DISMISS_REFUND_SHARE * 0.85 * 10),
      titanium: Math.floor(def.costTitanium * SHIP_DISMISS_REFUND_SHARE * 0.85 * 10),
      nexium: 0,
    });
  });

  it('hängt nicht vom Rabatt der Konstruktionshallen ab', () => {
    const plain = makeEmpire('terran', { quadrants: 100 });
    const halls = makeEmpire('terran', { quadrants: 100, buildings: { ...plain.buildings, constructionHall: 15 } });
    expect(getConstructionHallDiscount(halls)).toBeGreaterThan(0);
    expect(getShipDismissRefund(halls, 'terranBattlecruiser', 5)).toEqual(getShipDismissRefund(plain, 'terranBattlecruiser', 5));
  });

  it('bringt nie mehr zurück, als ein Schiff beim höchsten Hallenrabatt kostet (kein Gewinn-Kreislauf)', () => {
    expect(SHIP_DISMISS_REFUND_SHARE).toBeLessThanOrEqual(1 - CONSTRUCTION_HALL_DISCOUNT_MAX);
    for (const race of RACE_IDS) {
      const base = makeEmpire(race, { quadrants: 100 });
      // so viele Hallen, dass der Rabatt sicher am Maximum liegt
      const halls = makeEmpire(race, { quadrants: 100, buildings: { ...base.buildings, constructionHall: 100 } });
      expect(getConstructionHallDiscount(halls)).toBe(CONSTRUCTION_HALL_DISCOUNT_MAX);
      for (const shipType of SHIP_TYPE_IDS) {
        const cost = getShipCost(halls, shipType, 7);
        const refund = getShipDismissRefund(halls, shipType, 7);
        expect(refund.credits).toBeLessThanOrEqual(cost.credits);
        expect(refund.titanium).toBeLessThanOrEqual(cost.titanium);
      }
    }
  });
});

describe('Einrichtungen nur gegen Credits (Phase 73)', () => {
  it('keine Einrichtung kostet Titanium, alle Preise sind Vielfache von 50 Credits', () => {
    for (const id of BUILDING_IDS) {
      expect(BUILDINGS[id].costTitanium).toBe(0);
      expect(BUILDINGS[id].costCredits % 50).toBe(0);
    }
  });
});
