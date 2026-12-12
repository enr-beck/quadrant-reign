import { describe, expect, it } from 'vitest';
import { RACES, SHIP_BROOD_FALLBACK_SHIP, SHIP_BROOD_PERIOD_TICKS, SHIPS } from '../src/constants';
import { getShipCapacity } from '../src/modifiers';
import { advanceTick, getShipBrood } from '../src/tick';
import type { Fleet, RaceId } from '../src/types';
import { testGame } from './helpers';

const A = 'empire-01';

describe('Schiffsbrut des Kollektivs (Phase 84: jeden Tick, Menge nach Quadranten, Typen nach Flottenanteil)', () => {
  it('nur das Kollektiv hat den Bonus (3 % der Quadranten je 120 Ticks); jede Rasse mit Bonus hat ein Ersatzschiff', () => {
    expect(RACES.collective.modifiers.shipBrood).toBe(0.03);
    expect(SHIP_BROOD_PERIOD_TICKS).toBe(120);
    for (const race of Object.keys(RACES) as RaceId[]) {
      if (race !== 'collective') expect(RACES[race].modifiers.shipBrood).toBe(0);
      if (RACES[race].modifiers.shipBrood > 0) {
        const ship = SHIP_BROOD_FALLBACK_SHIP[race];
        expect(ship).toBeDefined();
        expect(SHIPS[ship!].race).toBe(race);
      }
    }
  });

  it('je Tick Quadranten × 3 % / 120, verteilt nach dem Anteil der Schiffstypen', () => {
    // 4000 Quadranten → 1 Schiff je Tick; 3/4 Sprengdrohnen, 1/4 Wachdrohnen
    const s = testGame({ players: ['collective'], empires: { [A]: { quadrants: 4000, ships: { collectiveBlastDrone: 30, collectiveGuardDrone: 10 } } } });
    expect(getShipBrood(s.empires[A]!)).toEqual({ bred: {}, progress: { collectiveBlastDrone: 0.75, collectiveGuardDrone: 0.25 } });
  });

  it('Schiffe in Flotten zählen für die Anteile mit, neue Schiffe entstehen im Heimatsektor', () => {
    const s = testGame({ players: ['collective'], empires: { [A]: { quadrants: 4000, ships: { collectiveBlastDrone: 10 } } } });
    const fleet = { ships: { collectiveGuardDrone: 10 } } as unknown as Fleet;
    const e = { ...s.empires[A]!, fleets: [fleet], broodProgress: { collectiveGuardDrone: 0.75 } };
    expect(getShipBrood(e)).toEqual({ bred: { collectiveGuardDrone: 1 }, progress: { collectiveBlastDrone: 0.5, collectiveGuardDrone: 0.25 } });
  });

  it('ohne Schiffe entstehen Sprengdrohnen', () => {
    const s = testGame({ players: ['collective'], empires: { [A]: { quadrants: 8000, ships: {} } } });
    expect(getShipBrood(s.empires[A]!)).toEqual({ bred: { collectiveBlastDrone: 2 }, progress: {} });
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
    expect(brood.progress.collectiveBlastDrone).toBeLessThan(1);
    const full = { ...e, ships: { collectiveBlastDrone: cap + 5 } };
    expect(getShipBrood(full)!.bred).toEqual({});
  });

  it('advanceTick: 250 Quadranten ergeben 7–8 Schiffe je 120 Ticks, ohne Ereignis', () => {
    let s = testGame({ players: ['collective'], empires: { [A]: { quadrants: 250, ships: { collectiveBlastDrone: 100 } } } });
    for (let i = 0; i < SHIP_BROOD_PERIOD_TICKS; i++) {
      s = advanceTick(s);
      expect(s.events.some((x) => x.type === 'SHIPS_COMPLETED' && x.empireId === A)).toBe(false);
    }
    expect(s.empires[A]!.ships.collectiveBlastDrone).toBe(107);
    expect(s.empires[A]!.broodProgress?.collectiveBlastDrone).toBeCloseTo(0.5, 6);
  });
});
