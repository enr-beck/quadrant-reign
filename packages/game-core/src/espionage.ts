/**
 * Spionage: Aufklärung, Ressourcenraub und Sabotage. Missionen wirken sofort.
 * Zufall ausschließlich über den PRNG im GameState.
 */
import {
  RESEARCH,
  BASE_SPY_ACTIONS_PER_TICK,
  RACES,
  SABOTAGE_MAX_SHIPS_PER_SPY,
  SABOTAGE_RATE,
  SHIP_TYPE_IDS,
  SHIPS,
  SPY_BASE_DEFENSE_PER_QUADRANT,
  SPY_LOSS_RATE_ON_FAILURE,
  SPY_LOSS_RATE_ON_SUCCESS,
  SPY_MAX_SUCCESS_CHANCE,
  SPY_MIN_SUCCESS_CHANCE,
  SPY_MISSION_FACTORS,
  THEFT_CREDITS_CAP_PER_SPY,
  THEFT_RATE,
  THEFT_TITANIUM_CAP_PER_SPY,
} from './constants';
import { appendEvents, type EventEntry } from './events';
import { ceilSafe, clamp, floorSafe, roundSafe } from './math';
import { nextFloat } from './rng';
import { updateEmpire } from './state';
import type {
  Empire,
  EmpireId,
  GameState,
  RaceId,
  Resources,
  ShipCounts,
  ShipTypeId,
  SpyIntel,
  SpyMission,
  SpyReport,
} from './types';

/** Das Spionageschiff einer Rasse (je Rasse genau eines). */
export function getSpyShipType(race: RaceId): ShipTypeId {
  const id = SHIP_TYPE_IDS.find((s) => SHIPS[s].race === race && SHIPS[s].kind === 'spy');
  if (!id) throw new Error(`getSpyShipType: kein Spionageschiff für ${race}`);
  return id;
}

/** Verfügbare Spionageschiffe im Heimatsektor. */
export function getAvailableSpies(empire: Empire): number {
  return empire.ships[getSpyShipType(empire.race)] ?? 0;
}

export function getSpyActionsPerTick(empire: Empire): number {
  return BASE_SPY_ACTIONS_PER_TICK + RACES[empire.race].modifiers.extraSpyActionsPerTick;
}

export function getSpyAttackPower(empire: Empire, spies: number, mission: SpyMission): number {
  const def = SHIPS[getSpyShipType(empire.race)];
  return (
    spies *
    def.spyAttack *
    (1 + RACES[empire.race].modifiers.spyAttack) *
    (1 + RESEARCH.cloakingFields.effectPerLevel * empire.research.cloakingFields) *
    SPY_MISSION_FACTORS[mission]
  );
}

export function getSpyDefensePower(empire: Empire): number {
  let raw = empire.quadrants * SPY_BASE_DEFENSE_PER_QUADRANT;
  for (const id of SHIP_TYPE_IDS) raw += (empire.ships[id] ?? 0) * SHIPS[id].spyDefense;
  return raw * (1 + RACES[empire.race].modifiers.spyDefense) * (1 + RESEARCH.defenseGrid.effectPerLevel * empire.research.defenseGrid);
}

/** Erfolgschance = A / (A + D), begrenzt auf [SPY_MIN_SUCCESS_CHANCE, SPY_MAX_SUCCESS_CHANCE]. */
export function getSpySuccessChance(attackPower: number, defensePower: number): number {
  const total = attackPower + defensePower;
  const raw = total > 0 ? attackPower / total : 0;
  return clamp(raw, SPY_MIN_SUCCESS_CHANCE, SPY_MAX_SUCCESS_CHANCE);
}

export function getSpyLosses(empire: Empire, spies: number, success: boolean): number {
  const base = success ? SPY_LOSS_RATE_ON_SUCCESS : SPY_LOSS_RATE_ON_FAILURE;
  const rate = clamp(base * (1 + RACES[empire.race].modifiers.spyLosses), 0, 1);
  // Misserfolg rundet auf: auch kleine gescheiterte Missionen kosten mindestens einen Spion.
  return Math.min(spies, success ? roundSafe(spies * rate) : ceilSafe(spies * rate));
}

