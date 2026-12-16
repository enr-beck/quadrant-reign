/**
 * Forschungsbaum: Kosten, Dauer, Voraussetzungen und Höchststufen.
 * Jede Forschung gehört zu einer Ebene (RESEARCH_TIERS) mit eigenen Grundkosten und eigener Dauer;
 * jede erreichte Stufe verteuert nur die nächste Stufe derselben Forschung.
 */
import {
  RACES,
  RESEARCH,
  RESEARCH_COST_GROWTH_PER_LEVEL,
  RESEARCH_IDS,
  RESEARCH_MASTER,
  RESEARCH_MASTER_DURATION_TICKS,
  RESEARCH_MASTER_NEXIUM_BASE,
  RESEARCH_MASTER_NEXIUM_GROWTH,
  RESEARCH_NEXIUM_FROM_LEVEL,
  RESEARCH_NEXIUM_PER_LEVEL,
  RESEARCH_NEXIUM_TIER,
  RESEARCH_TIER_SLOTS,
  RESEARCH_TIERS,
} from './constants';
import { ceilSafe, tidyFraction } from './math';
import { getSpecialShipType } from './specialShips';
import { fail, OK, REASONS } from './reasons';
import type { Empire, ResearchId, ResearchRequirement, ResearchTier, ValidationResult } from './types';

// ---------------------------------------------------------------------------
// Meisterstufen (Phase 145)
// ---------------------------------------------------------------------------

/** Hat diese Forschung Meisterstufen (RESEARCH_MASTER)? */
export function hasMasterLevels(id: ResearchId): boolean {
  return RESEARCH_MASTER[id] !== undefined;
}

/** Erreichte Meisterstufen (Stufen über maxLevel). */
export function getMasterLevel(empire: Pick<Empire, 'research'>, id: ResearchId): number {
  return Math.max(0, empire.research[id] - RESEARCH[id].maxLevel);
}

/** Ist die nächste Stufe eine Meisterstufe? */
export function isMasterStep(empire: Pick<Empire, 'research'>, id: ResearchId): boolean {
  return hasMasterLevels(id) && empire.research[id] >= RESEARCH[id].maxLevel;
}

/** Höchste mögliche Stufe: maxLevel, mit Meisterstufen unbegrenzt. */
export function getResearchLevelLimit(id: ResearchId): number {
  return hasMasterLevels(id) ? Number.POSITIVE_INFINITY : RESEARCH[id].maxLevel;
}

/** Ist mit dieser Stufe nichts mehr zu erforschen (Höchststufe ohne Meisterstufen)? */
export function isResearchLevelMaxed(id: ResearchId, level: number): boolean {
  return level >= RESEARCH[id].maxLevel && !hasMasterLevels(id);
}

/** Wirkung der Meisterstufen allein (gedeckelt mit maxTotal); 0 ohne Meisterstufen. */
export function getMasterEffect(empire: Pick<Empire, 'research'>, id: ResearchId): number {
  const master = RESEARCH_MASTER[id];
  const levels = getMasterLevel(empire, id);
  if (!master || levels <= 0) return 0;
  const total = tidyFraction(master.effect * levels);
  return master.maxTotal === undefined ? total : Math.min(total, master.maxTotal);
}

/**
 * Wirkung einer Forschung in den Einheiten von effectPerLevel: Stufen bis maxLevel × effectPerLevel plus Meisterstufen
 * (Phase 145). Alle Formeln lesen die Wirkung hierüber statt über die rohe Stufe.
 */
export function getResearchEffect(empire: Pick<Empire, 'research'>, id: ResearchId): number {
  const def = RESEARCH[id];
  const base = def.effectPerLevel * Math.min(empire.research[id], def.maxLevel);
  const master = getMasterEffect(empire, id);
  return master > 0 ? tidyFraction(base + master) : base;
}

/** Wirkung umgerechnet in normale Stufen (für Formeln, die mit der Stufe rechnen; z. B. 10 + Meisterwirkung/Stufenwirkung). */
export function getEffectiveResearchLevel(empire: Pick<Empire, 'research'>, id: ResearchId): number {
  const def = RESEARCH[id];
  return def.effectPerLevel > 0 ? tidyFraction(getResearchEffect(empire, id) / def.effectPerLevel) : Math.min(empire.research[id], def.maxLevel);
}

/** Credits-Kosten der nächsten Stufe dieser Forschung (Meisterstufen: keine Credits). */
export function getResearchCost(empire: Empire, id: ResearchId): number {
  if (isMasterStep(empire, id)) return 0;
  const def = RESEARCH[id];
  const raceFactor = 1 + RACES[empire.race].modifiers.researchCost;
  return ceilSafe(RESEARCH_TIERS[def.tier].baseCost * (1 + RESEARCH_COST_GROWTH_PER_LEVEL * empire.research[id]) * raceFactor);
}

/**
 * Nexium-Kosten der nächsten Stufe (Phase 89): nur Ebene RESEARCH_NEXIUM_TIER ab Zielstufe RESEARCH_NEXIUM_FROM_LEVEL,
 * mit dem Rassenfaktor der Forschungskosten (aufgerundet); sonst 0.
 */
export function getResearchNexiumCost(empire: Empire, id: ResearchId): number {
  if (isMasterStep(empire, id)) {
    const m = getMasterLevel(empire, id) + 1;
    const masterFactor = 1 + RACES[empire.race].modifiers.researchCost;
    return ceilSafe(RESEARCH_MASTER_NEXIUM_BASE * RESEARCH_MASTER_NEXIUM_GROWTH ** (m - 1) * masterFactor);
  }
  const target = empire.research[id] + 1;
  if (RESEARCH[id].tier !== RESEARCH_NEXIUM_TIER || target < RESEARCH_NEXIUM_FROM_LEVEL) return 0;
  const raceFactor = 1 + RACES[empire.race].modifiers.researchCost;
  return ceilSafe(RESEARCH_NEXIUM_PER_LEVEL * (target - RESEARCH_NEXIUM_FROM_LEVEL + 1) * raceFactor);
}

