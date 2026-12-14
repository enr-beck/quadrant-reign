/**
 * Leerlauf-Warnungen für die Kommandozentrale (Phase 120): was im eigenen Imperium gerade brachliegt.
 * Reine Auswertung des Imperiums – keine Spielregel, ändert nichts. Anzeigetexte liegen im Web.
 */
import { RESEARCH_IDS } from './constants';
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
