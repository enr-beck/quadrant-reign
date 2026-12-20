/**
 * Ausbaustufen von Einrichtungen (Phase 146): Regeln für den Ausbau eines Einrichtungstyps und das Fortschreiten im Tick.
 * Kosten und Wirkung stehen in modifiers.ts (getBuildingUpgradeCost, getBuildingDensity, getDockShipCapacity),
 * die Werte in constants/buildings.ts.
 */
import { BUILDING_UPGRADE_REQUIRES, BUILDING_UPGRADE_TICKS, BUILDINGS } from './constants';
import { getBuildingUpgradeCost, getNextBuildingLevel, hasRunningUpgrade, isUpgradableBuilding } from './modifiers';
import { fail, hasOwn, OK, REASONS } from './reasons';
import type { BuildingId, Empire, GameEventPayload, UpgradableBuildingId, UpgradeOrder, ValidationResult } from './types';

/** Ist der Ausbau von Einrichtungen freigeschaltet (Nexium-Synthese erforscht)? */
export function isBuildingUpgradeUnlocked(empire: Pick<Empire, 'research'>): boolean {
  return empire.research[BUILDING_UPGRADE_REQUIRES] > 0;
}

/** Darf das Imperium diesen Typ jetzt um eine Stufe ausbauen? Es läuft immer nur ein Ausbau, egal welcher Typ (Phase 151). */
export function checkCanUpgrade(empire: Empire, building: BuildingId): ValidationResult {
  if (!hasOwn(BUILDINGS, building)) return fail(REASONS.UNKNOWN_BUILDING);
  if (!isUpgradableBuilding(building)) return fail(REASONS.BUILDING_NOT_UPGRADABLE);
  if (!isBuildingUpgradeUnlocked(empire)) return fail(REASONS.BUILDING_UPGRADE_LOCKED);
  if (hasRunningUpgrade(empire)) return fail(REASONS.UPGRADE_IN_PROGRESS);
  if (getNextBuildingLevel(empire, building) === null) return fail(REASONS.BUILDING_MAX_LEVEL);
  if (empire.resources.nexium < getBuildingUpgradeCost(empire, building)) return fail(REASONS.INSUFFICIENT_NEXIUM);
  return OK;
}

/** Startet einen (geprüften) Ausbau: zahlt das Nexium und legt den Auftrag an. */
export function startUpgrade(empire: Empire, building: UpgradableBuildingId): Empire {
  const level = getNextBuildingLevel(empire, building)!;
  const cost = getBuildingUpgradeCost(empire, building);
  const order: UpgradeOrder = { building, level, ticksLeft: BUILDING_UPGRADE_TICKS };
  return {
    ...empire,
    resources: { ...empire.resources, nexium: empire.resources.nexium - cost },
    upgradeQueue: [...(empire.upgradeQueue ?? []), order],
  };
}

/** Ein Tick für die laufenden Ausbauten: fertige heben die Stufe ihres Typs. Ändert nichts ohne Ausbauten. */
export function advanceUpgrades(empire: Empire, events: GameEventPayload[]): Pick<Empire, 'buildingLevels' | 'upgradeQueue'> {
  if (!empire.upgradeQueue || empire.upgradeQueue.length === 0) return { buildingLevels: empire.buildingLevels, upgradeQueue: empire.upgradeQueue };
  let levels = empire.buildingLevels;
  const running: UpgradeOrder[] = [];
  for (const order of empire.upgradeQueue) {
    const ticksLeft = order.ticksLeft - 1;
    if (ticksLeft <= 0) {
      levels = { ...levels, [order.building]: order.level };
      events.push({ type: 'BUILDING_UPGRADED', building: order.building, level: order.level });
    } else {
      running.push({ ...order, ticksLeft });
    }
  }
  return { buildingLevels: levels, upgradeQueue: running };
}
