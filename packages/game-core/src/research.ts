/**
 * Forschungsbaum: Kosten, Dauer, Voraussetzungen und Höchststufen.
 * Jede Forschung gehört zu einer Ebene (RESEARCH_TIERS) mit eigenen Grundkosten und eigener Dauer;
 * jede erreichte Stufe verteuert nur die nächste Stufe derselben Forschung.
 */
import { RACES, RESEARCH, RESEARCH_COST_GROWTH_PER_LEVEL, RESEARCH_TIERS } from './constants';
import { ceilSafe } from './math';
import { fail, OK, REASONS } from './reasons';
import type { Empire, ResearchId, ResearchRequirement, ValidationResult } from './types';

/** Credits-Kosten der nächsten Stufe dieser Forschung. */
export function getResearchCost(empire: Empire, id: ResearchId): number {
  const def = RESEARCH[id];
  const raceFactor = 1 + RACES[empire.race].modifiers.researchCost;
  return ceilSafe(RESEARCH_TIERS[def.tier].baseCost * (1 + RESEARCH_COST_GROWTH_PER_LEVEL * empire.research[id]) * raceFactor);
}

/** Dauer einer Stufe dieser Forschung in Ticks (mit Rassenmodifikator aufgerundet, mindestens 1). */
export function getResearchDuration(empire: Empire, id: ResearchId): number {
  const raceFactor = 1 + RACES[empire.race].modifiers.researchDuration;
  return Math.max(1, ceilSafe(RESEARCH_TIERS[RESEARCH[id].tier].durationTicks * raceFactor));
}

/** Voraussetzungen, die das Imperium noch nicht erfüllt (leer = freigeschaltet). */
export function getMissingRequirements(empire: Empire, id: ResearchId): ResearchRequirement[] {
  return RESEARCH[id].requires.filter((r) => empire.research[r.research] < r.level);
}

export function isResearchMaxed(empire: Empire, id: ResearchId): boolean {
  return empire.research[id] >= RESEARCH[id].maxLevel;
}

/** Freigeschaltet und noch nicht auf Höchststufe – unabhängig von Kosten und laufender Forschung. */
export function isResearchAvailable(empire: Empire, id: ResearchId): boolean {
  return !isResearchMaxed(empire, id) && getMissingRequirements(empire, id).length === 0;
}

/** Regeln für START_RESEARCH (ohne Prüfung auf eine unbekannte ID). */
export function checkCanResearch(empire: Empire, id: ResearchId): ValidationResult {
  if (empire.activeResearch) return fail(REASONS.RESEARCH_IN_PROGRESS);
  if (isResearchMaxed(empire, id)) return fail(REASONS.RESEARCH_MAX_LEVEL);
  if (getMissingRequirements(empire, id).length > 0) return fail(REASONS.RESEARCH_LOCKED);
  if (empire.resources.credits < getResearchCost(empire, id)) return fail(REASONS.INSUFFICIENT_CREDITS);
  return OK;
}