export function getTheftAmount(target: Empire, spies: number): Resources {
  return {
    credits: Math.min(floorSafe(target.resources.credits * THEFT_RATE), spies * THEFT_CREDITS_CAP_PER_SPY),
    titanium: Math.min(floorSafe(target.resources.titanium * THEFT_RATE), spies * THEFT_TITANIUM_CAP_PER_SPY),
  };
}

/** Zerstörte Kampfschiffe je Typ, insgesamt gedeckelt durch die Zahl der Spione. */
export function getSabotageDamage(target: Empire, spies: number): ShipCounts {
  let budget = floorSafe(spies * SABOTAGE_MAX_SHIPS_PER_SPY);
  const destroyed: ShipCounts = {};
  for (const id of SHIP_TYPE_IDS) {
    if (budget <= 0) break;
    const count = target.ships[id] ?? 0;
    if (count === 0 || SHIPS[id].kind !== 'combat') continue;
    const d = Math.min(count, budget, roundSafe(count * SABOTAGE_RATE));
    if (d > 0) {
      destroyed[id] = d;
      budget -= d;
    }
  }
  return destroyed;
}

function snapshot(target: Empire): SpyIntel {
  return {
    resources: { ...target.resources },
    quadrants: target.quadrants,
    buildings: { ...target.buildings },
    ships: { ...target.ships },
    research: { ...target.research },
  };
}

function subtractShips(ships: ShipCounts, minus: ShipCounts): ShipCounts {
  const result: ShipCounts = { ...ships };
  for (const id of SHIP_TYPE_IDS) {
    const m = minus[id] ?? 0;
    if (m === 0) continue;
    const left = (result[id] ?? 0) - m;
    if (left > 0) result[id] = left;
    else delete result[id];
  }
  return result;
}

/**
 * Führt eine (bereits validierte) Spionagemission aus: würfelt den Erfolg,
 * wendet Verluste und Wirkung an und erzeugt Berichte für beide Seiten.
 */
export function resolveSpyMission(
  state: GameState,
  attackerId: EmpireId,
  targetId: EmpireId,
  mission: SpyMission,
  spies: number,
): GameState {
  const attacker = state.empires[attackerId];
  const target = state.empires[targetId];
  if (!attacker || !target) throw new Error('resolveSpyMission: unbekanntes Imperium');

  const chance = getSpySuccessChance(getSpyAttackPower(attacker, spies, mission), getSpyDefensePower(target));
  const [roll, rng] = nextFloat(state.rng);
  const success = roll < chance;
  const spiesLost = getSpyLosses(attacker, spies, success);
  const spyType = getSpyShipType(attacker.race);

  const report: SpyReport = { attackerId, targetId, mission, success, spiesSent: spies, spiesLost };
  let stolen: Resources | undefined;
  let destroyed: ShipCounts | undefined;
  if (success) {
    if (mission === 'recon') report.intel = snapshot(target);
    if (mission === 'theft') report.stolen = stolen = getTheftAmount(target, spies);
    if (mission === 'sabotage') report.destroyed = destroyed = getSabotageDamage(target, spies);
  }

  let next: GameState = { ...state, rng };
  next = updateEmpire(next, attackerId, (e) => ({
    ...e,
    ships: subtractShips(e.ships, { [spyType]: spiesLost }),
    spyActionsUsed: e.spyActionsUsed + 1,
    resources: stolen
      ? { credits: e.resources.credits + stolen.credits, titanium: e.resources.titanium + stolen.titanium }
      : e.resources,
  }));
  if (stolen || destroyed) {
    next = updateEmpire(next, targetId, (e) => ({
      ...e,
      resources: stolen
        ? { credits: e.resources.credits - stolen.credits, titanium: e.resources.titanium - stolen.titanium }
        : e.resources,
      ships: destroyed ? subtractShips(e.ships, destroyed) : e.ships,
    }));
  }

  const events: EventEntry[] = [
    { empireId: attackerId, payload: { type: 'SPY_REPORT', report } },
  ];
  // Erfolgreiche Aufklärung bleibt unbemerkt; Raub/Sabotage werden bemerkt, Misserfolge enttarnen den Spion.
  if (!(success && mission === 'recon')) {
    events.push({
      empireId: targetId,
      payload: {
        type: 'SPY_INCIDENT',
        mission,
        success,
        attackerId: success ? null : attackerId,
        ...(stolen ? { stolen } : {}),
        ...(destroyed ? { destroyed } : {}),
      },
    });
  }
  return appendEvents(next, events);
}
