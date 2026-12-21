import { applyAllianceAction, checkAllianceAction } from './alliances';
import { getAvailableSpyActions, spendSpyAction } from './spyActions';
import {
  BUILDINGS,
  EMPIRE_NOTES_MAX_LENGTH,
  RESEARCH,
  SHIPS,
  SPY_MISSION_FACTORS,
  SPY_TRAVEL_TICKS,
} from './constants';
import { appendEvents } from './events';
import { describeLaunch, undoLaunch } from './fleetLaunch';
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
  getShipDismissRefund,
  getRecallTicks,
  getUsedCapacity,
  isBuildingUnlocked,
} from './modifiers';
import { checkAttackRules, checkSpyRules, contextFromState, contextFromView, consumeRevenge, isNewbieProtected, type RuleContext } from './protection';
import { fail, hasOwn, isPositiveInteger, OK, REASONS } from './reasons';
import { applyCancelOrder, applyPlaceOrder, applySystemTrade, checkCancelOrder, checkPlaceOrder, checkSystemTrade, isTradeGood } from './market';
import { addToQueue, checkQueueAdd, checkQueueMode, checkQueueMove, checkQueueRemove, moveInQueue, removeFromQueue } from './queues';
import { applyCancelRunning, checkCancelRunning } from './running';
import { checkOverviewLayout, storeOverviewLayout } from './overviewLayout';
import { checkCanAbandonResearch, checkCanResearch, getResearchCost, getResearchDuration, getResearchNexiumCost } from './research';
import { normalizeShips, subtractShips } from './ships';
import { countSpecialShips, getSpecialShipLimit, isSpecialShip } from './specialShips';
import { updateEmpire } from './state';
import { checkCanUpgrade, startUpgrade } from './upgrades';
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
function checkAffordable(empire: Empire, cost: Resources): ValidationResult {
  if (empire.resources.credits < cost.credits) return fail(REASONS.INSUFFICIENT_CREDITS);
  if (empire.resources.titanium < cost.titanium) return fail(REASONS.INSUFFICIENT_TITANIUM);
  if (empire.resources.nexium < cost.nexium) return fail(REASONS.INSUFFICIENT_NEXIUM);
  return OK;
}

