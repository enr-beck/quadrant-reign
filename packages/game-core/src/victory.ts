/**
 * Siegbedingung einer Season (Phase 125): Anteil des führenden Imperiums an allen Punkten und wie lange es ihn schon
 * hält. Reine Funktionen; der Server führt die Serie, der Client zeigt den Stand aus der Spielersicht.
 */
import { SEASON_VICTORY_HOLD_TICKS, SEASON_VICTORY_MIN_TICK } from './constants';
import type { EmpireId } from './types';

/** Führendes Imperium und sein Anteil an allen Punkten (0–1). */
export interface VictoryLeader {
  empireId: EmpireId;
  share: number;
}

/** Seit `since` hält `empireId` den nötigen Anteil ohne Unterbrechung. */
export interface VictoryStreak {
  empireId: EmpireId;
  since: number;
}

/** Imperium mit den meisten Punkten (bei Gleichstand die kleinere ID) und sein Anteil; null ohne Punkte. */
export function getVictoryLeader(empires: Iterable<{ id: EmpireId; score: number }>): VictoryLeader | null {
  let total = 0;
  let best: { id: EmpireId; score: number } | null = null;
  for (const e of empires) {
    total += e.score;
    if (!best || e.score > best.score || (e.score === best.score && e.id < best.id)) best = e;
  }
  return best && total > 0 ? { empireId: best.id, share: best.score / total } : null;
}

/** Erreicht der Anteil die Schwelle (in Prozent, 0 = Siegbedingung aus)? */
export function reachesVictoryShare(leader: VictoryLeader | null, sharePercent: number): leader is VictoryLeader {
  return sharePercent > 0 && leader !== null && leader.share * 100 >= sharePercent;
}

/** Serie nach einem Tick: gleicher Führender über der Schwelle verlängert, sonst neu bzw. beendet. */
export function nextVictoryStreak(previous: VictoryStreak | null, leader: VictoryLeader | null, tick: number, sharePercent: number): VictoryStreak | null {
  if (!reachesVictoryShare(leader, sharePercent)) return null;
  return previous?.empireId === leader.empireId ? previous : { empireId: leader.empireId, since: tick };
}

/** Ticks, bis die Serie zum Sieg reicht (0 = gewonnen); berücksichtigt auch SEASON_VICTORY_MIN_TICK. */
export function victoryTicksLeft(streak: VictoryStreak, tick: number): number {
  return Math.max(0, streak.since + SEASON_VICTORY_HOLD_TICKS - tick, SEASON_VICTORY_MIN_TICK - tick);
}

export function isSeasonWon(streak: VictoryStreak | null, tick: number): streak is VictoryStreak {
  return streak !== null && victoryTicksLeft(streak, tick) === 0;
}
