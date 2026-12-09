/**
 * Spionageaktionen als Vorrat (Phase 52): Jeder Tick füllt den Vorrat um die Rate auf, höchstens bis zur Obergrenze;
 * jede Mission verbraucht eine ganze Aktion. Ohne Forschung entspricht das der festen Zahl an Aktionen je Tick.
 */
import { BASE_SPY_ACTIONS_PER_TICK, RACES, RESEARCH } from './constants';
import { ceilSafe, floorSafe } from './math';
import type { Empire } from './types';

/** Bruchteile auf diese Genauigkeit runden, damit sich Gleitkomma-Fehler beim Aufsummieren nicht ansammeln. */
const PRECISION = 1e6;
const tidy = (value: number) => Math.round(value * PRECISION) / PRECISION;

type SpyActionEmpire = Pick<Empire, 'race' | 'research'>;

/** Neue Aktionen je Tick: Grundwert + Rassenbonus + Schnelle Einsatzplanung (Bruchteile möglich). */
export function getSpyActionsPerTick(empire: SpyActionEmpire): number {
  return tidy(
    BASE_SPY_ACTIONS_PER_TICK +
      RACES[empire.race].modifiers.extraSpyActionsPerTick +
      RESEARCH.rapidDeployment.effectPerLevel * empire.research.rapidDeployment,
  );
}

/** Obergrenze des Vorrats: Rate aufgerundet (damit sich Bruchteile sammeln) + Einsatzreserve. */
export function getSpyActionCapacity(empire: SpyActionEmpire): number {
  return ceilSafe(getSpyActionsPerTick(empire)) + RESEARCH.operationsReserve.effectPerLevel * empire.research.operationsReserve;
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
