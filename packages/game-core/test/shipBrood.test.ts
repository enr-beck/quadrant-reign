import { describe, expect, it } from 'vitest';
import { RACES, SHIP_BROOD_FALLBACK_SHIP, SHIPS } from '../src/constants';
import { getShipCapacity } from '../src/modifiers';
import { advanceTick, getShipBrood, getShipBroodRate } from '../src/tick';
import type { Fleet, RaceId } from '../src/types';
import { testGame } from './helpers';

const A = 'empire-01';

describe('Schiffsbrut des Kollektivs (Phase 84: je Tick 3 % der Quadranten, Typen nach Flottenanteil)', () => {
  it('nur das Kollektiv hat den Bonus (3 % der Quadranten je Tick); jede Rasse mit Bonus hat ein Ersatzschiff', () => {
    expect(RACES.collective.modifiers.shipBrood).toBe(0.03);
    for (const race of Object.keys(RACES) as RaceId[]) {
      if (race !== 'collective') expect(RACES[race].modifiers.shipBrood).toBe(0);
      if (RACES[race].modifiers.shipBrood > 0) {
        const ship = SHIP_BROOD_FALLBACK_SHIP[race];
        expect(ship).toBeDefined();
        expect(SHIPS[ship!].race).toBe(race);
      }
    }
  });

  it('je Tick Quadranten × 3 %, verteilt nach dem Anteil der Schiffstypen', () => {
    // 100 Quadranten → 3 Schiffe je Tick; 3/4 Sprengdrohnen, 1/4 Wachdrohnen
    const s = testGame({ players: ['collective'], empires: { [A]: { quadrants: 100, ships: { collectiveBlastDrone: 30, collectiveGuardDrone: 10 } } } });
    expect(getShipBrood(s.empires[A]!)).toEqual({ bred: { collectiveBlastDrone: 2 }, progress: { collectiveBlastDrone: 0.25, collectiveGuardDrone: 0.75 } });
  });

  it('Schiffe in Flotten zählen für die Anteile mit, neue Schiffe entstehen im Heimatsektor', () => {
    const s = testGame({ players: ['collective'], empires: { [A]: { quadrants: 50, ships: { collectiveBlastDrone: 10 } } } });
    const fleet = { ships: { collectiveGuardDrone: 10 } } as unknown as Fleet;
    const e = { ...s.empires[A]!, fleets: [fleet], broodProgress: { collectiveGuardDrone: 0.75 } };
    expect(getShipBrood(e)).toEqual({ bred: { collectiveGuardDrone: 1 }, progress: { collectiveBlastDrone: 0.75, collectiveGuardDrone: 0.5 } });
  });

  it('getShipBroodRate: Rate je Typ vor der Kapazitätsgrenze, freie Plätze; null bei anderen Rassen', () => {
    const s = testGame({ players: ['collective'], empires: { [A]: { quadrants: 100, ships: { collectiveBlastDrone: 30, collectiveGuardDrone: 10 } } } });
    const e = s.empires[A]!;
    expect(getShipBroodRate(e)).toEqual({ perTick: 3, byType: { collectiveBlastDrone: 2.25, collectiveGuardDrone: 0.75 }, free: getShipCapacity(e) - 40 });
    const full = { ...e, ships: { collectiveBlastDrone: getShipCapacity(e) + 5 } };
    expect(getShipBroodRate(full)).toMatchObject({ perTick: 3, free: 0 });
    expect(getShipBroodRate({ ...e, ships: {} })!.byType).toEqual({ collectiveBlastDrone: 3 });
    const t = testGame({ players: ['terran'], empires: { [A]: { quadrants: 100 } } });
    expect(getShipBroodRate(t.empires[A]!)).toBeNull();
  });

  it('ohne Schiffe entstehen Sprengdrohnen', () => {
    const s = testGame({ players: ['collective'], empires: { [A]: { quadrants: 100, ships: {} } } });
    expect(getShipBrood(s.empires[A]!)).toEqual({ bred: { collectiveBlastDrone: 3 }, progress: {} });
  });

  it('andere Rassen bekommen nichts', () => {
    const s = testGame({ players: ['terran'], empires: { [A]: { quadrants: 250 } } });
    expect(getShipBrood(s.empires[A]!)).toBeNull();
  });

  it('höchstens bis zur freien Schiffskapazität; Überschuss verfällt, der Bruchteil bleibt', () => {
    const s = testGame({ players: ['collective'], empires: { [A]: { quadrants: 250, ships: {} } } });
    const e = s.empires[A]!;
    const cap = getShipCapacity(e);
    const nearlyFull = { ...e, ships: { collectiveBlastDrone: cap - 1 }, broodProgress: { collectiveBlastDrone: 2.5 } };
    const brood = getShipBrood(nearlyFull)!;
    expect(brood.bred).toEqual({ collectiveBlastDrone: 1 });
    expect(brood.progress.collectiveBlastDrone ?? 0).toBeLessThan(1);
    const full = { ...e, ships: { collectiveBlastDrone: cap + 5 } };
    expect(getShipBrood(full)!.bred).toEqual({});
  });

  it('advanceTick: 250 Quadranten ergeben 7,5 Schiffe je Tick, ohne Ereignis', () => {
    let s = testGame({ players: ['collective'], empires: { [A]: { quadrants: 250, ships: { collectiveBlastDrone: 100 } } } });
    for (let i = 0; i < 2; i++) {
      s = advanceTick(s);
      expect(s.events.some((x) => x.type === 'SHIPS_COMPLETED' && x.empireId === A)).toBe(false);
    }
    expect(s.empires[A]!.ships.collectiveBlastDrone).toBe(115);
    expect(s.empires[A]!.broodProgress?.collectiveBlastDrone ?? 0).toBeCloseTo(0, 6);
  });
});
