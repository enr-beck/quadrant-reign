import { describe, expect, it } from 'vitest';
import { resolveBattle } from '../src/combat';
import { RACES } from '../src/constants';
import { destroySpyActions } from '../src/spyActions';
import { updateEmpire } from '../src/state';
import type { GameState, RaceId } from '../src/types';
import { testGame } from './helpers';

const A = 'empire-01';
const B = 'empire-02';

/** Angreifer der Rasse gegen einen schwachen terranischen Verteidiger mit angesparten Spionageaktionen. */
function game(attackerRace: RaceId, spyActions: number): GameState {
  const s = testGame({ players: [attackerRace, 'terran:ai'] });
  return updateEmpire(s, B, (e) => ({ ...e, ships: { terranEscortFrigate: 10 }, spyActions }));
}

describe('Umbriten vernichten Spionageaktionen (Phase 83)', () => {
  it('nur die Umbriten haben den Bonus, mit 50 %', () => {
    expect(RACES.umbrite.modifiers.enemySpyActionsDestroyed).toBe(0.5);
    for (const race of Object.keys(RACES) as RaceId[]) {
      if (race !== 'umbrite') expect(RACES[race].modifiers.enemySpyActionsDestroyed).toBe(0);
    }
  });

  it('vernichtet die Hälfte der ganzen Aktionen, kaufmännisch gerundet; Bruchteile bleiben', () => {
    expect(destroySpyActions({ spyActions: 4 }, 0.5)).toEqual({ spyActions: 2, destroyed: 2 });
    expect(destroySpyActions({ spyActions: 3 }, 0.5)).toEqual({ spyActions: 1, destroyed: 2 });
    expect(destroySpyActions({ spyActions: 1.4 }, 0.5)).toEqual({ spyActions: 0.4, destroyed: 1 });
    expect(destroySpyActions({ spyActions: 0.7 }, 0.5)).toEqual({ spyActions: 0.7, destroyed: 0 });
    expect(destroySpyActions({ spyActions: 5 }, 0)).toEqual({ spyActions: 5, destroyed: 0 });
  });

  it('ein gewonnener Angriff der Umbriten vernichtet angesparte Aktionen und meldet sie im Bericht', () => {
    const s = game('umbrite', 4);
    const out = resolveBattle(s, A, B, { umbriteDarkThrone: 200 });
    expect(out.report.attackerWon).toBe(true);
    expect(out.report.defenderSpyActionsDestroyed).toBe(2);
    expect(out.state.empires[B]!.spyActions).toBe(2);
  });

  it('ein verlorener Angriff vernichtet nichts', () => {
    const s = updateEmpire(game('umbrite', 4), B, (e) => ({ ...e, ships: { terranEscortFrigate: 5_000 } }));
    const out = resolveBattle(s, A, B, { umbriteDuskBlade: 1 });
    expect(out.report.attackerWon).toBe(false);
    expect(out.report).not.toHaveProperty('defenderSpyActionsDestroyed');
    expect(out.state.empires[B]!.spyActions).toBe(4);
  });

  it('andere Rassen vernichten auch bei einem Sieg keine Aktionen', () => {
    const s = game('drakonid', 4);
    const out = resolveBattle(s, A, B, { drakonidWyrmDreadnought: 200 });
    expect(out.report.attackerWon).toBe(true);
    expect(out.report).not.toHaveProperty('defenderSpyActionsDestroyed');
    expect(out.state.empires[B]!.spyActions).toBe(4);
  });
});
