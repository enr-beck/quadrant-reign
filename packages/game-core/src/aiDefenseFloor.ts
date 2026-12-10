/**
 * Erinnerung der KI an verlorene Angriffe (Phase 65): Der Kampfbericht des Angreifers zeigt nur die Stufe des
 * Kräfteverhältnisses (getCombatForceTier). Daraus folgt eine Mindestverteidigung des Ziels, die die KI bis
 * AI_DEFENSE_FLOOR_MAX_AGE_TICKS als Untergrenze ihrer Schätzung nimmt. Ein gewonnener Angriff löscht sie.
 */
import { getCombatForceTierRange } from './combat';
import { AI_DEFENSE_FLOOR_MAX_AGE_TICKS, COMBAT_RANDOM_VARIANCE } from './constants';
import type { CombatReport, Empire, EmpireId } from './types';

/**
 * Kleinste Verteidigung (ohne Glück), die zum Bericht des Angreifers passt: eigene Angriffskraft ÷ obere Grenze der
 * Stufe ÷ größtmögliches Glück des Verteidigers. 0, wenn der Bericht keine Stufe hat oder die Stufe nach oben offen ist.
 */
export function getDefenseFloorFromReport(report: CombatReport): number {
  if (!report.forceTier) return 0;
  const { max } = getCombatForceTierRange(report.forceTier);
  return Number.isFinite(max) && max > 0 ? report.attackPower / max / (1 + COMBAT_RANDOM_VARIANCE) : 0;
}

/** Merkt (Niederlage) bzw. löscht (Sieg) die Mindestverteidigung des Ziels und räumt veraltete auf; nur für KI-Imperien. */
export function recordAiDefenseFloor(empire: Empire, report: CombatReport, tick: number): Empire {
  if (!empire.isAI) return empire;
  const { [report.defenderId]: _old, ...rest } = empire.aiDefenseFloors ?? {};
  const floor = report.attackerWon ? 0 : getDefenseFloorFromReport(report);
  const fresh = Object.fromEntries(Object.entries(rest).filter(([, f]) => f && tick - f.tick <= AI_DEFENSE_FLOOR_MAX_AGE_TICKS));
  const floors = floor > 0 ? { ...fresh, [report.defenderId]: { tick, defense: floor } } : fresh;
  if (Object.keys(floors).length > 0) return { ...empire, aiDefenseFloors: floors };
  const { aiDefenseFloors: _none, ...without } = empire;
  return without;
}

/** Gemerkte Mindestverteidigung des Ziels, solange sie nicht veraltet ist; sonst null. */
export function getAiDefenseFloor(empire: Empire, targetId: EmpireId, tick: number): number | null {
  const floor = empire.aiDefenseFloors?.[targetId];
  return floor && tick - floor.tick <= AI_DEFENSE_FLOOR_MAX_AGE_TICKS ? floor.defense : null;
}
