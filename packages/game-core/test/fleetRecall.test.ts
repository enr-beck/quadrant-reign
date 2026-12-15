import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from '../src/actions';
import { FLEET_TRAVEL_TICKS, RACES, SPY_TRAVEL_TICKS } from '../src/constants';
import { getHostileActions } from '../src/hostility';
import { getRecallTicks } from '../src/modifiers';
import { hasRevengeRight } from '../src/protection';
import { REASONS } from '../src/reasons';
import { updateEmpire } from '../src/state';
import type { GameState, PlayerAction } from '../src/types';
import { getSpyActionCapacity } from '../src/spyActions';
import { reasonOf, runTicks, testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
/** Flugzeit der Drakoniden (Rassenbonus). */
const TRAVEL = FLEET_TRAVEL_TICKS + RACES.drakonid.modifiers.travelTicks;

function game(): GameState {
  return testGame({
    seed: 3,
    players: ['drakonid', 'terran:ai'],
    protectionOver: true,
    empires: { [A]: { ships: { drakonidWyrmDreadnought: 20, drakonidMistStalker: 4 } } },
  });
}

const attack: PlayerAction = { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: { drakonidWyrmDreadnought: 20 } };
const recall = (fleetId = 1, empireId = A): PlayerAction => ({ type: 'RECALL_FLEET', empireId, fleetId });

describe('RECALL_FLEET – Validierung', () => {
  it('nur eigene Flotten auf dem Hinflug', () => {
    const s = applyAction(game(), attack);
    expect(validateAction(s, recall())).toEqual({ ok: true });
    expect(reasonOf(s, recall(99))).toBe(REASONS.UNKNOWN_FLEET);
    expect(reasonOf(s, recall(1, B))).toBe(REASONS.UNKNOWN_FLEET);
    const recalled = applyAction(s, recall());
    expect(reasonOf(recalled, recall())).toBe(REASONS.FLEET_NOT_OUTBOUND);
  });
});

describe('RECALL_FLEET – Ablauf', () => {
  it('Angriffsflotte kehrt nach der bisher geflogenen Zeit ohne Kampf heim', () => {
    let s = applyAction(game(), attack);
    expect(s.empires[A]!.fleets[0]).toMatchObject({ travelTicks: TRAVEL, ticksLeft: TRAVEL });
    s = runTicks(s, 2);
    const recallTick = s.tick;
    s = applyAction(s, recall());
    expect(s.empires[A]!.fleets[0]).toMatchObject({ phase: 'returning', ticksLeft: 2 });
    expect(s.events.at(-1)).toMatchObject({
      type: 'FLEET_RECALLED', fleetId: 1, targetId: B, ships: { drakonidWyrmDreadnought: 20 }, returnTick: recallTick + 2,
    });
    expect(s.events.at(-1)).not.toHaveProperty('mission');

    s = runTicks(s, 1);
    expect(s.empires[A]!.fleets).toHaveLength(1);
    s = runTicks(s, 1);
    expect(s.empires[A]!.fleets).toEqual([]);
    expect(s.empires[A]!.ships.drakonidWyrmDreadnought).toBe(20);
    expect(s.events.at(-1)).toMatchObject({ type: 'FLEET_RETURNED', fleetId: 1, tick: recallTick + 2 });
    expect(s.events.some((e) => e.type === 'COMBAT')).toBe(false);
    expect(getHostileActions(s)).toEqual([]);
  });

  it('Rückruf direkt nach dem Start dauert mindestens einen Tick', () => {
    const s = applyAction(applyAction(game(), attack), recall());
    expect(s.empires[A]!.fleets[0]).toMatchObject({ phase: 'returning', ticksLeft: 1 });
    expect(runTicks(s, 1).empires[A]!.ships.drakonidWyrmDreadnought).toBe(20);
  });

  it('Rückruf hebt Angriffssperre und Statistik des Starts auf (Phase 136)', () => {
    const g = game();
    let s = applyAction(updateEmpire(g, A, (e) => ({ ...e, ships: { ...e.ships, drakonidWyrmDreadnought: 25 } })), attack);
    const second: PlayerAction = { ...attack, ships: { drakonidWyrmDreadnought: 5 } };
    expect(reasonOf(s, second)).toBe(REASONS.ATTACK_COOLDOWN);
    expect(s.empires[A]!.stats.attacks).toBe(1);
    s = applyAction(runTicks(s, 1), recall());
    expect(s.empires[A]!.lastAttackTickByTarget).not.toHaveProperty(B);
    expect(s.empires[A]!.stats.attacks).toBe(0);
    expect(validateAction(s, second)).toEqual({ ok: true });
  });

  it('frühere Angriffssperre kommt mit ihrem alten Wert zurück', () => {
    let s = game();
    s = updateEmpire(s, A, (e) => ({ ...e, lastAttackTickByTarget: { [B]: s.tick - 50 } }));
    s = applyAction(applyAction(s, attack), recall());
    expect(s.empires[A]!.lastAttackTickByTarget[B]).toBe(s.tick - 50);
  });

  it('verbrauchtes Racherecht kommt mit seinem ursprünglichen Ablauf zurück', () => {
    let s = game();
    const until = s.tick + 100;
    s = updateEmpire(s, A, (e) => ({ ...e, revengeUntilByTarget: { [B]: until } }));
    s = applyAction(s, attack);
    expect(hasRevengeRight(s, s.empires[A]!, B)).toBe(false);
    s = applyAction(runTicks(s, 1), recall());
    expect(s.empires[A]!.revengeUntilByTarget[B]).toBe(until);
  });

  it('inzwischen abgelaufenes Racherecht bleibt weg', () => {
    let s = game();
    const until = s.tick + 1;
    s = updateEmpire(s, A, (e) => ({ ...e, revengeUntilByTarget: { [B]: until } }));
    s = applyAction(runTicks(applyAction(s, attack), 2), recall());
    expect(hasRevengeRight(s, s.empires[A]!, B)).toBe(false);
  });

  it('Sperre eines späteren Angriffs auf dasselbe Ziel bleibt bestehen', () => {
    let s = applyAction(game(), attack);
    // Sperre manuell auf einen späteren Start setzen, als wäre inzwischen ein zweiter Angriff gestartet worden.
    s = updateEmpire(s, A, (e) => ({ ...e, lastAttackTickByTarget: { [B]: s.tick + 13 } }));
    s = applyAction(s, recall());
    expect(s.empires[A]!.lastAttackTickByTarget[B]).toBe(s.tick + 13);
  });

  it('Flotten älterer Spielstände ohne launch behalten die Folgen des Starts', () => {
    let s = applyAction(game(), attack);
    s = updateEmpire(s, A, (e) => ({ ...e, fleets: e.fleets.map(({ launch: _, ...f }) => f) }));
    s = applyAction(s, recall());
    expect(s.empires[A]!.lastAttackTickByTarget[B]).toBe(s.tick);
    expect(s.empires[A]!.stats.attacks).toBe(1);
  });

  it('Spione: Spionageaktion und Statistik kommen zurück, höchstens bis zur Obergrenze', () => {
    const spy: PlayerAction = { type: 'SPY', empireId: A, targetId: B, mission: 'recon', spies: { drakonidMistStalker: 4 } };
    const s0 = game();
    const before = s0.empires[A]!.spyActions;
    let s = applyAction(s0, spy);
    expect(s.empires[A]!.spyActions).toBe(before - 1);
    expect(s.empires[A]!.lastSpyTickByTarget[B]).toBe(s.tick);
    s = applyAction(s, recall());
    expect(s.empires[A]!.spyActions).toBe(before);
    expect(s.empires[A]!.stats.spyMissions).toBe(0);
    expect(s.empires[A]!.lastSpyTickByTarget).not.toHaveProperty(B);

    s = applyAction(s0, spy);
    s = updateEmpire(s, A, (e) => ({ ...e, spyActions: getSpyActionCapacity(e) }));
    s = applyAction(s, recall());
    expect(s.empires[A]!.spyActions).toBe(getSpyActionCapacity(s.empires[A]!));
  });

  it('Spione kehren ohne Mission und Bericht zurück', () => {
    let s = applyAction(game(), { type: 'SPY', empireId: A, targetId: B, mission: 'recon', spies: { drakonidMistStalker: 4 } });
    expect(s.empires[A]!.fleets[0]).toMatchObject({ travelTicks: SPY_TRAVEL_TICKS, mission: 'recon' });
    s = runTicks(s, 1);
    s = applyAction(s, recall());
    expect(s.events.at(-1)).toMatchObject({ type: 'FLEET_RECALLED', mission: 'recon', returnTick: s.tick + 1 });
    s = runTicks(s, SPY_TRAVEL_TICKS + 1);
    expect(s.empires[A]!.fleets).toEqual([]);
    expect(s.empires[A]!.ships.drakonidMistStalker).toBe(4);
    expect(s.events.some((e) => e.type === 'SPY_REPORT')).toBe(false);
    expect(getHostileActions(s)).toEqual([]);
  });

  it('ältere Flotten ohne gespeicherte Flugdauer rechnen sie nach', () => {
    const s = runTicks(applyAction(game(), attack), 1);
    const { travelTicks: _, ...old } = s.empires[A]!.fleets[0]!;
    expect(getRecallTicks(s.empires[A]!, old)).toBe(1);
  });

  it('ändert den eingehenden Spielstand nicht', () => {
    const s = applyAction(game(), attack);
    const snapshot = JSON.stringify(s);
    applyAction(s, recall());
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});
