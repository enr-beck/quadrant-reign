import { BUILDINGS, RESEARCH, RESEARCH_DURATION_TICKS, SHIPS } from './constants';
import { appendEvents } from './events';
import {
  getAnnexCost,
  getBuildingCost,
  getFreeQuadrants,
  getResearchCost,
  getShipBuildTicks,
  getShipCapacity,
  getShipCost,
  getUsedCapacity,
} from './modifiers';
import { updateEmpire } from './state';
import type { Empire, GameState, PlayerAction, Resources, ValidationResult } from './types';

/** Stabile Ablehnungsgründe, damit UI und Server sie übersetzen können. */
export const REASONS = {
  UNKNOWN_EMPIRE: 'UNKNOWN_EMPIRE',
  UNKNOWN_ACTION: 'UNKNOWN_ACTION',
  INVALID_COUNT: 'INVALID_COUNT',
  UNKNOWN_BUILDING: 'UNKNOWN_BUILDING',
  UNKNOWN_SHIP_TYPE: 'UNKNOWN_SHIP_TYPE',
  UNKNOWN_RESEARCH: 'UNKNOWN_RESEARCH',
  WRONG_RACE: 'WRONG_RACE',
  INSUFFICIENT_CREDITS: 'INSUFFICIENT_CREDITS',
  INSUFFICIENT_TITANIUM: 'INSUFFICIENT_TITANIUM',
  NO_FREE_QUADRANTS: 'NO_FREE_QUADRANTS',
  NOT_ENOUGH_BUILDINGS: 'NOT_ENOUGH_BUILDINGS',
  INSUFFICIENT_CAPACITY: 'INSUFFICIENT_CAPACITY',
  RESEARCH_IN_PROGRESS: 'RESEARCH_IN_PROGRESS',
} as const;

const OK: ValidationResult = { ok: true };
const fail = (reason: string): ValidationResult => ({ ok: false, reason });

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

function hasOwn(record: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function checkAffordable(empire: Empire, cost: Resources): ValidationResult {
  if (empire.resources.credits < cost.credits) return fail(REASONS.INSUFFICIENT_CREDITS);
  if (empire.resources.titanium < cost.titanium) return fail(REASONS.INSUFFICIENT_TITANIUM);
  return OK;
}

function pay(empire: Empire, cost: Resources): Resources {
  return {
    credits: empire.resources.credits - cost.credits,
    titanium: empire.resources.titanium - cost.titanium,
  };
}

/** Prüft, ob eine Aktion im aktuellen Zustand erlaubt ist. Ändert nichts. */
export function validateAction(state: GameState, action: PlayerAction): ValidationResult {
  const empire = hasOwn(state.empires, action.empireId) ? state.empires[action.empireId] : undefined;
  if (!empire) return fail(REASONS.UNKNOWN_EMPIRE);

  switch (action.type) {
    case 'ANNEX_QUADRANTS': {
      if (!isPositiveInteger(action.count)) return fail(REASONS.INVALID_COUNT);
      return checkAffordable(empire, { credits: getAnnexCost(empire, action.count), titanium: 0 });
    }
    case 'BUILD': {
      if (!hasOwn(BUILDINGS, action.building)) return fail(REASONS.UNKNOWN_BUILDING);
      if (!isPositiveInteger(action.count)) return fail(REASONS.INVALID_COUNT);
      if (action.count > getFreeQuadrants(empire)) return fail(REASONS.NO_FREE_QUADRANTS);
      return checkAffordable(empire, getBuildingCost(action.building, action.count));
    }
    case 'DEMOLISH': {
      if (!hasOwn(BUILDINGS, action.building)) return fail(REASONS.UNKNOWN_BUILDING);
      if (!isPositiveInteger(action.count)) return fail(REASONS.INVALID_COUNT);
      if (action.count > empire.buildings[action.building]) return fail(REASONS.NOT_ENOUGH_BUILDINGS);
      return OK;
    }
    case 'BUILD_SHIPS': {
      if (!hasOwn(SHIPS, action.shipType)) return fail(REASONS.UNKNOWN_SHIP_TYPE);
      if (SHIPS[action.shipType].race !== empire.race) return fail(REASONS.WRONG_RACE);
      if (!isPositiveInteger(action.count)) return fail(REASONS.INVALID_COUNT);
      if (getUsedCapacity(empire) + action.count > getShipCapacity(empire)) {
        return fail(REASONS.INSUFFICIENT_CAPACITY);
      }
      return checkAffordable(empire, getShipCost(empire, action.shipType, action.count));
    }
    case 'START_RESEARCH': {
      if (!hasOwn(RESEARCH, action.research)) return fail(REASONS.UNKNOWN_RESEARCH);
      if (empire.activeResearch) return fail(REASONS.RESEARCH_IN_PROGRESS);
      return checkAffordable(empire, { credits: getResearchCost(empire), titanium: 0 });
    }
    default: {
      const unknown: never = action;
      void unknown;
      return fail(REASONS.UNKNOWN_ACTION);
    }
  }
}

/**
 * Wendet eine Aktion an und gibt einen neuen State zurück (Eingabe bleibt unverändert).
 * Validiert intern erneut und wirft bei ungültiger Aktion – Aufrufer prüfen vorher mit validateAction.
 */
export function applyAction(state: GameState, action: PlayerAction): GameState {
  const result = validateAction(state, action);
  if (!result.ok) {
    throw new Error(`applyAction: ungültige Aktion ${action.type} (${result.reason})`);
  }

  switch (action.type) {
    case 'ANNEX_QUADRANTS': {
      const cost = getAnnexCost(state.empires[action.empireId]!, action.count);
      const next = updateEmpire(state, action.empireId, (e) => ({
        ...e,
        resources: pay(e, { credits: cost, titanium: 0 }),
        quadrants: e.quadrants + action.count,
      }));
      return appendEvents(next, [
        { empireId: action.empireId, payload: { type: 'QUADRANTS_ANNEXED', count: action.count, cost } },
      ]);
    }
    case 'BUILD': {
      return updateEmpire(state, action.empireId, (e) => ({
        ...e,
        resources: pay(e, getBuildingCost(action.building, action.count)),
        buildQueue: [
          ...e.buildQueue,
          { building: action.building, count: action.count, ticksLeft: BUILDINGS[action.building].buildTicks },
        ],
      }));
    }
    case 'DEMOLISH': {
      const next = updateEmpire(state, action.empireId, (e) => ({
        ...e,
        buildings: { ...e.buildings, [action.building]: e.buildings[action.building] - action.count },
      }));
      return appendEvents(next, [
        {
          empireId: action.empireId,
          payload: { type: 'BUILDINGS_DEMOLISHED', building: action.building, count: action.count },
        },
      ]);
    }
    case 'BUILD_SHIPS': {
      return updateEmpire(state, action.empireId, (e) => ({
        ...e,
        resources: pay(e, getShipCost(e, action.shipType, action.count)),
        shipQueue: [
          ...e.shipQueue,
          { shipType: action.shipType, count: action.count, ticksLeft: getShipBuildTicks(e, action.shipType) },
        ],
      }));
    }
    case 'START_RESEARCH': {
      return updateEmpire(state, action.empireId, (e) => ({
        ...e,
        resources: pay(e, { credits: getResearchCost(e), titanium: 0 }),
        activeResearch: { research: action.research, ticksLeft: RESEARCH_DURATION_TICKS },
      }));
    }
  }
}