/** Dauer einer Stufe dieser Forschung in Ticks (mit Rassenmodifikator aufgerundet, mindestens 1). */
export function getResearchDuration(empire: Empire, id: ResearchId): number {
  const raceFactor = 1 + RACES[empire.race].modifiers.researchDuration;
  const base = isMasterStep(empire, id) ? RESEARCH_MASTER_DURATION_TICKS : RESEARCH_TIERS[RESEARCH[id].tier].durationTicks;
  return Math.max(1, ceilSafe(base * raceFactor));
}

/** Voraussetzungen, die das Imperium noch nicht erfüllt (leer = freigeschaltet). */
export function getMissingRequirements(empire: Empire, id: ResearchId): ResearchRequirement[] {
  return RESEARCH[id].requires.filter((r) => empire.research[r.research] < r.level);
}

export function isResearchMaxed(empire: Empire, id: ResearchId): boolean {
  return isResearchLevelMaxed(id, empire.research[id]);
}

// ---------------------------------------------------------------------------
// Forschungsplätze (Phase 59)
// ---------------------------------------------------------------------------

/** Stufen inklusive der laufenden Forschung (die laufende belegt schon ihren Platz). */
export function getStartedResearchLevels(empire: Pick<Empire, 'research' | 'activeResearch'>): Record<ResearchId, number> {
  const levels = { ...empire.research };
  if (empire.activeResearch) levels[empire.activeResearch.research] += 1;
  return levels;
}

/** Plätze einer Ebene; null = unbegrenzt. */
export function getResearchSlots(tier: ResearchTier): number | null {
  return RESEARCH_TIER_SLOTS[tier] ?? null;
}

/** Belegte Plätze einer Ebene: Forschungen mit Stufe ≥ 1 nach `levels` (Standard: erreicht plus laufende). */
export function getUsedResearchSlots(
  empire: Pick<Empire, 'research' | 'activeResearch'>,
  tier: ResearchTier,
  levels: Record<ResearchId, number> = getStartedResearchLevels(empire),
): number {
  return RESEARCH_IDS.filter((id) => RESEARCH[id].tier === tier && levels[id] > 0).length;
}

/**
 * Darf diese Forschung (weiter) erforscht werden, ohne die Plätze ihrer Ebene zu überschreiten? Begonnene Forschungen
 * immer – auch wenn das Imperium noch aus der Zeit vor den Plätzen mehr hat.
 */
export function hasFreeResearchSlot(
  empire: Pick<Empire, 'research' | 'activeResearch'>,
  id: ResearchId,
  levels: Record<ResearchId, number> = getStartedResearchLevels(empire),
): boolean {
  const slots = getResearchSlots(RESEARCH[id].tier);
  if (slots === null || levels[id] > 0) return true;
  return getUsedResearchSlots(empire, RESEARCH[id].tier, levels) < slots;
}

/** Regeln für ABANDON_RESEARCH (ohne Prüfung auf eine unbekannte ID). */
export function checkCanAbandonResearch(empire: Empire, id: ResearchId): ValidationResult {
  if (getResearchSlots(RESEARCH[id].tier) === null) return fail(REASONS.RESEARCH_NOT_ABANDONABLE);
  if (empire.activeResearch?.research === id) return fail(REASONS.RESEARCH_IN_PROGRESS);
  if (empire.research[id] <= 0) return fail(REASONS.RESEARCH_NOT_STARTED);
  return OK;
}

/** Freigeschaltet, noch nicht auf Höchststufe und ein Platz frei – unabhängig von Kosten und laufender Forschung. */
export function isResearchAvailable(empire: Empire, id: ResearchId): boolean {
  return (
    isResearchForRace(empire, id) &&
    !isResearchMaxed(empire, id) &&
    getMissingRequirements(empire, id).length === 0 &&
    hasFreeResearchSlot(empire, id)
  );
}

/** Sonderprojekte gibt es nur für Rassen, deren Spezialschiff schon existiert (Phase 92); alle übrigen Forschungen für alle. */
export function isResearchForRace(empire: Pick<Empire, 'race'>, id: ResearchId): boolean {
  return id !== 'specialProjects' || getSpecialShipType(empire.race) !== undefined;
}

/** Regeln für START_RESEARCH (ohne Prüfung auf eine unbekannte ID). */
export function checkCanResearch(empire: Empire, id: ResearchId): ValidationResult {
  if (empire.activeResearch) return fail(REASONS.RESEARCH_IN_PROGRESS);
  if (isResearchMaxed(empire, id)) return fail(REASONS.RESEARCH_MAX_LEVEL);
  // Sonderprojekte nur für Rassen, deren Spezialschiff es schon gibt (Phase 92; die übrigen folgen in Teil 3)
  if (!isResearchForRace(empire, id)) return fail(REASONS.RESEARCH_NOT_FOR_RACE);
  if (getMissingRequirements(empire, id).length > 0) return fail(REASONS.RESEARCH_LOCKED);
  if (!hasFreeResearchSlot(empire, id)) return fail(REASONS.RESEARCH_SLOTS_FULL);
  if (empire.resources.credits < getResearchCost(empire, id)) return fail(REASONS.INSUFFICIENT_CREDITS);
  if (empire.resources.nexium < getResearchNexiumCost(empire, id)) return fail(REASONS.INSUFFICIENT_NEXIUM);
  return OK;
}

