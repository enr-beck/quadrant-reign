import { describe, expect, it } from 'vitest';
import { validateAction, validateActionInView } from '../src/actions';
import { SHIP_TYPE_IDS, SHIPS } from '../src/constants';
import { getMaxCount, type CountedAction } from '../src/maxCount';
import { getBuildingCost, getFreeQuadrants, getShipCapacity, getShipCost, getUsedCapacity } from '../src/modifiers';
import { fail, OK, REASONS } from '../src/reasons';
import { createInitialState, updateEmpire } from '../src/state';
import type { GameState, Resources } from '../src/types';
import { getPlayerView } from '../src/view';

const P = 'empire-01';

function game(resources?: Resources): GameState {
  const state = createInitialState({
    seed: 1,
    players: [
      { name: 'Test', race: 'terran', isAI: false },
      { name: 'KI', race: 'drakonid', isAI: true },
    ],
  });
  return resources ? updateEmpire(state, P, (e) => ({ ...e, resources })) : state;
}

const RICH: Resources = { credits: 1e12, titanium: 1e12 };
const validateIn = (state: GameState) => (a: CountedAction) => validateAction(state, a);

/** Die gefundene Anzahl ist erlaubt, eine mehr nicht. */
function expectTight(state: GameState, action: CountedAction, max: number): void {
  expect(max).toBeGreaterThan(0);
  expect(validateAction(state, { ...action, count: max }).ok).toBe(true);
  expect(validateAction(state, { ...action, count: max + 1 }).ok).toBe(false);
}

describe('getMaxCount', () => {
  it('findet die Grenze exakt für jede Schwelle', () => {
    for (let limit = 0; limit <= 300; limit++) {
      const max = getMaxCount((a) => (a.count <= limit ? OK : fail(REASONS.INVALID_COUNT)), { type: 'ANNEX_QUADRANTS', empireId: P, count: 1 });
      expect(max).toBe(limit);
    }
  });

  it('endet auch, wenn jede Anzahl erlaubt wäre', () => {
    const max = getMaxCount(() => OK, { type: 'ANNEX_QUADRANTS', empireId: P, count: 1 });
    expect(Number.isSafeInteger(max)).toBe(true);
    expect(max).toBeGreaterThan(Number.MAX_SAFE_INTEGER / 4);
  });

  it('Gebäude: begrenzt durch freie Quadranten', () => {
    const s = game(RICH);
    const action: CountedAction = { type: 'BUILD', empireId: P, building: 'spaceport', count: 1 };
    const max = getMaxCount(validateIn(s), action);
    expect(max).toBe(getFreeQuadrants(s.empires[P]!));
    expectTight(s, action, max);
  });

  it('Gebäude: begrenzt durch Ressourcen', () => {
    const one = getBuildingCost(game().empires[P]!, 'titaniumMine', 1);
    const s = game({ credits: one.credits * 3 + 1, titanium: one.titanium * 3 + 1 });
    const action: CountedAction = { type: 'BUILD', empireId: P, building: 'titaniumMine', count: 1 };
    expect(getMaxCount(validateIn(s), action)).toBe(3);
  });

  it('Schiffe: begrenzt durch Kapazität bzw. Ressourcen', () => {
    const ship = SHIP_TYPE_IDS.find((id) => SHIPS[id].race === 'terran' && SHIPS[id].kind === 'combat')!;
    const action: CountedAction = { type: 'BUILD_SHIPS', empireId: P, shipType: ship, count: 1 };

    const rich = game(RICH);
    const e = rich.empires[P]!;
    const byCapacity = getMaxCount(validateIn(rich), action);
    expect(byCapacity).toBe(getShipCapacity(e) - getUsedCapacity(e));
    expectTight(rich, action, byCapacity);

    const cost = getShipCost(e, ship, 1);
    const poor = game({ credits: cost.credits * 2, titanium: cost.titanium * 2 });
    expect(getMaxCount(validateIn(poor), action)).toBe(2);
  });

  it('Quadranten: steigende Kosten werden berücksichtigt', () => {
    const s = game({ credits: 5_000_000, titanium: 0 });
    const action: CountedAction = { type: 'ANNEX_QUADRANTS', empireId: P, count: 1 };
    expectTight(s, action, getMaxCount(validateIn(s), action));
  });

  it('liefert 0, wenn nicht einmal ein Stück geht', () => {
    const s = game({ credits: 0, titanium: 0 });
    expect(getMaxCount(validateIn(s), { type: 'ANNEX_QUADRANTS', empireId: P, count: 1 })).toBe(0);
    expect(getMaxCount(validateIn(s), { type: 'BUILD', empireId: P, building: 'dock', count: 1 })).toBe(0);
  });

  it('Spielersicht und voller Stand liefern dieselbe Anzahl', () => {
    const s = game({ credits: 3_000_000, titanium: 400_000 });
    const view = getPlayerView(s, P);
    const actions: CountedAction[] = [
      { type: 'ANNEX_QUADRANTS', empireId: P, count: 1 },
      { type: 'BUILD', empireId: P, building: 'dock', count: 1 },
      { type: 'DEMOLISH', empireId: P, building: 'spaceport', count: 1 },
    ];
    for (const a of actions) {
      expect(getMaxCount((x) => validateActionInView(view, x), a)).toBe(getMaxCount(validateIn(s), a));
    }
  });
});
