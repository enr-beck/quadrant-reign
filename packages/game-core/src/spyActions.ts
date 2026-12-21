/**
 * Spionageaktionen als Vorrat (Phase 52): Jeder Tick füllt den Vorrat um die Rate auf, höchstens bis zur Obergrenze;
 * jede Mission verbraucht eine ganze Aktion. Ohne Forschung entspricht das der festen Zahl an Aktionen je Tick.
 */
import { BASE_SPY_ACTIONS_PER_TICK, RACES, RESEARCH, SPY_HOSTILE_MISSIONS } from './constants';
import { ceilSafe, floorSafe, roundSafe, tidyFraction as tidy } from './math';
import { getResearchEffect } from './research';
import type { Empire, EmpireId, SpyMission } from './types';

type SpyActionEmpire = Pick<Empire, 'race' | 'research'>;

/** Neue Aktionen je Tick: Grundwert + Rassenbonus + Schnelle Einsatzplanung (Bruchteile möglich). */
export function getSpyActionsPerTick(empire: SpyActionEmpire): number {
  return tidy(
    BASE_SPY_ACTIONS_PER_TICK +
      RACES[empire.race].modifiers.extraSpyActionsPerTick +
      getResearchEffect(empire, 'rapidDeployment'),
  );
}

/** Obergrenze des Vorrats: Rate aufgerundet (damit sich Bruchteile sammeln) + Einsatzreserve. */
export function getSpyActionCapacity(empire: SpyActionEmpire): number {
  return ceilSafe(getSpyActionsPerTick(empire)) + getResearchEffect(empire, 'operationsReserve');
}

/** Ganze Aktionen, die jetzt für Missionen bereitstehen. */
export function getAvailableSpyActions(empire: Pick<Empire, 'spyActions'>): number {
  return floorSafe(empire.spyActions);
}

/** Vorrat nach dem Auffüllen am Ende eines Ticks. */
export function refillSpyActions(empire: SpyActionEmpire & Pick<Empire, 'spyActions'>): number {
  return Math.min(getSpyActionCapacity(empire), tidy(empire.spyActions + getSpyActionsPerTick(empire)));
}

/** Vorrat nach einer Mission. */
export function spendSpyAction(empire: Pick<Empire, 'spyActions'>): number {
  return tidy(empire.spyActions - 1);
}

/** Vorrat nach einem Rückruf (Phase 136): die Aktion kommt zurück, höchstens bis zur Obergrenze. */
export function refundSpyAction(empire: SpyActionEmpire & Pick<Empire, 'spyActions'>): number {
  return Math.min(getSpyActionCapacity(empire), tidy(empire.spyActions + 1));
}

/**
 * Vernichtet einen Anteil der angesparten ganzen Spionageaktionen (Phase 83, Rassenbonus enemySpyActionsDestroyed),
 * kaufmännisch gerundet; ein angesparter Bruchteil bleibt erhalten.
 */
export function destroySpyActions(
  empire: Pick<Empire, 'spyActions'>,
  share: number,
): { spyActions: number; destroyed: number } {
  if (share <= 0) return { spyActions: empire.spyActions, destroyed: 0 };
  const destroyed = Math.min(getAvailableSpyActions(empire), roundSafe(getAvailableSpyActions(empire) * share));
  return { spyActions: tidy(empire.spyActions - destroyed), destroyed };
}

/** Phase 159: Zählt Raub und Sabotage, aber nicht Aufklärung, auf das Limit je Ziel und Tick. */
export function isHostileSpyMission(mission: SpyMission): boolean {
  return SPY_HOSTILE_MISSIONS.includes(mission);
}

/**
 * Phase 159: Raub-/Sabotage-Missionen, die dieses Imperium im angegebenen Tick auf das Ziel losgeschickt hat und die noch
 * unterwegs sind (zurückgerufene zählen nicht, weil sie das Ziel nie erreichen).
 */
export function countHostileSpyLaunches(empire: Pick<Empire, 'fleets'>, targetId: EmpireId, tick: number): number {
  return empire.fleets.filter(
    (f) => f.targetId === targetId && f.phase === 'outbound' && f.mission !== undefined && isHostileSpyMission(f.mission) && f.launch?.tick === tick,
  ).length;
}
