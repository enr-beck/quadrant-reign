/**
 * Eingriffe der Spielleitung (Admin). Wer Admin ist, entscheidet allein der Server;
 * hier stehen nur die Regeln, was ein Eingriff darf, und die Übersicht aller Imperien.
 */
import { ADMIN_MAX_VALUE, BUILDING_IDS, BUILDINGS_PER_QUADRANT, SHIPS } from './constants';
import { appendEvents } from './events';
import { getFreeQuadrants, getShipCapacity, getUsedCapacity } from './modifiers';
import { getEmpireScore } from './protection';
import { getRankingPoints } from './ranking';
import { fail, hasOwn, OK } from './reasons';
import { getSortedEmpireIds, updateEmpire } from './state';
import type {
  AdminAction,
  AdminEmpire,
  AdminEmpireChanges,
  AdminView,
  BuildingId,
  Empire,
  GameState,
  ShipCounts,
  ShipTypeId,
  ValidationResult,
} from './types';

const isAdminValue = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= ADMIN_MAX_VALUE;

/** Wendet die Änderungen auf eine Kopie des Imperiums an (ohne Prüfung). */
function changedEmpire(empire: Empire, changes: AdminEmpireChanges): Empire {
  const resources = {
    credits: changes.credits ?? empire.resources.credits,
    titanium: changes.titanium ?? empire.resources.titanium,
  };
  const buildings = { ...empire.buildings };
  for (const [id, count] of Object.entries(changes.buildings ?? {})) buildings[id as BuildingId] = count;
  const ships: ShipCounts = { ...empire.ships };
  for (const [id, count] of Object.entries(changes.ships ?? {})) {
    if (count === 0) delete ships[id as ShipTypeId];
    else ships[id as ShipTypeId] = count;
  }
  return { ...empire, resources, quadrants: changes.quadrants ?? empire.quadrants, buildings, ships };
}

export function validateAdminAction(state: GameState, action: AdminAction): ValidationResult {
  if (action.type !== 'ADMIN_SET_EMPIRE') return fail('UNKNOWN_ACTION');
  if (!hasOwn(state.empires, action.targetId)) return fail('UNKNOWN_TARGET');
  const empire = state.empires[action.targetId]!;
  const { changes } = action;
  const buildings = Object.entries(changes.buildings ?? {});
  const ships = Object.entries(changes.ships ?? {});
  const scalars = [changes.credits, changes.titanium, changes.quadrants].filter((v) => v !== undefined);
  if (scalars.length + buildings.length + ships.length === 0) return fail('NO_CHANGES');

  if (!scalars.every(isAdminValue)) return fail('INVALID_VALUE');
  if (changes.quadrants !== undefined && changes.quadrants < 1) return fail('INVALID_VALUE');
  for (const [id, count] of buildings) {
    if (!(BUILDING_IDS as readonly string[]).includes(id)) return fail('UNKNOWN_BUILDING');
    if (!isAdminValue(count)) return fail('INVALID_VALUE');
  }
  for (const [id, count] of ships) {
    if (!hasOwn(SHIPS, id)) return fail('UNKNOWN_SHIP_TYPE');
    if (SHIPS[id as ShipTypeId].race !== empire.race) return fail('WRONG_RACE');
    if (!isAdminValue(count)) return fail('INVALID_VALUE');
  }
  // Bebaute und im Bau befindliche Einrichtungen brauchen ihre Quadranten
  if (getFreeQuadrants(changedEmpire(empire, changes)) < 0) return fail('NO_FREE_QUADRANTS');
  return OK;
}

/** Setzt die Werte und meldet dem Imperium den Eingriff. Wirft bei ungültiger Aktion (Aufrufer prüft vorher). */
export function applyAdminAction(state: GameState, action: AdminAction): GameState {
  const result = validateAdminAction(state, action);
  if (!result.ok) throw new Error(`applyAdminAction: ${result.reason}`);
  const next = updateEmpire(state, action.targetId, (e) => changedEmpire(e, action.changes));
  return appendEvents(next, [{ empireId: action.targetId, payload: { type: 'ADMIN_ADJUSTED', changes: action.changes } }]);
}

function adminEmpire(empire: Empire): AdminEmpire {
  let shipsAway = 0;
  for (const fleet of empire.fleets) for (const count of Object.values(fleet.ships)) shipsAway += count ?? 0;
  return {
    id: empire.id,
    name: empire.name,
    race: empire.race,
    isAI: empire.isAI,
    points: getRankingPoints(getEmpireScore(empire)),
    resources: { ...empire.resources },
    quadrants: empire.quadrants,
    freeQuadrants: Math.floor(getFreeQuadrants(empire) / BUILDINGS_PER_QUADRANT),
    buildings: { ...empire.buildings },
    ships: { ...empire.ships },
    shipsAway,
    usedCapacity: getUsedCapacity(empire),
    shipCapacity: getShipCapacity(empire),
  };
}

/** Alle Imperien mit ihren Werten, nach Punkten absteigend (bei Gleichstand nach ID). */
export function getAdminView(state: GameState): AdminView {
  const empires = getSortedEmpireIds(state).map((id) => adminEmpire(state.empires[id]!));
  empires.sort((a, b) => b.points - a.points || (a.id < b.id ? -1 : 1));
  return { tick: state.tick, empires };
}
