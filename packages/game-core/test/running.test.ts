import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { getShipCost, getShipDismissRefund, getUsedCapacity } from '../src/modifiers';
import { parseClientMessage } from '../src/protocol';
import { REASONS } from '../src/reasons';
import { updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState, PlayerAction, QueuedOrder } from '../src/types';
import { reasonOf, testGame } from './helpers';

const P = 'empire-01';
const RICH = { credits: 1_000_000, titanium: 1_000_000, nexium: 0 };

function rich(): GameState {
  return updateEmpire(testGame({ players: ['terran'] }), P, (e) => ({ ...e, resources: RICH }));
}

function cancel(order: QueuedOrder, index = 0): PlayerAction {
  return { type: 'CANCEL_RUNNING', empireId: P, order, index };
}

describe('CANCEL_RUNNING (Phase 111)', () => {
  it('bricht laufende Schiffe ab und erstattet wie beim Entlassen; die Kapazität wird frei', () => {
    const built = applyAction(rich(), { type: 'BUILD_SHIPS', empireId: P, shipType: 'terranEscortFrigate', count: 10 });
    const e = built.empires[P]!;
    const paid = getShipCost(rich().empires[P]!, 'terranEscortFrigate', 10);
    const refund = getShipDismissRefund(e, 'terranEscortFrigate', 10);
    const action = cancel({ kind: 'ship', shipType: 'terranEscortFrigate', count: 10 });
    expect(validateAction(built, action)).toEqual({ ok: true });
    const s = applyAction(built, action);
    expect(s.empires[P]!.shipQueue).toEqual([]);
    expect(s.empires[P]!.resources).toEqual({ credits: e.resources.credits + refund.credits, titanium: e.resources.titanium + refund.titanium, nexium: 0 });
    // Nie Gewinn: Erstattung höchstens der bezahlte Preis
    expect(refund.credits).toBeLessThanOrEqual(paid.credits);
    expect(refund.titanium).toBeLessThanOrEqual(paid.titanium);
    expect(getUsedCapacity(s.empires[P]!)).toBeLessThan(getUsedCapacity(e));
    expect(s.events.at(-1)).toMatchObject({ type: 'RUNNING_CANCELLED', order: { kind: 'ship', shipType: 'terranEscortFrigate', count: 10 }, refund: { credits: refund.credits, titanium: refund.titanium } });
  });

  it('bricht eine laufende Einrichtung ohne Erstattung ab; der Quadrant wird frei', () => {
    const built = applyAction(rich(), { type: 'BUILD', empireId: P, building: 'spaceport', count: 2 });
    const before = built.empires[P]!;
    const s = applyAction(built, cancel({ kind: 'building', building: 'spaceport', count: 2 }));
    expect(s.empires[P]!.buildQueue).toEqual([]);
    expect(s.empires[P]!.resources).toEqual(before.resources);
    expect(s.events.at(-1)).toMatchObject({ type: 'RUNNING_CANCELLED', order: { kind: 'building', building: 'spaceport', count: 2 } });
    expect(s.events.at(-1)).not.toHaveProperty('refund');
    // Fertig wird nach dem Abbruch nichts mehr
    let t = s;
    for (let i = 0; i < 30; i++) t = advanceTick(t);
    expect(t.empires[P]!.buildings.spaceport).toBe(before.buildings.spaceport);
  });

  it('bricht eine Annexion ohne Erstattung ab', () => {
    const annexed = applyAction(rich(), { type: 'ANNEX_QUADRANTS', empireId: P, count: 3 });
    const before = annexed.empires[P]!;
    const s = applyAction(annexed, cancel({ kind: 'annex', count: 3 }));
    expect(s.empires[P]!.annexQueue).toEqual([]);
    expect(s.empires[P]!.resources).toEqual(before.resources);
    expect(s.empires[P]!.quadrants).toBe(before.quadrants);
  });

  it('bricht eine laufende Forschung ohne Erstattung ab; die Stufe bleibt', () => {
    const started = applyAction(rich(), { type: 'START_RESEARCH', empireId: P, research: 'weaponTech' });
    const before = started.empires[P]!;
    expect(before.activeResearch?.research).toBe('weaponTech');
    const s = applyAction(started, cancel({ kind: 'research', research: 'weaponTech' }));
    expect(s.empires[P]!.activeResearch).toBeNull();
    expect(s.empires[P]!.research.weaponTech).toBe(before.research.weaponTech);
    expect(s.empires[P]!.resources).toEqual(before.resources);
    // Danach lässt sich wieder forschen
    expect(validateAction(s, { type: 'START_RESEARCH', empireId: P, research: 'weaponTech' })).toEqual({ ok: true });
  });

  it('lehnt ab, wenn der Auftrag am Index nicht (mehr) genau passt', () => {
    const built = applyAction(rich(), { type: 'BUILD', empireId: P, building: 'spaceport', count: 2 });
    expect(reasonOf(built, cancel({ kind: 'building', building: 'spaceport', count: 3 }))).toBe(REASONS.RUNNING_ORDER_NOT_FOUND);
    expect(reasonOf(built, cancel({ kind: 'building', building: 'titaniumMine', count: 2 }))).toBe(REASONS.RUNNING_ORDER_NOT_FOUND);
    expect(reasonOf(built, cancel({ kind: 'building', building: 'spaceport', count: 2 }, 1))).toBe(REASONS.RUNNING_ORDER_NOT_FOUND);
    expect(reasonOf(built, cancel({ kind: 'building', building: 'spaceport', count: 2 }, -1))).toBe(REASONS.RUNNING_ORDER_NOT_FOUND);
    expect(reasonOf(built, cancel({ kind: 'ship', shipType: 'terranEscortFrigate', count: 1 }))).toBe(REASONS.RUNNING_ORDER_NOT_FOUND);
    expect(reasonOf(built, cancel({ kind: 'research', research: 'weaponTech' }))).toBe(REASONS.RUNNING_ORDER_NOT_FOUND);
    expect(reasonOf(built, cancel({ kind: 'building', building: 'nope' as never, count: 2 }))).toBe(REASONS.UNKNOWN_BUILDING);
    expect(reasonOf(built, cancel({ kind: 'building', building: 'spaceport', count: 0 }))).toBe(REASONS.INVALID_COUNT);
  });

  it('der Protokoll-Parser nimmt die Aktion an und verwirft kaputte', () => {
    const msg = { type: 'ACTION', requestId: 1, action: { type: 'CANCEL_RUNNING', empireId: P, order: { kind: 'annex', count: 3 }, index: 0 } };
    expect(parseClientMessage(msg)).toMatchObject({ type: 'ACTION', action: { type: 'CANCEL_RUNNING', order: { kind: 'annex', count: 3 }, index: 0 } });
    expect(parseClientMessage({ type: 'ACTION', requestId: 1, action: { type: 'CANCEL_RUNNING', empireId: P, order: { kind: 'annex', count: 3 } } })).toBeNull();
  });
});
