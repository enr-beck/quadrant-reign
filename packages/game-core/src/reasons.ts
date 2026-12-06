import type { ValidationResult } from './types';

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
  RESEARCH_MAX_LEVEL: 'RESEARCH_MAX_LEVEL',
  RESEARCH_LOCKED: 'RESEARCH_LOCKED',
  // Phase 2: Ziele & Schutzregeln
  UNKNOWN_TARGET: 'UNKNOWN_TARGET',
  SELF_TARGET: 'SELF_TARGET',
  ATTACKER_PROTECTED: 'ATTACKER_PROTECTED',
  TARGET_PROTECTED: 'TARGET_PROTECTED',
  TARGET_TOO_SMALL: 'TARGET_TOO_SMALL',
  TARGET_TOO_LARGE: 'TARGET_TOO_LARGE',
  ATTACK_COOLDOWN: 'ATTACK_COOLDOWN',
  NOT_PROTECTED: 'NOT_PROTECTED',
  // Phase 2: Flotten & Spionage
  EMPTY_FLEET: 'EMPTY_FLEET',
  NOT_A_COMBAT_SHIP: 'NOT_A_COMBAT_SHIP',
  NOT_ENOUGH_SHIPS: 'NOT_ENOUGH_SHIPS',
  UNKNOWN_SPY_MISSION: 'UNKNOWN_SPY_MISSION',
  NOT_ENOUGH_SPIES: 'NOT_ENOUGH_SPIES',
  NO_SPY_ACTIONS_LEFT: 'NO_SPY_ACTIONS_LEFT',
  // Markt
  UNKNOWN_TRADE_SIDE: 'UNKNOWN_TRADE_SIDE',
  MARKET_PRICE_LIMIT: 'MARKET_PRICE_LIMIT',
  // Warteschlangen
  UNKNOWN_QUEUE_ORDER: 'UNKNOWN_QUEUE_ORDER',
  QUEUE_FULL: 'QUEUE_FULL',
  QUEUE_ENTRY_NOT_FOUND: 'QUEUE_ENTRY_NOT_FOUND',
  QUEUE_CANNOT_MOVE: 'QUEUE_CANNOT_MOVE',
  // Admin
  INVALID_VALUE: 'INVALID_VALUE',
  NO_CHANGES: 'NO_CHANGES',
} as const;

export type Reason = (typeof REASONS)[keyof typeof REASONS];

export const OK: ValidationResult = { ok: true };

export function fail(reason: Reason): ValidationResult {
  return { ok: false, reason };
}

export function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

/** Eigene Eigenschaft (schützt vor Prototyp-Schlüsseln wie "toString"). */
export function hasOwn(record: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}
