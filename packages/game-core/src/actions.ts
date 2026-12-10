import { getAvailableSpyActions, spendSpyAction } from './spyActions';
import {
  BUILDINGS,
  EMBLEM_CHANGE_COOLDOWN_TICKS,
  RESEARCH,
  SHIP_TYPE_IDS,
  SHIPS,
  SPY_MISSION_FACTORS,
  SPY_TRAVEL_TICKS,
} from './constants';
import { isValidEmblem } from './emblem';
import { appendEvents } from './events';
import {
  getAnnexCost,
  getAnnexTicks,
  getBuildingTicks,
  getBuildingCost,
  getFleetTravelTicks,
  getFreeQuadrants,
  getShipBuildTicks,
  getShipCapacity,
  getShipCost,
  getUsedCapacity,
} from './modifiers';
import { checkAttackRules, checkSpyRules, contextFromState, contextFromView, consumeRevenge, isNewbieProtected, type RuleContext } from './protection';
import { fail, hasOwn, isPositiveInteger, OK, REASONS } from './reasons';
import { applyCancelOrder, applyPlaceOrder, applySystemTrade, checkCancelOrder, checkPlaceOrder, checkSystemTrade } from './market';
import { addToQueue, checkQueueAdd, checkQueueMove, checkQueueRemove, moveInQueue, removeFromQueue } from './queues';
import { checkCanAbandonResearch, checkCanResearch, getResearchCost, getResearchDuration } from './research';
import { updateEmpire } from './state';
import type { Empire, EmpireId, GameState, PlayerAction, PlayerView, Resources, ShipCounts, ValidationResult } from './types';

/** Prüft die Schiffsauswahl einer Angriffsflotte gegen den Heimatbestand. */
function checkFleetShips(empire: Empire, ships: ShipCounts): ValidationResult {
  const entries = Object.entries(ships);
  if (entries.length === 0) return fail(REASONS.EMPTY_FLEET);
  for (const [id, count] of entries) {
    if (!hasOwn(SHIPS, id)) return fail(REASONS.UNKNOWN_SHIP_TYPE);
    const def = SHIPS[id as keyof typeof SHIPS];
    if (def.race !== empire.race) return fail(REASONS.WRONG_RACE);
    if (def.kind !== 'combat') return fail(REASONS.NOT_A_COMBAT_SHIP);
    if (count === undefined || !isPositiveInteger(count)) return fail(REASONS.INVALID_COUNT);
    if (count > (empire.ships[def.id] ?? 0)) return fail(REASONS.NOT_ENOUGH_SHIPS);
  }
  return OK;
}

/** Schiffe einer Spionagemission: eigene Spionageschiffe mit Spionageangriff, jeweils höchstens der Bestand. */
function checkSpyShips(empire: Empire, ships: ShipCounts): ValidationResult {
  const entries = Object.entries(ships);
  if (entries.length === 0) return fail(REASONS.INVALID_COUNT);
  for (const [id, count] of entries) {
    if (!hasOwn(SHIPS, id)) return fail(REASONS.UNKNOWN_SHIP_TYPE);
    const def = SHIPS[id as keyof typeof SHIPS];
    if (def.race !== empire.race) return fail(REASONS.WRONG_RACE);
    if (def.kind !== 'spy' || def.spyAttack <= 0) return fail(REASONS.NOT_A_SPY_AGENT);
    if (count === undefined || !isPositiveInteger(count)) return fail(REASONS.INVALID_COUNT);
    if (count > (empire.ships[def.id] ?? 0)) return fail(REASONS.NOT_ENOUGH_SPIES);
  }
  return OK;
}

/**
 * Reiht einen Auftrag ein. Gibt es schon einen Auftrag desselben Typs mit gleicher Restlaufzeit
 * (wird also im selben Tick fertig), wird die Anzahl dort addiert statt einen neuen Eintrag anzulegen.
 */
