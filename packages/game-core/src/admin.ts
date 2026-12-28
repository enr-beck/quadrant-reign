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
  AdminFieldChange,
  AdminFleet,
  AdminView,
  BuildingId,
  Empire,
  GameState,
  ShipCounts,
  ShipTypeId,
  ValidationResult,
} from './types';

const SCALARS = ['credits', 'titanium', 'nexium', 'quadrants'] as const;

const isAdminValue = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= ADMIN_MAX_VALUE;

const isAdminDelta = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && Math.abs(value) <= ADMIN_MAX_VALUE;

const scalarOf = (empire: Empire, key: (typeof SCALARS)[number]): number =>
  key === 'quadrants' ? empire.quadrants : empire.resources[key];

/** Eigener Wert eines Zählers; fremde Schlüssel wie „toString“ zählen als 0. */
const countOf = (counts: Partial<Record<string, number>>, id: string): number => (hasOwn(counts, id) ? (counts[id] ?? 0) : 0);

/** Alle Einträge einer Änderung als flache Liste. */
function entries(changes: AdminEmpireChanges | undefined): { key: string; value: unknown }[] {
  if (!changes) return [];
  const list: { key: string; value: unknown }[] = [];
  for (const key of SCALARS) if (changes[key] !== undefined) list.push({ key, value: changes[key] });
  for (const [id, value] of Object.entries(changes.buildings ?? {})) list.push({ key: `building:${id}`, value });
  for (const [id, value] of Object.entries(changes.ships ?? {})) list.push({ key: `ship:${id}`, value });
  return list;
}

/**
 * Löst die Zuschläge (deltas) mit den aktuellen Werten des Imperiums zu absoluten Werten auf und fügt
 * sie mit den gesetzten Werten zusammen. Ohne Prüfung der Ergebnisse (das macht validateAdminAction).
 */
export function resolveAdminChanges(empire: Empire, action: AdminAction): AdminEmpireChanges {
  const resolved: AdminEmpireChanges = { ...action.changes };
  if (action.changes.buildings) resolved.buildings = { ...action.changes.buildings };
  if (action.changes.ships) resolved.ships = { ...action.changes.ships };
  const deltas = action.deltas;
  if (!deltas) return resolved;
  for (const key of SCALARS) {
    const d = deltas[key];
    if (d !== undefined) resolved[key] = scalarOf(empire, key) + d;
  }
  for (const [id, d] of Object.entries(deltas.buildings ?? {})) {
    resolved.buildings = { ...resolved.buildings, [id]: countOf(empire.buildings, id) + (d ?? 0) };
  }
  for (const [id, d] of Object.entries(deltas.ships ?? {})) {
    resolved.ships = { ...resolved.ships, [id]: countOf(empire.ships, id) + (d ?? 0) };
  }
  return resolved;
}

