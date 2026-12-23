import { describe, expect, it } from 'vitest';
import { applyAction, markEmpireActive } from '../src/actions';
import { DORMANT_AFTER_INACTIVE_TICKS, DORMANT_MIN_TICKS } from '../src/constants';
import { getFleetTravelTicks } from '../src/modifiers';
import { checkCanAttack, checkCanSpy, dormantTicksForInterval, getDormantAfterTicks, grantRevenge, isDormant, toPublicEmpire } from '../src/protection';
import { withRules } from '../src/alliances';
import { REASONS } from '../src/reasons';
import { updateEmpire } from '../src/state';
import { advanceTick } from '../src/tick';
import type { GameState } from '../src/types';
import { getPlayerView } from '../src/view';
import { failReason, runTicks, testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';
const D = DORMANT_AFTER_INACTIVE_TICKS;

/** A (Drakoniden, Flotte und Spione) und B (Terraner, Mensch) nach dem Anfängerschutz; B hat zuletzt in `lastAction` gehandelt. */
function game(tick: number, lastAction: number): GameState {
  return testGame({
    seed: 5,
    players: ['drakonid', 'terran'],
    tick,
    empires: {
      [A]: { ships: { drakonidClawFighter: 20, drakonidMistStalker: 5 }, lastActionTick: tick },
      [B]: { lastActionTick: lastAction },
    },
  });
}

describe('Ruhende Imperien (Phase 160)', () => {
  it('ruht ab DORMANT_AFTER_INACTIVE_TICKS ohne Aktion; KI und Imperien ohne bekannte Aktion nie', () => {
    expect(isDormant({ isAI: false, lastActionTick: 100 }, 100 + D - 1)).toBe(false);
    expect(isDormant({ isAI: false, lastActionTick: 100 }, 100 + D)).toBe(true);
    expect(isDormant({ isAI: true, lastActionTick: 100 }, 100 + D)).toBe(false);
    expect(isDormant({ isAI: false }, 100 + D)).toBe(false);
  });

  it('Ruhezeit als Regel je Welt: 72 Stunden in Ticks, mit Untergrenze; ohne Regel der Standard', () => {
    expect(dormantTicksForInterval(10 * 60_000)).toBe(D);
    expect(dormantTicksForInterval(60 * 60_000)).toBe(72);
    expect(dormantTicksForInterval(30 * 60_000)).toBe(144);
    expect(dormantTicksForInterval(24 * 3_600_000)).toBe(DORMANT_MIN_TICKS);
    const s = game(1_000, 1_000 - 72);
    expect(getDormantAfterTicks(s)).toBe(D);
    expect(checkCanAttack(s, A, B).ok).toBe(true);
    const hourly = withRules(s, { dormantAfterTicks: 72 });
    expect(getDormantAfterTicks(hourly)).toBe(72);
    expect(failReason(checkCanAttack(hourly, A, B))).toBe(REASONS.TARGET_DORMANT);
    expect(getPlayerView(hourly, A).empires[B]!.dormant).toBe(true);
    expect(getDormantAfterTicks(withRules(s, { dormantAfterTicks: 1 }))).toBe(DORMANT_MIN_TICKS);
    // Ruhend nach der Regel: keine Produktion
    expect(advanceTick(hourly).empires[B]!.resources).toEqual(hourly.empires[B]!.resources);
  });

  it('der Tick setzt den Zeitpunkt für Spieler ohne bekannte Aktion, nicht für die KI', () => {
    const s = advanceTick(testGame({ players: ['terran', 'drakonid:ai'] }));
    expect(s.empires[A]!.lastActionTick).toBe(1);
    expect(s.empires[B]!.lastActionTick).toBeUndefined();
  });

  it('ein ruhendes Imperium kann weder angegriffen noch ausspioniert werden, auch nicht mit Racherecht', () => {
    let s = game(1_000, 1_000 - D);
    expect(failReason(checkCanAttack(s, A, B))).toBe(REASONS.TARGET_DORMANT);
    expect(failReason(checkCanSpy(s, A, B))).toBe(REASONS.TARGET_DORMANT);
    s = updateEmpire(s, A, (e) => grantRevenge(e, B, s.tick));
    expect(failReason(checkCanAttack(s, A, B))).toBe(REASONS.TARGET_DORMANT);
    // Knapp davor noch nicht
    expect(checkCanAttack(game(1_000, 1_000 - D + 1), A, B).ok).toBe(true);
  });

  it('öffentlich sichtbar: dormant in der Spielersicht der anderen', () => {
    const s = game(1_000, 1_000 - D);
    expect(getPlayerView(s, A).empires[B]!.dormant).toBe(true);
    expect(toPublicEmpire(s.empires[A]!, s.tick).dormant).toBeUndefined();
  });

  it('eine eigene Aktion oder die Anmeldung weckt das Imperium sofort', () => {
    const s = game(1_000, 1_000 - D);
    const acted = applyAction(s, { type: 'BUILD', empireId: B, building: 'spaceport', count: 1 });
    expect(isDormant(acted.empires[B]!, acted.tick)).toBe(false);
    expect(checkCanAttack(acted, A, B).ok).toBe(true);
    const loggedIn = markEmpireActive(s, B);
    expect(loggedIn.empires[B]!.lastActionTick).toBe(1_000);
    expect(checkCanAttack(loggedIn, A, B).ok).toBe(true);
  });

  it('ruhend: keine Produktion, begonnene Bauaufträge werden fertig', () => {
    const base = game(1_000, 1_000 - D);
    const s = updateEmpire(base, B, (e) => ({ ...e, buildQueue: [{ building: 'spaceport', count: 1, ticksLeft: 1 }] }));
    const next = advanceTick(s);
    expect(next.empires[B]!.resources).toEqual(s.empires[B]!.resources);
    expect(next.empires[B]!.buildings.spaceport).toBe(s.empires[B]!.buildings.spaceport + 1);
    // Ein aktives Imperium produziert
    const active = advanceTick(game(1_000, 1_000));
    expect(active.empires[B]!.resources.credits).toBeGreaterThan(s.empires[B]!.resources.credits);
  });

  it('eine anfliegende Flotte kehrt um, wenn das Ziel bis zur Ankunft ruht', () => {
    const travel = getFleetTravelTicks(game(1_000, 1_000).empires[A]!);
    // B ruht genau im Ankunftstick
    let s = game(1_000, 1_000 + travel - D);
    s = applyAction(s, { type: 'LAUNCH_ATTACK', empireId: A, targetId: B, ships: { drakonidClawFighter: 10 } });
    const shipsBefore = s.empires[B]!.ships;
    s = runTicks(s, travel);
    expect(s.empires[B]!.ships).toEqual(shipsBefore);
    expect(s.empires[A]!.fleets).toHaveLength(1);
    expect(s.empires[A]!.fleets[0]!.phase).toBe('returning');
    expect(s.empires[B]!.lostDefenseTicks).toEqual([]);
  });

  it('Aufträge aus der Warteschlange zählen nicht als Aktivität', () => {
    let s = game(1_000, 1_000);
    s = applyAction(s, { type: 'QUEUE_ADD', empireId: B, order: { kind: 'building', building: 'spaceport', count: 1 } });
    expect(s.empires[B]!.queue).toHaveLength(1);
    s = runTicks(s, 2);
    expect(s.empires[B]!.queue).toHaveLength(0);
    expect(s.empires[B]!.lastActionTick).toBe(1_000);
  });
});
