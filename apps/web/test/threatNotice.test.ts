import { describe, expect, it } from 'vitest';
import { appendEvents, createInitialState, getPlayerView, type GameState } from '@quadrant-reign/game-core';
import { activeThreats } from '../src/game/threatNotice';

/** Phase 128: welche entdeckten Flotten der Hinweis zeigt */
describe('activeThreats', () => {
  const base = createInitialState({
    seed: 1,
    players: [
      { name: 'Ich', race: 'terran', isAI: false },
      { name: 'Feind', race: 'terran', isAI: true },
    ],
  });
  const threat = (fleetId: number, arrivalTick: number) => ({
    empireId: 'empire-01',
    payload: { type: 'THREAT_SPOTTED' as const, attackerId: 'empire-02', targetId: 'empire-01', fleetId, ships: { terranEscortFrigate: 3 }, arrivalTick, spotterId: 'empire-01' },
  });
  const state: GameState = appendEvents({ ...base, tick: 10 }, [threat(1, 15), threat(2, 12), threat(3, 10)]);

  it('nur noch nicht angekommene, die nächste Ankunft zuerst, ohne ausgeblendete', () => {
    const view = getPlayerView(state, 'empire-01');
    expect(activeThreats(view, []).map((e) => e.fleetId)).toEqual([2, 1]);
    const hidden = String(activeThreats(view, [])[0]!.id);
    expect(activeThreats(view, [hidden]).map((e) => e.fleetId)).toEqual([1]);
    expect(activeThreats({ ...view, tick: 15 }, [])).toEqual([]);
  });
});
