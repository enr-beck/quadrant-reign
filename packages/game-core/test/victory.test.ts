import { describe, expect, it } from 'vitest';
import { SEASON_VICTORY_HOLD_TICKS, SEASON_VICTORY_MIN_TICK } from '../src/constants';
import { getVictoryLeader, isSeasonWon, nextVictoryStreak, reachesVictoryShare, victoryTicksLeft } from '../src/victory';

const empires = (...scores: number[]) => scores.map((score, i) => ({ id: `empire-0${i + 1}`, score }));

describe('Siegbedingung der Season (Phase 125)', () => {
  it('Führender und Anteil an allen Punkten; Gleichstand nach ID, ohne Punkte keiner', () => {
    expect(getVictoryLeader(empires(100, 300, 100))).toEqual({ empireId: 'empire-02', share: 0.6 });
    expect(getVictoryLeader(empires(50, 50))).toEqual({ empireId: 'empire-01', share: 0.5 });
    expect(getVictoryLeader(empires(0, 0))).toBeNull();
    expect(getVictoryLeader([])).toBeNull();
  });

  it('Schwelle in Prozent, 0 schaltet aus', () => {
    const leader = { empireId: 'empire-01', share: 0.5 };
    expect(reachesVictoryShare(leader, 50)).toBe(true);
    expect(reachesVictoryShare(leader, 51)).toBe(false);
    expect(reachesVictoryShare(leader, 0)).toBe(false);
    expect(reachesVictoryShare(null, 10)).toBe(false);
  });

  it('Serie: verlängert beim selben Führenden, neu bei Wechsel, endet unter der Schwelle', () => {
    const a = { empireId: 'empire-01', share: 0.6 };
    const b = { empireId: 'empire-02', share: 0.6 };
    const s1 = nextVictoryStreak(null, a, 600, 50);
    expect(s1).toEqual({ empireId: 'empire-01', since: 600 });
    expect(nextVictoryStreak(s1, a, 601, 50)).toBe(s1);
    expect(nextVictoryStreak(s1, b, 602, 50)).toEqual({ empireId: 'empire-02', since: 602 });
    expect(nextVictoryStreak(s1, { ...a, share: 0.4 }, 603, 50)).toBeNull();
    expect(nextVictoryStreak(s1, a, 603, 0)).toBeNull();
  });

  it('gewonnen nach SEASON_VICTORY_HOLD_TICKS, frühestens ab SEASON_VICTORY_MIN_TICK', () => {
    const streak = { empireId: 'empire-01', since: 1000 };
    expect(isSeasonWon(streak, 1000 + SEASON_VICTORY_HOLD_TICKS - 1)).toBe(false);
    expect(isSeasonWon(streak, 1000 + SEASON_VICTORY_HOLD_TICKS)).toBe(true);
    const early = { empireId: 'empire-01', since: 0 };
    expect(victoryTicksLeft(early, SEASON_VICTORY_HOLD_TICKS)).toBe(SEASON_VICTORY_MIN_TICK - SEASON_VICTORY_HOLD_TICKS);
    expect(isSeasonWon(early, SEASON_VICTORY_MIN_TICK)).toBe(true);
    expect(isSeasonWon(null, 5000)).toBe(false);
  });
});
