/**
 * Laufende Aufträge abbrechen (Phase 111): eine laufende Einrichtung, Schiffe, Annexion oder Forschung.
 * Schiffe bringen die Erstattung wie beim Entlassen (SHIP_DISMISS_REFUND_SHARE vom Grundpreis, also nie Gewinn);
 * Einrichtungen, Annexionen, Forschung und Ausbauten (Phase 146) wie beim Abriss nichts.
 */
import { appendEvents } from './events';
import { getShipDismissRefund } from './modifiers';
import { fail, hasOwn, isPositiveInteger, OK, REASONS } from './reasons';
import { BUILDINGS, RESEARCH, SHIPS } from './constants';
import { updateEmpire } from './state';
import type { Empire, EmpireId, GameState, QueuedOrder, Resources, ValidationResult } from './types';

const NO_REFUND: Resources = { credits: 0, titanium: 0, nexium: 0 };

/** Passt der laufende Auftrag am Index noch genau (Art, Typ, Anzahl)? Sonst wird abgelehnt statt etwas anderes abzubrechen. */
function matchesRunning(empire: Empire, order: QueuedOrder, index: number): boolean {
  if (order.kind === 'research') return empire.activeResearch?.research === order.research;
  if (!Number.isInteger(index) || index < 0) return false;
  switch (order.kind) {
    case 'building': {
      const o = empire.buildQueue[index];
      return o !== undefined && o.building === order.building && o.count === order.count;
    }
    case 'ship': {
      const o = empire.shipQueue[index];
      return o !== undefined && o.shipType === order.shipType && o.count === order.count;
    }
    case 'annex': {
      const o = empire.annexQueue[index];
      return o !== undefined && o.count === order.count;
    }
    case 'upgrade':
      return empire.upgradeQueue?.[index]?.building === order.building;
  }
}

/** Regeln für CANCEL_RUNNING. */
export function checkCancelRunning(empire: Empire, order: QueuedOrder, index: number): ValidationResult {
  switch (order.kind) {
    case 'building':
      if (!hasOwn(BUILDINGS, order.building)) return fail(REASONS.UNKNOWN_BUILDING);
      break;
    case 'ship':
      if (!hasOwn(SHIPS, order.shipType)) return fail(REASONS.UNKNOWN_SHIP_TYPE);
      break;
    case 'research':
      if (!hasOwn(RESEARCH, order.research)) return fail(REASONS.UNKNOWN_RESEARCH);
      break;
    case 'annex':
      break;
    case 'upgrade':
      if (!hasOwn(BUILDINGS, order.building)) return fail(REASONS.UNKNOWN_BUILDING);
      break;
    default:
      return fail(REASONS.UNKNOWN_QUEUE_ORDER);
  }
  if (order.kind !== 'research' && order.kind !== 'upgrade' && !isPositiveInteger(order.count)) return fail(REASONS.INVALID_COUNT);
  return matchesRunning(empire, order, index) ? OK : fail(REASONS.RUNNING_ORDER_NOT_FOUND);
}

/** Erstattung beim Abbruch eines laufenden Auftrags (nur Schiffe, in Credits und Titanium wie beim Entlassen). */
export function getCancelRunningRefund(empire: Empire, order: QueuedOrder): Resources {
  if (order.kind !== 'ship') return NO_REFUND;
  const refund = getShipDismissRefund(empire, order.shipType, order.count);
  return { credits: refund.credits, titanium: refund.titanium, nexium: 0 };
}

/** Bricht den (vorher geprüften) laufenden Auftrag ab und schreibt das Ereignis RUNNING_CANCELLED. */
export function applyCancelRunning(state: GameState, empireId: EmpireId, order: QueuedOrder, index: number): GameState {
  const refund = getCancelRunningRefund(state.empires[empireId]!, order);
  const next = updateEmpire(state, empireId, (e) => {
    const resources = { ...e.resources, credits: e.resources.credits + refund.credits, titanium: e.resources.titanium + refund.titanium };
    switch (order.kind) {
      case 'building':
        return { ...e, buildQueue: e.buildQueue.filter((_, i) => i !== index) };
      case 'ship':
        return { ...e, resources, shipQueue: e.shipQueue.filter((_, i) => i !== index) };
      case 'annex':
        return { ...e, annexQueue: e.annexQueue.filter((_, i) => i !== index) };
      case 'research':
        return { ...e, activeResearch: null };
      case 'upgrade':
        return { ...e, upgradeQueue: (e.upgradeQueue ?? []).filter((_, i) => i !== index) };
    }
  });
  const hasRefund = refund.credits > 0 || refund.titanium > 0;
  return appendEvents(next, [{ empireId, payload: { type: 'RUNNING_CANCELLED', order, ...(hasRefund ? { refund } : {}) } }]);
}
