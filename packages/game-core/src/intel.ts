/**
 * Wissen aus Aufklärungsberichten (Phase 63): ein fremdes Imperium so, wie es der eigene Bericht zeigt.
 * Grundlage für die Schätzungen im Client und für die Entscheidungen der KI, die nur kennt, was sie aufgeklärt hat.
 */
import { BUILDING_IDS, SCORE_PER_BUILDING, SCORE_PER_QUADRANT, SCORE_PER_SHIP_POINT, SHIP_TYPE_IDS, SHIPS } from './constants';
import { getDefensePower } from './combat';
import { getSpyDefensePower } from './espionage';
import { ceilSafe } from './math';
import { getResearchScore } from './protection';
import { createEmpire } from './state';
import type { Empire, KnownIntel, RaceId, ResearchId, ShipCounts, SpyIntel } from './types';

/** Öffentliche Angaben des Ziels, die ohne Spionage bekannt sind. */
export type IntelTarget = Pick<Empire, 'id' | 'name' | 'race' | 'isAI' | 'protectedUntilTick'>;

/**
 * Das Ziel laut Bericht: öffentliche Felder vom Ziel, alles andere aus dem Bericht. Nicht aufgeklärte Schiffe
 * zählen als keine; nicht aufgeklärte Forschung als `assumedResearch` (z. B. die eigene), sonst als Stufe 0.
 */
export function empireFromIntel(
  target: IntelTarget,
  known: KnownIntel,
  assumedResearch?: Record<ResearchId, number>,
): Empire {
  const base = createEmpire(target.id, { name: target.name, race: target.race, isAI: target.isAI });
  return {
    ...base,
    resources: { nexium: 0, ...known.intel.resources },
    quadrants: known.intel.quadrants,
    buildings: { ...base.buildings, ...known.intel.buildings },
    ...(known.intel.buildingLevels ? { buildingLevels: { ...known.intel.buildingLevels } } : {}),
    ships: known.intel.ships ?? {},
    // Berichte vor Phase 51 kennen nicht alle Forschungen
    research: { ...base.research, ...(known.intel.research ?? assumedResearch ?? {}) },
    protectedUntilTick: target.protectedUntilTick,
  };
}

/** Geschätzte Verteidigungskraft laut Bericht (ohne Zufallsschwankung). */
export function estimateDefenseFromIntel(target: IntelTarget, known: KnownIntel, assumedResearch?: Record<ResearchId, number>): number {
  return getDefensePower(empireFromIntel(target, known, assumedResearch));
}

/** Geschätzte Spionageabwehr laut Bericht. */
export function estimateSpyDefenseFromIntel(target: IntelTarget, known: KnownIntel, assumedResearch?: Record<ResearchId, number>): number {
  return getSpyDefensePower(empireFromIntel(target, known, assumedResearch));
}

/**
 * Vorsichtige Schätzung der Schiffe, wenn der Bericht keine enthält (Basisstufe): Die öffentliche Punktzahl minus
 * Quadranten, Gebäude und (falls bekannt) Forschung laut Bericht ergibt die Schiffspunkte (inkl. Flotten unterwegs und Spionageschiffe).
 * Sie werden gleichmäßig auf die Kampfschiffe der Rasse mit Verteidigung verteilt (gleich viele Punkte je Typ).
 * Flotten unterwegs und Spionageschiffe zählen mit, die Schätzung liegt also eher zu hoch. Nutzt nur, was auch ein
 * Spieler weiß. `combatShare` (0 … 1) ist der Anteil der Punkte, den man Kampfschiffen daheim zuschreibt.
 */
export function guessShipsFromScore(race: RaceId, publicScore: number, intel: SpyIntel, combatShare = 1): ShipCounts {
  let buildings = 0;
  for (const id of BUILDING_IDS) buildings += intel.buildings[id] ?? 0;
  // Forschung nur abziehen, wenn der Bericht sie enthält; sonst liegt die Schätzung etwas höher (Phase 85)
  const research = intel.research ? getResearchScore(intel.research) : 0;
  const shipPoints = combatShare * (publicScore - intel.quadrants * SCORE_PER_QUADRANT - buildings * SCORE_PER_BUILDING - research) / SCORE_PER_SHIP_POINT;
  const types = SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === race && SHIPS[id].kind === 'combat' && SHIPS[id].defense > 0);
  const ships: ShipCounts = {};
  if (types.length === 0 || shipPoints <= 0) return ships;
  for (const id of types) {
    const def = SHIPS[id];
    const count = ceilSafe(shipPoints / types.length / (def.attack + def.defense + def.spyAttack + def.spyDefense));
    if (count > 0) ships[id] = count;
  }
  return ships;
}