function pay(empire: Empire, cost: Resources): Resources {
  return {
    credits: empire.resources.credits - cost.credits,
    titanium: empire.resources.titanium - cost.titanium,
    nexium: empire.resources.nexium - cost.nexium,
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
      return checkAffordable(empire, { credits: getAnnexCost(empire, action.count), titanium: 0, nexium: 0 });
    }
    case 'BUILD': {
      if (!hasOwn(BUILDINGS, action.building)) return fail(REASONS.UNKNOWN_BUILDING);
      if (!isPositiveInteger(action.count)) return fail(REASONS.INVALID_COUNT);
      if (!isBuildingUnlocked(empire, action.building)) return fail(REASONS.BUILDING_LOCKED);
      if (action.count > getFreeQuadrants(empire)) return fail(REASONS.NO_FREE_QUADRANTS);
      return checkAffordable(empire, getBuildingCost(empire, action.building, action.count));
    }
    case 'UPGRADE_BUILDING':
      return checkCanUpgrade(empire, action.building);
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
      // Spezialschiffe (Phase 92): erst mit Sonderprojekte, höchstens bis zur Grenze (vorhandene darüber bleiben)
      if (isSpecialShip(action.shipType)) {
        if (empire.research.specialProjects < 1) return fail(REASONS.SHIP_LOCKED);
        if (countSpecialShips(empire) + action.count > getSpecialShipLimit(empire)) return fail(REASONS.SPECIAL_SHIP_LIMIT);
      }
      if (getUsedCapacity(empire) + action.count * SHIPS[action.shipType].capacity > getShipCapacity(empire)) {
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
    case 'RECALL_FLEET': {
      const fleet = empire.fleets.find((f) => f.id === action.fleetId);
      if (!fleet) return fail(REASONS.UNKNOWN_FLEET);
      return fleet.phase === 'outbound' ? OK : fail(REASONS.FLEET_NOT_OUTBOUND);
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
      if (!isTradeGood(action.good)) return fail(REASONS.UNKNOWN_TRADE_GOOD);
      if (typeof action.keepRest !== 'boolean') return fail(REASONS.INVALID_VALUE);
      return checkPlaceOrder(empire, action.good, ctx.market(action.good), action.side, action.count, action.priceCents, action.keepRest);
    case 'CANCEL_ORDER':
      if (!isTradeGood(action.good)) return fail(REASONS.UNKNOWN_TRADE_GOOD);
      return checkCancelOrder(ctx.market(action.good), action.orderId);
    case 'SYSTEM_TRADE':
      if (!isTradeGood(action.good)) return fail(REASONS.UNKNOWN_TRADE_GOOD);
      return checkSystemTrade(empire, action.good, ctx.market(action.good), action.side, action.count);
    case 'SET_REFINERIES_PAUSED':
      return typeof action.paused === 'boolean' ? OK : fail(REASONS.INVALID_FLAG);
    case 'SET_NOTES':
      if (typeof action.text !== 'string') return fail(REASONS.INVALID_VALUE);
      return action.text.length <= EMPIRE_NOTES_MAX_LENGTH ? OK : fail(REASONS.NOTES_TOO_LONG);
    case 'SET_OVERVIEW_LAYOUT': {
      const check = checkOverviewLayout(action.layout);
      return check === 'ok' ? OK : fail(check === 'tooLong' ? REASONS.OVERVIEW_LAYOUT_TOO_LONG : REASONS.OVERVIEW_LAYOUT_INVALID);
    }
    case 'QUEUE_ADD':
      return checkQueueAdd(empire, action.order);
    case 'QUEUE_REMOVE':
      return checkQueueRemove(empire, action.entryId);
    case 'CANCEL_RUNNING':
      return checkCancelRunning(empire, action.order, action.index);
    case 'QUEUE_MOVE':
      return checkQueueMove(empire, action.entryId, action.direction, action.sameKind, action.index);
    case 'SET_QUEUE_MODE':
      return checkQueueMode(action.mode);
    case 'END_PROTECTION':
      return isNewbieProtected(ctx, empire) ? OK : fail(REASONS.NOT_PROTECTED);
    case 'ALLIANCE_FOUND':
    case 'ALLIANCE_INVITE':
    case 'ALLIANCE_CANCEL_INVITE':
    case 'ALLIANCE_KICK':
    case 'ALLIANCE_ACCEPT':
    case 'ALLIANCE_DECLINE':
    case 'ALLIANCE_LEAVE':
    case 'ALLIANCE_SHARE_REPORT':
    case 'ALLIANCE_SET_PROFILE':
    case 'ALLIANCE_JOIN':
    case 'ALLIANCE_APPLY':
    case 'ALLIANCE_WITHDRAW_APPLICATION':
    case 'ALLIANCE_APPLICATION_ACCEPT':
    case 'ALLIANCE_APPLICATION_REJECT':
      return checkAllianceAction(ctx, action);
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
  return markEmpireActive(applyValidAction(state, action), action.empireId);
}

/**
 * Startet einen Auftrag der Warteschlange (Phase 160): wie applyAction, zählt aber nicht als Aktivität des Spielers, sonst
 * würde eine lange Warteschlange ein verlassenes Imperium nie ruhen lassen.
 */
export function applyQueuedAction(state: GameState, action: PlayerAction): GameState {
  const result = validateAction(state, action);
  if (!result.ok) {
    throw new Error(`applyQueuedAction: ungültige Aktion ${action.type} (${result.reason})`);
  }
  return applyValidAction(state, action);
}

/**
 * Phase 134: letzte Aktion eines menschlichen Imperiums merken (Grundlage der Mitgliederübersicht, Gründerübergabe und seit
 * Phase 160 des Ruhens). Der Server ruft das auch bei der Anmeldung auf, damit schon das Wiederkommen ein Imperium weckt.
 */
export function markEmpireActive(state: GameState, empireId: EmpireId): GameState {
  const empire = state.empires[empireId];
  if (!empire || empire.isAI || empire.lastActionTick === state.tick) return state;
  return { ...state, empires: { ...state.empires, [empireId]: { ...empire, lastActionTick: state.tick } } };
}

function applyValidAction(state: GameState, action: PlayerAction): GameState {
  switch (action.type) {
    case 'ANNEX_QUADRANTS': {
      const cost = getAnnexCost(state.empires[action.empireId]!, action.count);
      const next = updateEmpire(state, action.empireId, (e) => ({
        ...e,
        resources: pay(e, { credits: cost, titanium: 0, nexium: 0 }),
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
    case 'UPGRADE_BUILDING':
      return updateEmpire(state, action.empireId, (e) => startUpgrade(e, action.building));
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
      const refund = getShipDismissRefund(state.empires[action.empireId]!, action.shipType, action.count);
      const next = updateEmpire(state, action.empireId, (e) => {
        const ships = { ...e.ships };
        const left = (ships[action.shipType] ?? 0) - action.count;
        if (left > 0) ships[action.shipType] = left;
        else delete ships[action.shipType];
        const resources = { ...e.resources, credits: e.resources.credits + refund.credits, titanium: e.resources.titanium + refund.titanium };
        return { ...e, ships, resources };
      });
      return appendEvents(next, [
        { empireId: action.empireId, payload: { type: 'SHIPS_DISMISSED', shipType: action.shipType, count: action.count, refund } },
      ]);
    }
    case 'ABANDON_RESEARCH': {
      const level = state.empires[action.empireId]!.research[action.research];
      // Einträge derselben Forschung in der Warteschlange fallen weg: Sie würden wieder einen Platz belegen
      const next = updateEmpire(state, action.empireId, (e) => ({
        ...e,
        research: { ...e.research, [action.research]: 0 },
        queue: e.queue.filter((q) => !(q.kind === 'research' && q.research === action.research)),
      }));
      return appendEvents(next, [{ empireId: action.empireId, payload: { type: 'RESEARCH_ABANDONED', research: action.research, level } }]);
    }
    case 'START_RESEARCH': {
      return updateEmpire(state, action.empireId, (e) => ({
        ...e,
        resources: pay(e, { credits: getResearchCost(e, action.research), titanium: 0, nexium: getResearchNexiumCost(e, action.research) }),
        activeResearch: { research: action.research, ticksLeft: getResearchDuration(e, action.research) },
      }));
    }
    case 'LAUNCH_ATTACK': {
      const ships = normalizeShips(action.ships);
      const travelTicks = getFleetTravelTicks(state.empires[action.empireId]!, ships);
      const fleetId = state.nextFleetId;
      const next = updateEmpire({ ...state, nextFleetId: fleetId + 1 }, action.empireId, (e) => {
        return {
          ...consumeRevenge(e, action.targetId),
          ships: subtractShips(e.ships, ships),
          fleets: [
            ...e.fleets,
            { id: fleetId, targetId: action.targetId, ships, phase: 'outbound', ticksLeft: travelTicks, travelTicks, launch: describeLaunch(e, action.targetId, state.tick, 'attack') },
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
    case 'RECALL_FLEET': {
      // Phase 119: Die Flotte kehrt um; der Rückflug dauert so lange wie der bisherige Hinflug.
      // Phase 136: Der Rückruf nimmt zurück, was der Start ausgelöst hat (Sperre, Racherecht, Statistik, Spionageaktion).
      const empire = state.empires[action.empireId]!;
      const fleet = empire.fleets.find((f) => f.id === action.fleetId)!;
      const returnTicks = getRecallTicks(empire, fleet);
      const next = updateEmpire(state, action.empireId, (e) => ({
        ...undoLaunch(e, fleet, state.tick),
        fleets: e.fleets.map((f) => (f.id === fleet.id ? { ...f, phase: 'returning' as const, ticksLeft: returnTicks } : f)),
      }));
      return appendEvents(next, [
        {
          empireId: action.empireId,
          payload: {
            type: 'FLEET_RECALLED',
            fleetId: fleet.id,
            targetId: fleet.targetId,
            ships: fleet.ships,
            returnTick: state.tick + returnTicks,
            ...(fleet.mission ? { mission: fleet.mission } : {}),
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
        ships: subtractShips(e.ships, spies),
        fleets: [
          ...e.fleets,
          { id: fleetId, targetId: action.targetId, ships: spies, phase: 'outbound', ticksLeft: SPY_TRAVEL_TICKS, travelTicks: SPY_TRAVEL_TICKS, mission: action.mission, ...(action.share === true ? { share: true as const } : {}), launch: describeLaunch(e, action.targetId, state.tick, 'spy') },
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
      return countTrade(
        applyPlaceOrder(state, action.empireId, action.good, action.side, action.count, action.priceCents, action.keepRest),
        action.empireId,
      );
    case 'CANCEL_ORDER':
      return applyCancelOrder(state, action.good, action.orderId);
    case 'SYSTEM_TRADE':
      return countTrade(applySystemTrade(state, action.empireId, action.good, action.side, action.count), action.empireId);
    case 'SET_REFINERIES_PAUSED':
      return updateEmpire(state, action.empireId, (e) => ({ ...e, refineriesPaused: action.paused }));
    case 'SET_NOTES':
      return updateEmpire(state, action.empireId, (e) => {
        const { notes: _old, ...rest } = e;
        return action.text === '' ? rest : { ...rest, notes: action.text };
      });
    case 'SET_OVERVIEW_LAYOUT':
      return updateEmpire(state, action.empireId, (e) => {
        const { overviewLayout: _old, ...rest } = e;
        return action.layout === null ? rest : { ...rest, overviewLayout: storeOverviewLayout(action.layout) };
      });
    case 'QUEUE_ADD':
      return updateEmpire(state, action.empireId, (e) => ({ ...addToQueue(e, action.order), stats: { ...e.stats, queued: e.stats.queued + 1 } }));
    case 'QUEUE_REMOVE':
      return updateEmpire(state, action.empireId, (e) => removeFromQueue(e, action.entryId));
    case 'CANCEL_RUNNING':
      return applyCancelRunning(state, action.empireId, action.order, action.index);
    case 'QUEUE_MOVE':
      return updateEmpire(state, action.empireId, (e) => moveInQueue(e, action.entryId, action.direction, action.sameKind === true, action.index));
    case 'SET_QUEUE_MODE':
      return updateEmpire(state, action.empireId, (e) => {
        const { queueMode: _old, ...rest } = e;
        return action.mode === 'strict' ? rest : { ...rest, queueMode: action.mode };
      });
    case 'END_PROTECTION': {
      // Ab diesem Tick ungeschützt (isNewbieProtected: tick < protectedUntilTick).
      const next = updateEmpire(state, action.empireId, (e) => ({ ...e, protectedUntilTick: state.tick }));
      return appendEvents(next, [{ empireId: action.empireId, payload: { type: 'PROTECTION_ENDED' } }]);
    }
    case 'ALLIANCE_FOUND':
    case 'ALLIANCE_INVITE':
    case 'ALLIANCE_CANCEL_INVITE':
    case 'ALLIANCE_KICK':
    case 'ALLIANCE_ACCEPT':
    case 'ALLIANCE_DECLINE':
    case 'ALLIANCE_LEAVE':
    case 'ALLIANCE_SHARE_REPORT':
    case 'ALLIANCE_SET_PROFILE':
    case 'ALLIANCE_JOIN':
    case 'ALLIANCE_APPLY':
    case 'ALLIANCE_WITHDRAW_APPLICATION':
    case 'ALLIANCE_APPLICATION_ACCEPT':
    case 'ALLIANCE_APPLICATION_REJECT':
      return applyAllianceAction(state, action);
  }
}

/** Zähler für den Auftrag „Erster Handel am Markt“ (Phase 55): je eingestelltem Angebot bzw. Handel mit dem System. */
function countTrade(state: GameState, empireId: EmpireId): GameState {
  return updateEmpire(state, empireId, (e) => ({ ...e, stats: { ...e.stats, trades: e.stats.trades + 1 } }));
}
