import { describe, expect, it } from 'vitest';
import { LATE_JOIN_CREDITS_PER_QUADRANT, LATE_JOIN_HINT_AFTER_PROTECTION_TICKS, LATE_JOIN_HINT_CREDITS_SHARE, LATE_JOIN_HINT_MIN_JOIN_TICK, RESEARCH_IDS, SHIP_TYPE_IDS } from '../src/constants';
import { getIdleWarnings, getLateJoinHint } from '../src/idle';
import { getFreeQuadrants, getShipCapacity, getUsedCapacity } from '../src/modifiers';
import { isResearchAvailable } from '../src/research';
import { addEmpire, updateEmpire } from '../src/state';
import type { Empire } from '../src/types';
import { deepFreeze, makeEmpire, testGame } from './helpers';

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
      queue: [
        { id: 1, kind: 'building', building: 'spaceport', count: 1 },
        { id: 2, kind: 'ship', shipType: ship, count: 1 },
        { id: 3, kind: 'research', research },
      ],
    };
    expect(kinds(empire)).toEqual([]);
  });

  it('alle Plätze belegt: Quadranten kaufen, außer ein Kauf läuft schon', () => {
    const base = busy();
    const full: Empire = { ...base, buildQueue: [], buildings: { ...base.buildings, spaceport: base.buildings.spaceport + getFreeQuadrants({ ...base, buildQueue: [] }) } };
    expect(getFreeQuadrants(full)).toBe(0);
    expect(kinds(full)).toEqual(['noFreeSlots']);
    expect(kinds({ ...full, annexQueue: [{ count: 1, ticksLeft: 2 }] })).toEqual([]);
    expect(kinds({ ...full, queue: [{ id: 9, kind: 'annex', count: 1 }] })).toEqual([]);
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

describe('Hinweis für Späteinsteiger (0.107.0)', () => {
  /** Beitritt zu einer Partie mit großen Imperien beim Tick `tick` */
  const joinAt = (tick: number): Empire => {
    let s = { ...testGame({ players: ['terran', 'drakonid:ai'] }), tick };
    for (const id of Object.keys(s.empires)) s = updateEmpire(s, id, (e) => ({ ...e, quadrants: 400 })) as typeof s;
    const joined = addEmpire(s, { name: 'Neu', race: 'terran', isAI: false });
    return deepFreeze(joined.state.empires[joined.empireId]!);
  };

  it('erscheint direkt nach dem Beitritt mit Kapital, Schutz und allen Schritten', () => {
    const e = joinAt(1_000);
    expect(getLateJoinHint(e, 1_000)).toEqual({ credits: e.resources.credits, protectionTicksLeft: e.protectedUntilTick - 1_000, steps: ['build', 'research', 'ships'] });
  });

  it('nur für späte Beitritte, nie für Imperien vom Spielstart', () => {
    expect(getLateJoinHint(joinAt(LATE_JOIN_HINT_MIN_JOIN_TICK), LATE_JOIN_HINT_MIN_JOIN_TICK)).not.toBeNull();
    expect(getLateJoinHint(joinAt(LATE_JOIN_HINT_MIN_JOIN_TICK - 1), LATE_JOIN_HINT_MIN_JOIN_TICK - 1)).toBeNull();
    const starter = makeEmpire();
    expect(getLateJoinHint({ ...starter, resources: { ...starter.resources, credits: 9_000_000 } }, 10)).toBeNull();
  });

  it('verschwindet, wenn das Kapital investiert ist', () => {
    const e = joinAt(1_000);
    const limit = e.quadrants * LATE_JOIN_CREDITS_PER_QUADRANT * LATE_JOIN_HINT_CREDITS_SHARE;
    const withCredits = (credits: number): Empire => ({ ...e, resources: { ...e.resources, credits } });
    expect(getLateJoinHint(withCredits(limit), 1_000)).not.toBeNull();
    expect(getLateJoinHint(withCredits(limit - 1), 1_000)).toBeNull();
  });

  it('bleibt kurz über das Schutzende hinaus und nennt nur passende Schritte', () => {
    const e = joinAt(1_000);
    const end = e.protectedUntilTick;
    expect(getLateJoinHint(e, end)?.protectionTicksLeft).toBe(0);
    expect(getLateJoinHint(e, end + LATE_JOIN_HINT_AFTER_PROTECTION_TICKS)).toBeNull();
    expect(getLateJoinHint({ ...e, activeResearch: busy().activeResearch }, 1_000)?.steps).toEqual(['build', 'ships']);
  });
});