function enqueue<T extends { count: number; ticksLeft: number }>(
  queue: readonly T[],
  order: T,
  sameType: (o: T) => boolean,
): T[] {
  const index = queue.findIndex((o) => sameType(o) && o.ticksLeft === order.ticksLeft);
  if (index < 0) return [...queue, order];
  return queue.map((o, i) => (i === index ? { ...o, count: o.count + order.count } : o));
}

/** Normalisierte Kopie einer Schiffsliste (feste Reihenfolge, nur positive Einträge). */
function normalizeShips(ships: ShipCounts): ShipCounts {
  const result: ShipCounts = {};
  for (const id of SHIP_TYPE_IDS) {
    const count = ships[id] ?? 0;
    if (count > 0) result[id] = count;
  }
  return result;
}

/** Heimatbestand ohne die losgeschickten Schiffe. */
function withoutShips(home: ShipCounts, sent: ShipCounts): ShipCounts {
  const result: ShipCounts = { ...home };
  for (const id of SHIP_TYPE_IDS) {
    const count = sent[id] ?? 0;
    if (count === 0) continue;
    const left = (result[id] ?? 0) - count;
    if (left > 0) result[id] = left;
    else delete result[id];
  }
  return result;
}

function checkAffordable(empire: Empire, cost: Resources): ValidationResult {
  if (empire.resources.credits < cost.credits) return fail(REASONS.INSUFFICIENT_CREDITS);
  if (empire.resources.titanium < cost.titanium) return fail(REASONS.INSUFFICIENT_TITANIUM);
  return OK;
}

function pay(empire: Empire, cost: Resources): Resources {
  return {
    credits: empire.resources.credits - cost.credits,
    titanium: empire.resources.titanium - cost.titanium,
  };
}

/** Prüft, ob eine Aktion im aktuellen Zustand erlaubt ist. Ändert nichts. */
export function validateAction(state: GameState, action: PlayerAction): ValidationResult {
  const ctx = contextFromState(state, action.empireId);
  return ctx ? validateInContext(ctx, action) : fail(REASONS.UNKNOWN_EMPIRE);
}

/**
 * Prüft eine Aktion anhand der Spielersicht (Client). Gleicher Regelcode wie validateAction;
 * maßgeblich bleibt die Prüfung auf dem vollen Stand (Server bzw. lokaler Spielstand).
 */
export function validateActionInView(view: PlayerView, action: PlayerAction): ValidationResult {
  if (action.empireId !== view.playerId) return fail(REASONS.UNKNOWN_EMPIRE);
  return validateInContext(contextFromView(view), action);
}

