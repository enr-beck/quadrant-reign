/**
 * Schutzregeln für Angriffe und Spionage: Anfängerschutz, Größenkorridor, Angriffs-Cooldown.
 */
import {
  ATTACK_COOLDOWN_TICKS,
  BUILDING_IDS,
  SCORE_PER_BUILDING,
  SCORE_PER_QUADRANT,
  SCORE_PER_SHIP_POINT,
  SHIP_TYPE_IDS,
  SHIPS,
  SIZE_CORRIDOR_MAX,
  SIZE_CORRIDOR_MIN,
} from './constants';
import { fail, hasOwn, OK, REASONS } from './reasons';
import type { Empire, EmpireId, GameState, ShipCounts, ValidationResult } from './types';

function shipPoints(ships: ShipCounts): number {
  let points = 0;
  for (const id of SHIP_TYPE_IDS) {
    const count = ships[id] ?? 0;
    if (count === 0) continue;
    const def = SHIPS[id];
    points += count * (def.attack + def.defense + def.spyAttack + def.spyDefense);
  }
  return points;
}

/** Punkte eines Imperiums für den Größenkorridor (Flotten unterwegs zählen mit). */
export function getEmpireScore(empire: Empire): number {
  let buildings = 0;
  for (const id of BUILDING_IDS) buildings += empire.buildings[id];
  let ships = shipPoints(empire.ships);
  for (const fleet of empire.fleets) ships += shipPoints(fleet.ships);
  return (
    empire.quadrants * SCORE_PER_QUADRANT +
    buildings * SCORE_PER_BUILDING +
    ships * SCORE_PER_SHIP_POINT
  );
}

export function isNewbieProtected(state: GameState, empire: Empire): boolean {
  return state.tick < empire.protectedUntilTick;
}

/** Liegt das Ziel im erlaubten Punktebereich relativ zum Angreifer? */
export function checkSizeCorridor(attacker: Empire, target: Empire): ValidationResult {
  const own = getEmpireScore(attacker);
  const other = getEmpireScore(target);
  if (other < own * SIZE_CORRIDOR_MIN) return fail(REASONS.TARGET_TOO_SMALL);
  if (other > own * SIZE_CORRIDOR_MAX) return fail(REASONS.TARGET_TOO_LARGE);
  return OK;
}

/** Gemeinsame Prüfungen für Angriff und Spionage. */
function checkTarget(state: GameState, attackerId: EmpireId, targetId: EmpireId): ValidationResult {
  const attacker = hasOwn(state.empires, attackerId) ? state.empires[attackerId] : undefined;
  if (!attacker) return fail(REASONS.UNKNOWN_EMPIRE);
  const target = hasOwn(state.empires, targetId) ? state.empires[targetId] : undefined;
  if (!target) return fail(REASONS.UNKNOWN_TARGET);
  if (attackerId === targetId) return fail(REASONS.SELF_TARGET);
  if (isNewbieProtected(state, attacker)) return fail(REASONS.ATTACKER_PROTECTED);
  if (isNewbieProtected(state, target)) return fail(REASONS.TARGET_PROTECTED);
  return checkSizeCorridor(attacker, target);
}

export function getAttackCooldownRemaining(state: GameState, attacker: Empire, targetId: EmpireId): number {
  const last = attacker.lastAttackTickByTarget[targetId];
  if (last === undefined) return 0;
  return Math.max(0, last + ATTACK_COOLDOWN_TICKS - state.tick);
}

/** Darf `attackerId` das Ziel angreifen? (ohne Prüfung der Flotte selbst) */
export function checkCanAttack(state: GameState, attackerId: EmpireId, targetId: EmpireId): ValidationResult {
  const base = checkTarget(state, attackerId, targetId);
  if (!base.ok) return base;
  if (getAttackCooldownRemaining(state, state.empires[attackerId]!, targetId) > 0) {
    return fail(REASONS.ATTACK_COOLDOWN);
  }
  return OK;
}

/** Darf `attackerId` das Ziel ausspionieren? (ohne Prüfung der Spione selbst) */
export function checkCanSpy(state: GameState, attackerId: EmpireId, targetId: EmpireId): ValidationResult {
  return checkTarget(state, attackerId, targetId);
}
