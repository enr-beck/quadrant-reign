import { describe, expect, it } from 'vitest';
import { appendEvents, getDefensePower, getPlayerView, toPublicEmpire, updateEmpire, type SpyIntel } from '@quadrant-reign/game-core';
import { estimateDefense, latestIntel } from '../src/game/intel';
import { createSession } from '../src/game/setup';

describe('intel', () => {
  const base = createSession({ playerName: 'Ich', race: 'terran', opponents: 3, seed: 1 });
  const P = base.playerId;
  const T = Object.keys(base.state.empires).sort()[1]!;
  const intel = (quadrants: number): SpyIntel => {
    const t = base.state.empires[T]!;
    return { resources: t.resources, quadrants, buildings: t.buildings, ships: { drakonidFlameCruiser: 3 }, research: t.research };
  };
  const report = (q: number, success = true) => ({
    empireId: P,
    payload: {
      type: 'SPY_REPORT' as const,
      report: { attackerId: P, targetId: T, mission: 'recon' as const, success, spiesSent: 1, spiesLost: 0, ...(success ? { intel: intel(q) } : {}) },
    },
  });

  it('liefert null ohne Bericht', () => {
    expect(latestIntel(getPlayerView(base.state, P), T)).toBeNull();
  });

  it('nimmt den neuesten erfolgreichen Bericht', () => {
    let s = appendEvents(base.state, [report(50)]);
    s = { ...s, tick: 5 };
    s = appendEvents(s, [report(60), report(0, false)]);
    expect(latestIntel(getPlayerView(s, P), T)).toMatchObject({ tick: 5, intel: { quadrants: 60 } });
  });

  it('schätzt die Verteidigung aus dem Bericht, nicht aus den echten Daten', () => {
    const known = { tick: 0, intel: intel(50) };
    // echte Flotte des Ziels ist viel größer als im Bericht
    const real = updateEmpire(base.state, T, (e) => ({ ...e, ships: { drakonidFlameCruiser: 999 } })).empires[T]!;
    const seen = { ...real, ships: { drakonidFlameCruiser: 3 } };
    expect(estimateDefense(toPublicEmpire(real, base.state.tick), known)).toBe(getDefensePower(seen));
  });
});