function validateInContext(ctx: RuleContext, action: PlayerAction): ValidationResult {
  const empire = ctx.actor;
  switch (action.type) {
    case 'ANNEX_QUADRANTS': {
      if (!isPositiveInteger(action.count)) return fail(REASONS.INVALID_COUNT);
      return checkAffordable(empire, { credits: getAnnexCost(empire, action.count), titanium: 0 });
    }
    case 'BUILD': {
      if (!hasOwn(BUILDINGS, action.building)) return fail(REASONS.UNKNOWN_BUILDING);
      if (!isPositiveInteger(action.count)) return fail(REASONS.INVALID_COUNT);
      if (action.count > getFreeQuadrants(empire)) return fail(REASONS.NO_FREE_QUADRANTS);
      return checkAffordable(empire, getBuildingCost(empire, action.building, action.count));
    }
    case 'DEMOLISH': {
      if (!hasOwn(BUILDINGS, action.building)) return fail(REASONS.UNKNOWN_BUILDING);
      if (!isPositiveInteger(action.count)) return fail(REASONS.INVALID_COUNT);
      if (action.count > empire.buildings[action.building]) return fail(REASONS.NOT_ENOUGH_BUILDINGS);
      return OK;
    }
    case 'BUILD_SHIPS': {
      if (!hasOwn(SHIPS, action.shipType)) return fail(REASONS.UNKNOWN_SHIP_TYPE);
      if (SHIPS[action.shipType].race !== empire.race) return fail(REASONS.WRONG_RACE);
      if (!isPositiveInteger(action.count)) return fail(REASONS.INVALID_COUNT);
      if (getUsedCapacity(empire) + action.count > getShipCapacity(empire)) {
        return fail(REASONS.INSUFFICIENT_CAPACITY);
      }
      return checkAffordable(empire, getShipCost(empire, action.shipType, action.count));
    }
    case 'DISMISS_SHIPS': {
      if (!hasOwn(SHIPS, action.shipType)) return fail(REASONS.UNKNOWN_SHIP_TYPE);
      if (!isPositiveInteger(action.count)) return fail(REASONS.INVALID_COUNT);
      if (action.count > (empire.ships[action.shipType] ?? 0)) return fail(REASONS.NOT_ENOUGH_SHIPS);
      return OK;
    }
    case 'START_RESEARCH': {
      if (!hasOwn(RESEARCH, action.research)) return fail(REASONS.UNKNOWN_RESEARCH);
      return checkCanResearch(empire, action.research);
    }
    case 'ABANDON_RESEARCH': {
      if (!hasOwn(RESEARCH, action.research)) return fail(REASONS.UNKNOWN_RESEARCH);
      return checkCanAbandonResearch(empire, action.research);
    }
    case 'LAUNCH_ATTACK': {
      const allowed = checkAttackRules(ctx, action.targetId);
      if (!allowed.ok) return allowed;
      return checkFleetShips(empire, action.ships);
    }
    case 'SPY': {
      if (!hasOwn(SPY_MISSION_FACTORS, action.mission)) return fail(REASONS.UNKNOWN_SPY_MISSION);
      const spies = checkSpyShips(empire, action.spies);
      if (!spies.ok) return spies;
      const allowed = checkSpyRules(ctx, action.targetId);
      if (!allowed.ok) return allowed;
      if (getAvailableSpyActions(empire) < 1) return fail(REASONS.NO_SPY_ACTIONS_LEFT);
      return OK;
    }
    case 'PLACE_ORDER':
      if (typeof action.keepRest !== 'boolean') return fail(REASONS.INVALID_VALUE);
      return checkPlaceOrder(empire, ctx.market, action.side, action.count, action.priceCents, action.keepRest);
    case 'CANCEL_ORDER':
      return checkCancelOrder(ctx.market, action.orderId);
    case 'SYSTEM_TRADE':
      return checkSystemTrade(empire, ctx.market, action.side, action.count);
    case 'QUEUE_ADD':
      return checkQueueAdd(empire, action.order);
    case 'QUEUE_REMOVE':
      return checkQueueRemove(empire, action.entryId);
    case 'QUEUE_MOVE':
      return checkQueueMove(empire, action.entryId, action.direction);
    case 'END_PROTECTION':
      return isNewbieProtected(ctx, empire) ? OK : fail(REASONS.NOT_PROTECTED);
    case 'SET_EMBLEM':
      if (!isValidEmblem(action.emblem)) return fail(REASONS.INVALID_EMBLEM);
      if (empire.emblemChangedTick !== null && ctx.tick < empire.emblemChangedTick + EMBLEM_CHANGE_COOLDOWN_TICKS) {
        return fail(REASONS.EMBLEM_COOLDOWN);
      }
      return OK;
    default: {
      const unknown: never = action;
      void unknown;
      return fail(REASONS.UNKNOWN_ACTION);
    }
  }
}

/**
 * Wendet eine Aktion an und gibt einen neuen State zurück (Eingabe bleibt unverändert).
 * Validiert intern erneut und wirft bei ungültiger Aktion – Aufrufer prüfen vorher mit validateAction.
 */
