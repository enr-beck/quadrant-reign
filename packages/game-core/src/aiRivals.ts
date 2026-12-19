/**
 * Enteilende Rivalen (Phase 149): Imperien vor der KI, die in kurzer Zeit viele Quadranten dazubekommen haben und bei den
 * Quadranten viel weiter vorn liegen als bei den Punkten. Die KI wächst dann schneller mit (aiAnnex) und nimmt sie sich bei
 * Spionage und Angriff zuerst vor (aiSpy, aiAttack). Grundlage sind nur Werte, die jeder in der Rangliste verfolgen kann.
 */
import { areAllied } from './alliances';
import { AI_PURSUIT } from './constants';
import { getEmpireScore } from './protection';
import { getSortedEmpireIds } from './state';
import type { Empire, EmpireId, GameState } from './types';

/** Wachstum der Quadranten über die letzten `ticks` Messpunkte als Faktor (1 = unverändert); 1, solange der Verlauf kürzer ist. */
export function getQuadrantGrowth(empire: Pick<Empire, 'history' | 'quadrants'>, ticks: number): number {
  const before = empire.history[empire.history.length - 1 - ticks]?.quadrants ?? 0;
  return before > 0 ? empire.quadrants / before : 1;
}

/** IDs der enteilenden Rivalen eines Imperiums (siehe AI_PURSUIT); ohne Verbündete. */
export function getRunawayRivals(state: GameState, id: EmpireId): ReadonlySet<EmpireId> {
  const rivals = new Set<EmpireId>();
  const own = state.empires[id];
  if (!AI_PURSUIT.enabled || !own || own.quadrants <= 0) return rivals;
  const ownScore = getEmpireScore(own);
  const ownGrowth = getQuadrantGrowth(own, AI_PURSUIT.growthTicks);
  for (const otherId of getSortedEmpireIds(state)) {
    const other = state.empires[otherId];
    if (otherId === id || !other) continue;
    const quadrantRatio = other.quadrants / own.quadrants;
    if (quadrantRatio < AI_PURSUIT.minQuadrantRatio) continue;
    const growth = getQuadrantGrowth(other, AI_PURSUIT.growthTicks);
    if (growth < AI_PURSUIT.minGrowth || growth <= ownGrowth) continue;
    const score = getEmpireScore(other);
    if (score <= ownScore || score > ownScore * AI_PURSUIT.maxScoreRatio) continue;
    if (quadrantRatio * ownScore < score * AI_PURSUIT.minGapExcess) continue;
    if (!areAllied(state, id, otherId)) rivals.add(otherId);
  }
  return rivals;
}
