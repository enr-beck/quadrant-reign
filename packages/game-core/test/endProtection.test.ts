import { describe, expect, it } from 'vitest';
import { applyAction, validateAction, validateActionInView } from '../src/actions';
import { NEWBIE_PROTECTION_TICKS } from '../src/constants';
import { checkCanAttack, checkCanSpy, isNewbieProtected } from '../src/protection';
import { parseAction } from '../src/protocol';
import { REASONS } from '../src/reasons';
import { createInitialState } from '../src/state';
import { advanceTick } from '../src/tick';
import { getPlayerView } from '../src/view';
import type { GameState, PlayerAction } from '../src/types';

const A = 'empire-01';
const B = 'empire-02';
const END: PlayerAction = { type: 'END_PROTECTION', empireId: A };

/** Zwei gleich große Imperien, beide noch im Anfängerschutz. */
function game(tick = 5): GameState {
  const s = createInitialState({
    seed: 1,
    players: [
      { name: 'A', race: 'terran', isAI: false },
      { name: 'B', race: 'drakonid', isAI: true },
    ],
  });
  return { ...s, tick };
}

describe('END_PROTECTION', () => {
  it('beendet den eigenen Anfängerschutz sofort', () => {
    const before = game();
    expect(isNewbieProtected(before, before.empires[A]!)).toBe(true);
    const after = applyAction(before, END);
    expect(after.empires[A]!.protectedUntilTick).toBe(before.tick);
    expect(isNewbieProtected(after, after.empires[A]!)).toBe(false);
    // Eingabe bleibt unverändert
    expect(before.empires[A]!.protectedUntilTick).toBe(NEWBIE_PROTECTION_TICKS);
  });

  it('meldet ein Ereignis nur an das eigene Imperium', () => {
    const after = applyAction(game(), END);
    const events = after.events.filter((e) => e.type === 'PROTECTION_ENDED');
    expect(events).toHaveLength(1);
    expect(events[0]!.empireId).toBe(A);
  });

  it('ändert den Schutz anderer Imperien nicht', () => {
    const before = game();
    const after = applyAction(before, END);
    expect(after.empires[B]!.protectedUntilTick).toBe(before.empires[B]!.protectedUntilTick);
  });

  it('macht angreifbar und erlaubt eigene Angriffe auf ungeschützte Ziele', () => {
    let s = applyAction(game(), END);
    // B ist noch geschützt: weder Angriff von A noch auf A durch B
    expect(checkCanAttack(s, A, B)).toEqual({ ok: false, reason: REASONS.TARGET_PROTECTED });
    expect(checkCanAttack(s, B, A)).toEqual({ ok: false, reason: REASONS.ATTACKER_PROTECTED });
    s = applyAction(s, { type: 'END_PROTECTION', empireId: B });
    expect(checkCanAttack(s, A, B).ok).toBe(true);
    expect(checkCanSpy(s, B, A).ok).toBe(true);
  });

  it('bleibt nach weiteren Ticks beendet', () => {
    let s = applyAction(game(), END);
    s = advanceTick(advanceTick(s));
    expect(isNewbieProtected(s, s.empires[A]!)).toBe(false);
  });

  it('wird ohne aktiven Schutz abgelehnt', () => {
    const ended = applyAction(game(), END);
    expect(validateAction(ended, END)).toEqual({ ok: false, reason: REASONS.NOT_PROTECTED });
    const late = game(NEWBIE_PROTECTION_TICKS);
    expect(validateAction(late, END)).toEqual({ ok: false, reason: REASONS.NOT_PROTECTED });
    expect(() => applyAction(late, END)).toThrow();
  });

  it('lehnt unbekannte Imperien ab', () => {
    expect(validateAction(game(), { type: 'END_PROTECTION', empireId: 'empire-99' })).toEqual({
      ok: false,
      reason: REASONS.UNKNOWN_EMPIRE,
    });
  });

  it('prüft in der Spielersicht genauso', () => {
    const s = game();
    expect(validateActionInView(getPlayerView(s, A), END).ok).toBe(true);
    const ended = applyAction(s, END);
    expect(validateActionInView(getPlayerView(ended, A), END)).toEqual({ ok: false, reason: REASONS.NOT_PROTECTED });
    // fremdes Imperium in der eigenen Sicht
    expect(validateActionInView(getPlayerView(s, A), { type: 'END_PROTECTION', empireId: B }).ok).toBe(false);
  });

  it('wird im Protokoll ohne Zusatzfelder übernommen', () => {
    expect(parseAction({ type: 'END_PROTECTION', empireId: A, extra: 1 })).toEqual(END);
    expect(parseAction({ type: 'END_PROTECTION' })).toBeNull();
  });
});