export function applyAction(state: GameState, action: PlayerAction): GameState {
  const result = validateAction(state, action);
  if (!result.ok) {
    throw new Error(`applyAction: ungültige Aktion ${action.type} (${result.reason})`);
  }

  switch (action.type) {
    case 'ANNEX_QUADRANTS': {
      const cost = getAnnexCost(state.empires[action.empireId]!, action.count);
      const next = updateEmpire(state, action.empireId, (e) => ({
        ...e,
        resources: pay(e, { credits: cost, titanium: 0 }),
        annexQueue: enqueue(e.annexQueue, { count: action.count, ticksLeft: getAnnexTicks(e) }, () => true),
      }));
      return appendEvents(next, [
        { empireId: action.empireId, payload: { type: 'QUADRANTS_ANNEXED', count: action.count, cost } },
      ]);
    }
    case 'BUILD': {
      return updateEmpire(state, action.empireId, (e) => ({
        ...e,
        resources: pay(e, getBuildingCost(e, action.building, action.count)),
        buildQueue: enqueue(
          e.buildQueue,
          { building: action.building, count: action.count, ticksLeft: getBuildingTicks(e, action.building) },
          (o) => o.building === action.building,
        ),
      }));
    }
    case 'DEMOLISH': {
      const next = updateEmpire(state, action.empireId, (e) => ({
        ...e,
        buildings: { ...e.buildings, [action.building]: e.buildings[action.building] - action.count },
      }));
      return appendEvents(next, [
        {
          empireId: action.empireId,
          payload: { type: 'BUILDINGS_DEMOLISHED', building: action.building, count: action.count },
        },
      ]);
    }
    case 'BUILD_SHIPS': {
      return updateEmpire(state, action.empireId, (e) => ({
        ...e,
        resources: pay(e, getShipCost(e, action.shipType, action.count)),
        shipQueue: enqueue(
          e.shipQueue,
          { shipType: action.shipType, count: action.count, ticksLeft: getShipBuildTicks(e, action.shipType) },
          (o) => o.shipType === action.shipType,
        ),
      }));
    }
    case 'DISMISS_SHIPS': {
      const next = updateEmpire(state, action.empireId, (e) => {
        const ships = { ...e.ships };
        const left = (ships[action.shipType] ?? 0) - action.count;
        if (left > 0) ships[action.shipType] = left;
        else delete ships[action.shipType];
        return { ...e, ships };
      });
      return appendEvents(next, [
        { empireId: action.empireId, payload: { type: 'SHIPS_DISMISSED', shipType: action.shipType, count: action.count } },
      ]);
    }
    case 'ABANDON_RESEARCH': {
      const level = state.empires[action.empireId]!.research[action.research];
      // Einträge derselben Forschung in der Warteschlange fallen weg: Sie würden wieder einen Platz belegen
      const next = updateEmpire(state, action.empireId, (e) => ({
        ...e,
        research: { ...e.research, [action.research]: 0 },
        queues: { ...e.queues, research: e.queues.research.filter((q) => !(q.kind === 'research' && q.research === action.research)) },
      }));
      return appendEvents(next, [{ empireId: action.empireId, payload: { type: 'RESEARCH_ABANDONED', research: action.research, level } }]);
    }
    case 'START_RESEARCH': {
      return updateEmpire(state, action.empireId, (e) => ({
        ...e,
        resources: pay(e, { credits: getResearchCost(e, action.research), titanium: 0 }),
        activeResearch: { research: action.research, ticksLeft: getResearchDuration(e, action.research) },
      }));
    }
    case 'LAUNCH_ATTACK': {
      const ships = normalizeShips(action.ships);
      const travelTicks = getFleetTravelTicks(state.empires[action.empireId]!);
      const fleetId = state.nextFleetId;
      const next = updateEmpire({ ...state, nextFleetId: fleetId + 1 }, action.empireId, (e) => {
        return {
          ...consumeRevenge(e, action.targetId),
          ships: withoutShips(e.ships, ships),
          fleets: [
            ...e.fleets,
            { id: fleetId, targetId: action.targetId, ships, phase: 'outbound', ticksLeft: travelTicks },
          ],
          lastAttackTickByTarget: { ...e.lastAttackTickByTarget, [action.targetId]: state.tick },
          stats: { ...e.stats, attacks: e.stats.attacks + 1 },
        };
      });
      return appendEvents(next, [
        {
          empireId: action.empireId,
          payload: {
            type: 'FLEET_LAUNCHED',
            fleetId,
            targetId: action.targetId,
            ships,
            arrivalTick: state.tick + travelTicks,
          },
        },
      ]);
    }
    case 'SPY': {
      // Spione fliegen los; die Mission wird bei Ankunft in advanceTick ausgeführt (Phase 49).
      const spies = normalizeShips(action.spies);
      const fleetId = state.nextFleetId;
      const next = updateEmpire({ ...state, nextFleetId: fleetId + 1 }, action.empireId, (e) => ({
        ...e,
        ships: withoutShips(e.ships, spies),
        fleets: [
          ...e.fleets,
          { id: fleetId, targetId: action.targetId, ships: spies, phase: 'outbound', ticksLeft: SPY_TRAVEL_TICKS, mission: action.mission },
        ],
        spyActions: spendSpyAction(e),
        stats: { ...e.stats, spyMissions: e.stats.spyMissions + 1 },
        lastSpyTickByTarget: { ...e.lastSpyTickByTarget, [action.targetId]: state.tick },
      }));
      return appendEvents(next, [
        {
          empireId: action.empireId,
          payload: {
            type: 'FLEET_LAUNCHED',
            fleetId,
            targetId: action.targetId,
            ships: spies,
            arrivalTick: state.tick + SPY_TRAVEL_TICKS,
            mission: action.mission,
          },
        },
      ]);
    }
    case 'PLACE_ORDER':
      return countTrade(applyPlaceOrder(state, action.empireId, action.side, action.count, action.priceCents, action.keepRest), action.empireId);
    case 'CANCEL_ORDER':
      return applyCancelOrder(state, action.orderId);
    case 'SYSTEM_TRADE':
      return countTrade(applySystemTrade(state, action.empireId, action.side, action.count), action.empireId);
    case 'QUEUE_ADD':
      return updateEmpire(state, action.empireId, (e) => ({ ...addToQueue(e, action.order), stats: { ...e.stats, queued: e.stats.queued + 1 } }));
    case 'QUEUE_REMOVE':
      return updateEmpire(state, action.empireId, (e) => removeFromQueue(e, action.entryId));
    case 'QUEUE_MOVE':
      return updateEmpire(state, action.empireId, (e) => moveInQueue(e, action.entryId, action.direction));
    case 'END_PROTECTION': {
      // Ab diesem Tick ungeschützt (isNewbieProtected: tick < protectedUntilTick).
      const next = updateEmpire(state, action.empireId, (e) => ({ ...e, protectedUntilTick: state.tick }));
      return appendEvents(next, [{ empireId: action.empireId, payload: { type: 'PROTECTION_ENDED' } }]);
    }
    case 'SET_EMBLEM': {
      const { shape, pattern, symbol, colors } = action.emblem;
      return updateEmpire(state, action.empireId, (e) => ({
        ...e,
        emblem: { shape, pattern, symbol, colors: [colors[0], colors[1], colors[2]] },
        emblemChangedTick: state.tick,
      }));
    }
  }
}

/** Zähler für den Auftrag „Erster Handel am Markt“ (Phase 55): je eingestelltem Angebot bzw. Handel mit dem System. */
function countTrade(state: GameState, empireId: EmpireId): GameState {
  return updateEmpire(state, empireId, (e) => ({ ...e, stats: { ...e.stats, trades: e.stats.trades + 1 } }));
}
