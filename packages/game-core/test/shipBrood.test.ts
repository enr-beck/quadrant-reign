import { describe, expect, it } from 'vitest';
import { RACES, SHIP_BROOD_INTERVAL_TICKS, SHIP_BROOD_SHIP, SHIPS } from '../src/constants';
import { getShipCapacity, getUsedCapacity } from '../src/modifiers';
import { advanceTick, getShipBrood } from '../src/tick';
import type { RaceId } from '../src/types';
import { testGame } from './helpers';

const A = 'empire-01';

describe('Schiffsbrut des Kollektivs (Phase 82)', () => {
  it('nur das Kollektiv hat den Bonus (3 %); jede Rasse mit Bonus hat ein eigenes Kampfschiff dafür', () => {
    expect(RACES.collective.modifiers.shipBrood).toBe(0.03);
    for (const race of Object.keys(RACES) as RaceId[]) {
      if (race !== 'collective') expect(RACES[race].modifiers.shipBrood).toBe(0);
      if (RACES[race].modifiers.shipBrood > 0) {
        const ship = SHIP_BROOD_SHIP[race];
        expect(ship).toBeDefined();
        expect(SHIPS[ship!].race).toBe(race);
        expect(SHIPS[ship!].kind).toBe('combat');
      }
    }
  });

  it('entsteht nur alle SHIP_BROOD_INTERVAL_TICKS Ticks, Anzahl = Quadranten × 3 % abgerundet', () => {
    const s = testGame({ players: ['collective'], empires: { [A]: { quadrants: 250, ships: {} } } });
    const e = s.empires[A]!;
    expect(getShipBrood(e, SHIP_BROOD_INTERVAL_TICKS)).toEqual({ shipType: 'collectiveBlastDrone', count: 7 });
    expect(getShipBrood(e, 2 * SHIP_BROOD_INTERVAL_TICKS)).toEqual({ shipType: 'collectiveBlastDrone', count: 7 });
    expect(getShipBrood(e, SHIP_BROOD_INTERVAL_TICKS - 1)).toBeNull();
    expect(getShipBrood(e, 0)).toBeNull();
  });

  it('andere Rassen bekommen nichts', () => {
    const s = testGame({ players: ['terran'], empires: { [A]: { quadrants: 250 } } });
    expect(getShipBrood(s.empires[A]!, SHIP_BROOD_INTERVAL_TICKS)).toBeNull();
  });

  it('höchstens bis zur freien Schiffskapazität', () => {
    const s = testGame({ players: ['collective'], empires: { [A]: { quadrants: 250, ships: {} } } });
    const e = s.empires[A]!;
    const nearlyFull = { ...e, ships: { collectiveGuardDrone: getShipCapacity(e) - 3 } };
    expect(getShipBrood(nearlyFull, SHIP_BROOD_INTERVAL_TICKS)).toEqual({ shipType: 'collectiveBlastDrone', count: 3 });
    const full = { ...e, ships: { collectiveGuardDrone: getShipCapacity(e) + 5 } };
    expect(getUsedCapacity(full)).toBeGreaterThan(getShipCapacity(full));
    expect(getShipBrood(full, SHIP_BROOD_INTERVAL_TICKS)).toBeNull();
  });

  it('advanceTick fügt die Schiffe im Brut-Tick hinzu und meldet sie als Brut', () => {
    const s = testGame({ players: ['collective'], tick: SHIP_BROOD_INTERVAL_TICKS - 1, empires: { [A]: { quadrants: 100, ships: {} } } });
    const next = advanceTick(s);
    expect(next.tick).toBe(SHIP_BROOD_INTERVAL_TICKS);
    expect(next.empires[A]!.ships.collectiveBlastDrone).toBe(3);
    const ev = next.events.find((x) => x.type === 'SHIPS_COMPLETED' && x.empireId === A);
    expect(ev).toMatchObject({ shipType: 'collectiveBlastDrone', count: 3, brood: true });
    // im nächsten Tick nichts
    expect(advanceTick(next).empires[A]!.ships.collectiveBlastDrone).toBe(3);
  });
});
