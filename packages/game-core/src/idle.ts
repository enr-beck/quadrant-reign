/**
 * Leerlauf-Warnungen für die Kommandozentrale (Phase 120): was im eigenen Imperium gerade brachliegt.
 * Reine Auswertung des Imperiums – keine Spielregel, ändert nichts. Anzeigetexte liegen im Web.
 */
import {
  LATE_JOIN_CREDITS_PER_QUADRANT,
  LATE_JOIN_HINT_AFTER_PROTECTION_TICKS,
  LATE_JOIN_HINT_CREDITS_SHARE,
  LATE_JOIN_HINT_MIN_JOIN_TICK,
  LATE_JOIN_MAX_EXTRA_PROTECTION_TICKS,
  LATE_JOIN_PROTECTION_PER_TICK,
  NEWBIE_PROTECTION_TICKS,
  RESEARCH_IDS,
} from './constants';
import { getFreeQuadrants, getShipCapacity, getShipExcess, getUsedCapacity } from './modifiers';
import { isResearchAvailable } from './research';
import type { Empire } from './types';

export type IdleWarning =
  /** keine Einrichtung im Bau oder geplant, obwohl Plätze frei sind */
  | { kind: 'buildIdle'; freeSlots: number }
  /** keine Einrichtung im Bau oder geplant und alle Plätze belegt: Quadranten kaufen */
  | { kind: 'noFreeSlots' }
  /** keine Forschung läuft oder ist geplant, obwohl eine verfügbar ist */
  | { kind: 'researchIdle' }
  /** keine Schiffe im Bau oder geplant, obwohl Kapazität frei ist */
  | { kind: 'shipyardIdle'; freeCapacity: number }
  /** mehr Schiffe als Kapazität: überzählige Schiffe zerfallen */
  | { kind: 'overCapacity'; excess: number };

/** Warnungen in fester Reihenfolge: zuerst, was Schaden anrichtet, dann ungenutzte Bauschleifen. */
export function getIdleWarnings(empire: Empire): IdleWarning[] {
  const warnings: IdleWarning[] = [];
  const excess = getShipExcess(empire);
  if (excess > 0) warnings.push({ kind: 'overCapacity', excess });

  const building = empire.buildQueue.length > 0 || empire.queue.some((q) => q.kind === 'building');
  // Laufende oder geplante Quadrantenkäufe schaffen bald neue Plätze
  const annexing = empire.annexQueue.length > 0 || empire.queue.some((q) => q.kind === 'annex');
  if (!building) {
    const freeSlots = getFreeQuadrants(empire);
    if (freeSlots > 0) warnings.push({ kind: 'buildIdle', freeSlots });
    else if (!annexing) warnings.push({ kind: 'noFreeSlots' });
  }

  const researching = empire.activeResearch !== null || empire.queue.some((q) => q.kind === 'research');
  if (!researching && RESEARCH_IDS.some((id) => isResearchAvailable(empire, id))) warnings.push({ kind: 'researchIdle' });

  const shipBuilding = empire.shipQueue.length > 0 || empire.queue.some((q) => q.kind === 'ship');
  const freeCapacity = getShipCapacity(empire) - getUsedCapacity(empire);
  if (!shipBuilding && freeCapacity > 0) warnings.push({ kind: 'shipyardIdle', freeCapacity });

  return warnings;
}

export type LateJoinStep = 'build' | 'research' | 'ships';

export interface LateJoinHint {
  /** Credits, die ungenutzt daliegen */
  credits: number;
  /** 0 = Schutz schon vorbei */
  protectionTicksLeft: number;
  /** Wofür sich das Kapital jetzt einsetzen lässt */
  steps: LateJoinStep[];
}

/** Frühestes Schutzende eines Beitritts ab LATE_JOIN_HINT_MIN_JOIN_TICK; Imperien vom Spielstart liegen immer darunter. */
const LATE_JOIN_HINT_MIN_PROTECTED_UNTIL =
  LATE_JOIN_HINT_MIN_JOIN_TICK + NEWBIE_PROTECTION_TICKS + Math.min(LATE_JOIN_MAX_EXTRA_PROTECTION_TICKS, Math.floor(LATE_JOIN_HINT_MIN_JOIN_TICK * LATE_JOIN_PROTECTION_PER_TICK));

/**
 * Ist das Imperium ein Späteinsteiger (Beitritt ab LATE_JOIN_HINT_MIN_JOIN_TICK)? Der Beitritt steht nicht im Spielstand; er
 * ergibt sich aus dem Ende des Anfängerschutzes, das bei einem Start mit der Partie nie so spät liegt.
 */
export function isLateJoiner(empire: Pick<Empire, 'protectedUntilTick'>): boolean {
  return empire.protectedUntilTick >= LATE_JOIN_HINT_MIN_PROTECTED_UNTIL;
}

/**
 * Hinweis für Späteinsteiger, deren Startkapital ungenutzt liegt (0.107.0), sonst null. Der Beitritt steht nicht im
 * Spielstand; er ergibt sich aus dem Ende des Anfängerschutzes, das bei einem Start mit der Partie nie so spät liegt.
 */
export function getLateJoinHint(empire: Empire, tick: number): LateJoinHint | null {
  const until = empire.protectedUntilTick;
  if (!isLateJoiner(empire) || tick >= until + LATE_JOIN_HINT_AFTER_PROTECTION_TICKS) return null;
  const credits = empire.resources.credits;
  if (credits < empire.quadrants * LATE_JOIN_CREDITS_PER_QUADRANT * LATE_JOIN_HINT_CREDITS_SHARE) return null;
  const steps: LateJoinStep[] = [];
  if (getFreeQuadrants(empire) > 0) steps.push('build');
  if (getIdleWarnings(empire).some((w) => w.kind === 'researchIdle')) steps.push('research');
  if (getShipCapacity(empire) > getUsedCapacity(empire)) steps.push('ships');
  return steps.length > 0 ? { credits, protectionTicksLeft: Math.max(0, until - tick), steps } : null;
}
