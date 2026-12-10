import { describe, expect, it } from 'vitest';
import { findStashedReport, stashReconReport } from '../src/game/reportStash';
import type { ReconReport } from '../src/game/intel';

const report = (eventId: number): ReconReport => ({
  eventId,
  tick: eventId,
  targetId: 'empire-02',
  snapshot: { race: 'drakonid', quadrants: eventId, resources: { credits: 0, titanium: 0 }, buildings: {} as ReconReport['snapshot']['buildings'] },
});

describe('Übergabe archivierter Berichte an den Kampfrechner (Phase 66)', () => {
  it('findet abgelegte Berichte, der neueste Eintrag je ID gilt, höchstens 20', () => {
    stashReconReport(report(1));
    stashReconReport({ ...report(1), tick: 99 });
    expect(findStashedReport(1)?.tick).toBe(99);
    expect(findStashedReport(2)).toBeUndefined();
    for (let i = 100; i < 125; i++) stashReconReport(report(i));
    expect(findStashedReport(1)).toBeUndefined();
    expect(findStashedReport(124)?.snapshot.quadrants).toBe(124);
    expect(findStashedReport(104)).toBeUndefined();
    expect(findStashedReport(105)).toBeDefined();
  });
});