/** Wendet absolute Werte auf eine Kopie des Imperiums an (ohne Prüfung). */
function changedEmpire(empire: Empire, changes: AdminEmpireChanges): Empire {
  const resources = {
    credits: changes.credits ?? empire.resources.credits,
    titanium: changes.titanium ?? empire.resources.titanium,
    nexium: changes.nexium ?? empire.resources.nexium,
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
  const set = entries(action.changes);
  const add = entries(action.deltas);
  if (set.length + add.length === 0) return fail('NO_CHANGES');

  // Zuschläge: ganze Zahlen, Betrag bis zum Maximum; kein Feld zugleich setzen und ändern
  if (!add.every((e) => isAdminDelta(e.value))) return fail('INVALID_VALUE');
  const setKeys = new Set(set.map((e) => e.key));
  if (add.some((e) => setKeys.has(e.key))) return fail('INVALID_VALUE');

  const changes = resolveAdminChanges(empire, action);
  const scalars = SCALARS.map((key) => changes[key]).filter((v) => v !== undefined);
  if (!scalars.every(isAdminValue)) return fail('INVALID_VALUE');
  if (changes.quadrants !== undefined && changes.quadrants < 1) return fail('INVALID_VALUE');
  for (const [id, count] of Object.entries(changes.buildings ?? {})) {
    if (!(BUILDING_IDS as readonly string[]).includes(id)) return fail('UNKNOWN_BUILDING');
    if (!isAdminValue(count)) return fail('INVALID_VALUE');
  }
  for (const [id, count] of Object.entries(changes.ships ?? {})) {
    if (!hasOwn(SHIPS, id)) return fail('UNKNOWN_SHIP_TYPE');
    if (SHIPS[id as ShipTypeId].race !== empire.race) return fail('WRONG_RACE');
    if (!isAdminValue(count)) return fail('INVALID_VALUE');
  }
  // Bebaute und im Bau befindliche Einrichtungen brauchen ihre Quadranten
  if (getFreeQuadrants(changedEmpire(empire, changes)) < 0) return fail('NO_FREE_QUADRANTS');
  return OK;
}

/**
 * Setzt die Werte und meldet dem Imperium den Eingriff (mit den aufgelösten absoluten Werten).
 * Das Imperium sammelt danach keine Achievements mehr (`adminAdjusted`, Phase 170).
 * Wirft bei ungültiger Aktion (Aufrufer prüft vorher).
 */
export function applyAdminAction(state: GameState, action: AdminAction): GameState {
  const result = validateAdminAction(state, action);
  if (!result.ok) throw new Error(`applyAdminAction: ${result.reason}`);
  const changes = resolveAdminChanges(state.empires[action.targetId]!, action);
  const next = updateEmpire(state, action.targetId, (e) => ({ ...changedEmpire(e, changes), adminAdjusted: true }));
  return appendEvents(next, [{ empireId: action.targetId, payload: { type: 'ADMIN_ADJUSTED', changes } }]);
}

/**
 * Felder, deren Wert sich durch die Aktion ändert, mit altem und neuem Wert (für das Änderungsprotokoll).
 * Aufrufen vor dem Anwenden, mit einer gültigen Aktion.
 */
export function adminFieldChanges(state: GameState, action: AdminAction): AdminFieldChange[] {
  const empire = state.empires[action.targetId];
  if (!empire) return [];
  const changes = resolveAdminChanges(empire, action);
  const list: AdminFieldChange[] = [];
  for (const field of SCALARS) {
    const after = changes[field];
    const before = scalarOf(empire, field);
    if (after !== undefined && after !== before) list.push({ field, before, after });
  }
  for (const id of BUILDING_IDS) {
    const after = changes.buildings?.[id];
    const before = countOf(empire.buildings, id);
    if (after !== undefined && after !== before) list.push({ field: 'building', id, before, after });
  }
  for (const [id, after] of Object.entries(changes.ships ?? {}) as [ShipTypeId, number][]) {
    const before = countOf(empire.ships, id);
    if (after !== before) list.push({ field: 'ship', id, before, after });
  }
  return list;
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
  return { tick: state.tick, empires, incomingFleets: getIncomingFleets(state) };
}

/** Alle Flotten auf dem Hinflug, die zuerst ankommenden zuerst (bei Gleichstand nach Flotten-ID). */
export function getIncomingFleets(state: GameState): AdminFleet[] {
  const fleets: AdminFleet[] = [];
  for (const id of getSortedEmpireIds(state)) {
    for (const fleet of state.empires[id]!.fleets) {
      if (fleet.phase !== 'outbound') continue;
      fleets.push({
        fleetId: fleet.id,
        ownerId: id,
        targetId: fleet.targetId,
        ships: { ...fleet.ships },
        ticksLeft: fleet.ticksLeft,
        ...(fleet.mission ? { mission: fleet.mission } : {}),
      });
    }
  }
  return fleets.sort((a, b) => a.ticksLeft - b.ticksLeft || a.fleetId - b.fleetId);
}
