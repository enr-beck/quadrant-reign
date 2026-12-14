import { describe, expect, it } from 'vitest';
import { RESEARCH_IDS, SHIP_TYPE_IDS } from '../src/constants';
import { getIdleWarnings } from '../src/idle';
import { getFreeQuadrants, getShipCapacity, getUsedCapacity } from '../src/modifiers';
import { isResearchAvailable } from '../src/research';
import type { Empire } from '../src/types';
import { deepFreeze, makeEmpire } from './helpers';

const kinds = (empire: Empire) => getIdleWarnings(empire).map((w) => w.kind);
const ship = SHIP_TYPE_IDS[0]!;

/** Imperium, in dem alle drei Bauschleifen laufen */
function busy(base: Empire = makeEmpire()): Empire {
  const research = RESEARCH_IDS.find((id) => isResearchAvailable(base, id))!;
  return {
    ...base,
    buildQueue: [{ building: 'spaceport', count: 1, ticksLeft: 3 }],
    shipQueue: [{ shipType: ship, count: 1, ticksLeft: 3 }],
    activeResearch: { research, ticksLeft: 5 },
  };
}

describe('Leerlauf-Warnungen (Phase 120)', () => {
  it('neues Imperium: Bauschleife, Forschung und Werft liegen brach', () => {
    const empire = deepFreeze(makeEmpire());
    expect(getIdleWarnings(empire)).toEqual([
      { kind: 'buildIdle', freeSlots: getFreeQuadrants(empire) },
      { kind: 'researchIdle' },
      { kind: 'shipyardIdle', freeCapacity: getShipCapacity(empire) - getUsedCapacity(empire) },
    ]);
  });

  it('laufende Aufträge: keine Warnung', () => {
    expect(kinds(busy())).toEqual([]);
  });

  it('geplante Einträge in den Warteschlangen zählen wie laufende', () => {
    const base = makeEmpire();
    const research = RESEARCH_IDS.find((id) => isResearchAvailable(base, id))!;
    const empire: Empire = {
      ...base,
      queues: {
        building: [{ id: 1, kind: 'building', building: 'spaceport', count: 1 }],
        ship: [{ id: 2, kind: 'ship', shipType: ship, count: 1 }],
        annex: [],
        research: [{ id: 3, kind: 'research', research }],
      },
    };
    expect(kinds(empire)).toEqual([]);
  });

  it('alle Plätze belegt: Quadranten kaufen, außer ein Kauf läuft schon', () => {
    const base = busy();
    const full: Empire = { ...base, buildQueue: [], buildings: { ...base.buildings, spaceport: base.buildings.spaceport + getFreeQuadrants({ ...base, buildQueue: [] }) } };
    expect(getFreeQuadrants(full)).toBe(0);
    expect(kinds(full)).toEqual(['noFreeSlots']);
    expect(kinds({ ...full, annexQueue: [{ count: 1, ticksLeft: 2 }] })).toEqual([]);
    expect(kinds({ ...full, queues: { ...full.queues, annex: [{ id: 9, kind: 'annex', count: 1 }] } })).toEqual([]);
  });

  it('über der Kapazität: Warnung steht zuerst, Werft gilt nicht als untätig', () => {
    const base = makeEmpire();
    const empire: Empire = { ...base, ships: { [ship]: getShipCapacity(base) + 5 } };
    const warnings = getIdleWarnings(empire);
    expect(warnings[0]).toEqual({ kind: 'overCapacity', excess: 5 });
    expect(warnings.map((w) => w.kind)).not.toContain('shipyardIdle');
  });

  it('volle Kapazität ohne Bauauftrag: Werft nicht untätig', () => {
    const base = busy();
    const empire: Empire = { ...base, shipQueue: [], ships: { [ship]: getShipCapacity(base) } };
    expect(kinds(empire)).toEqual([]);
  });
});
