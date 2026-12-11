import { refillSpyActions } from './spyActions';
import { applyAction, validateAction } from './actions';
import { recordAiDefenseFloor } from './aiDefenseFloor';
import { combatBreakdownFor, combatReportFor, resolveBattle } from './combat';
import { RACES, SHIP_BROOD_INTERVAL_TICKS, SHIP_BROOD_SHIP, SPY_TRAVEL_TICKS } from './constants';
import { appendEvents, type EventEntry } from './events';
import { recordEmpireHistory } from './history';
import { closeMarketTick } from './market';
import { grantRevenge } from './protection';
import { completeMissions } from './missions';
import { decayOverCapacity } from './overcapacity';
import { resolveSpyMission } from './espionage';
import {
  getCreditsPerTick,
  getFleetTravelTicks,
  getPioneerQuadrantsPerTick,
  getShipCapacity,
  getTitaniumPerTick,
  getUsedCapacity,
} from './modifiers';
import { floorSafe, tidyFraction } from './math';
import { isQueueWaitingReason, orderOf, QUEUE_KINDS, queuedOrderAction } from './queues';
import { addShips, countShips } from './ships';
import { getSortedEmpireIds, updateEmpire } from './state';
import type { Empire, EmpireId, Fleet, GameEventPayload, GameState, ShipCounts, ShipTypeId } from './types';

/**
 * Berechnet einen Tick für ein Imperium. Reihenfolge:
 * 1. Produktion (mit dem Stand vor den Fertigstellungen dieses Ticks)
 * 2. Ankunft gekaufter Quadranten  3. Gebäude-Bauschleife  4. Schiffs-Bauschleife  5. Forschung  6. Schiffsbrut
 * `tick` ist die Nummer des neuen Ticks.
 */
function advanceEmpire(empire: Empire, tick: number): { empire: Empire; events: GameEventPayload[] } {
  const events: GameEventPayload[] = [];

  // 1. Produktion
  const resources = {
    credits: empire.resources.credits + getCreditsPerTick(empire),
    titanium: empire.resources.titanium + getTitaniumPerTick(empire),
  };

  // 2. Gekaufte Quadranten kommen an (vor den Gebäuden, damit der Platz sofort nutzbar ist)
  let quadrants = empire.quadrants;
  const annexQueue: Empire['annexQueue'] = [];
  for (const order of empire.annexQueue) {
    const ticksLeft = order.ticksLeft - 1;
    if (ticksLeft <= 0) {
      quadrants += order.count;
      events.push({ type: 'QUADRANTS_ARRIVED', count: order.count });
    } else {
      annexQueue.push({ ...order, ticksLeft });
    }
  }
  // Pioniere erschließen Quadranten (Phase 53); Bruchteile sammeln sich
  let pioneerProgress = tidyFraction(empire.pioneerProgress + getPioneerQuadrantsPerTick(empire));
  const pioneered = floorSafe(pioneerProgress);
  if (pioneered > 0) {
    quadrants += pioneered;
    pioneerProgress = tidyFraction(Math.max(0, pioneerProgress - pioneered));
    events.push({ type: 'QUADRANTS_ARRIVED', count: pioneered, pioneers: true });
  }

  // 3. Gebäude
  const buildings = { ...empire.buildings };
  const buildQueue: Empire['buildQueue'] = [];
  for (const order of empire.buildQueue) {
    const ticksLeft = order.ticksLeft - 1;
    if (ticksLeft <= 0) {
      buildings[order.building] += order.count;
      events.push({ type: 'BUILDING_COMPLETED', building: order.building, count: order.count });
    } else {
      buildQueue.push({ ...order, ticksLeft });
    }
  }

  // 4. Schiffe
  const ships = { ...empire.ships };
  const shipQueue: Empire['shipQueue'] = [];
  for (const order of empire.shipQueue) {
    const ticksLeft = order.ticksLeft - 1;
    if (ticksLeft <= 0) {
      ships[order.shipType] = (ships[order.shipType] ?? 0) + order.count;
      events.push({ type: 'SHIPS_COMPLETED', shipType: order.shipType, count: order.count });
    } else {
      shipQueue.push({ ...order, ticksLeft });
    }
  }

  // 5. Forschung
  let research = empire.research;
  let activeResearch = empire.activeResearch;
  if (activeResearch) {
    const ticksLeft = activeResearch.ticksLeft - 1;
    if (ticksLeft <= 0) {
      const level = research[activeResearch.research] + 1;
      research = { ...research, [activeResearch.research]: level };
      events.push({ type: 'RESEARCH_COMPLETED', research: activeResearch.research, level });
      activeResearch = null;
    } else {
      activeResearch = { ...activeResearch, ticksLeft };
    }
  }

  const advanced: Empire = {
    ...empire,
    resources,
    quadrants,
    annexQueue,
    buildings,
    buildQueue,
    ships,
    shipQueue,
    research,
    activeResearch,
    pioneerProgress,
    spyActions: refillSpyActions({ race: empire.race, research, spyActions: empire.spyActions }),
  };

  // 6. Schiffsbrut (Phase 81), mit dem Stand nach den Fertigstellungen dieses Ticks
  const brood = getShipBrood(advanced, tick);
  if (!brood) return { empire: advanced, events };
  events.push({ type: 'SHIPS_COMPLETED', shipType: brood.shipType, count: brood.count, brood: true });
  return { empire: { ...advanced, ships: addShips(advanced.ships, { [brood.shipType]: brood.count }) }, events };
}

/**
 * Schiffe der Schiffsbrut in diesem Tick (Phase 81): nur alle SHIP_BROOD_INTERVAL_TICKS und nur bei Rassen mit Bonus;
 * Quadranten × Bonus abgerundet, höchstens bis zur freien Kapazität. null, wenn nichts entsteht.
 */
export function getShipBrood(empire: Empire, tick: number): { shipType: ShipTypeId; count: number } | null {
  const share = RACES[empire.race].modifiers.shipBrood;
  const shipType = SHIP_BROOD_SHIP[empire.race];
  if (share <= 0 || !shipType || tick <= 0 || tick % SHIP_BROOD_INTERVAL_TICKS !== 0) return null;
  const free = Math.max(0, getShipCapacity(empire) - getUsedCapacity(empire));
  const count = Math.min(free, floorSafe(empire.quadrants * share));
  return count > 0 ? { shipType, count } : null;
}

/**
 * Bewegt alle Flotten eines Imperiums um einen Tick:
 * Ankunft beim Ziel → Kampf bzw. Spionagemission, Überlebende fliegen zurück; Rückkehr → Schiffe wieder in den Heimatsektor.
 */
function advanceFleets(state: GameState, ownerId: EmpireId, pending: EventEntry[]): GameState {
  let next = state;
  const remaining: Fleet[] = [];
  let returned: ShipCounts = {};

  for (const fleet of state.empires[ownerId]!.fleets) {
    const ticksLeft = fleet.ticksLeft - 1;
    if (ticksLeft > 0) {
      remaining.push({ ...fleet, ticksLeft });
      continue;
    }
    if (fleet.phase === 'outbound' && fleet.mission) {
      const spy = resolveSpyMission(next, ownerId, fleet.targetId, fleet.mission, fleet.ships);
      next = spy.state;
      pending.push(...spy.events);
      if (countShips(spy.survivors) > 0) {
        remaining.push({ ...fleet, ships: spy.survivors, phase: 'returning', ticksLeft: SPY_TRAVEL_TICKS });
      }
    } else if (fleet.phase === 'outbound') {
      const battle = resolveBattle(next, ownerId, fleet.targetId, fleet.ships);
      next = battle.state;
      // Der Verteidiger bekommt Racherecht gegen den Angreifer, ob der Angriff gelingt oder nicht – außer bei Tarnung (Phase 81).
      const cloaked = battle.report.cloaked === true;
      if (!cloaked) next = updateEmpire(next, fleet.targetId, (d) => grantRevenge(d, ownerId, next.tick));
      // Statistik und Auftrag „Einen Angriff abwehren“ (Phase 56)
      next = countBattle(next, ownerId, fleet.targetId, battle.report.attackerWon);
      // KI merkt sich aus ihrem Bericht (nur Stufe) die Mindestverteidigung des Ziels (Phase 65)
      const attackerReport = combatReportFor('attacker', battle.report);
      next = updateEmpire(next, ownerId, (e) => recordAiDefenseFloor(e, attackerReport, next.tick));
      const revengeUntil = cloaked ? undefined : next.empires[fleet.targetId]!.revengeUntilByTarget[ownerId];
      // Rückkehr der Überlebenden im Bericht des Angreifers (Phase 61), gezählt wie beim Spionagebericht
      const travelTicks = getFleetTravelTicks(state.empires[ownerId]!);
      const hasSurvivors = countShips(battle.survivors) > 0;
      pending.push(
        {
          empireId: ownerId,
          payload: {
            type: 'COMBAT',
            role: 'attacker',
            report: attackerReport,
            breakdown: combatBreakdownFor('attacker', battle.breakdown),
            survivors: battle.survivors,
            ...(hasSurvivors ? { returnTick: next.tick + travelTicks } : {}),
          },
        },
        {
          empireId: fleet.targetId,
          payload: {
            type: 'COMBAT',
            role: 'defender',
            // Getarnt: Der Verteidiger erfährt nicht, wer angegriffen hat
            report: cloaked ? { ...battle.report, attackerId: null } : battle.report,
            ...(revengeUntil === undefined ? {} : { revengeUntil }),
            breakdown: combatBreakdownFor('defender', battle.breakdown),
          },
        },
      );
      if (hasSurvivors) {
        remaining.push({ ...fleet, ships: battle.survivors, phase: 'returning', ticksLeft: travelTicks });
      }
    } else {
      returned = addShips(returned, fleet.ships);
      pending.push({
        empireId: ownerId,
        payload: { type: 'FLEET_RETURNED', fleetId: fleet.id, ships: fleet.ships, ...(fleet.mission ? { mission: fleet.mission } : {}) },
      });
    }
  }

  return updateEmpire(next, ownerId, (e) => ({ ...e, fleets: remaining, ships: addShips(e.ships, returned) }));
}

/**
 * Arbeitet die Warteschlangen eines Imperiums ab (Reihenfolge QUEUE_KINDS: Quadranten, Einrichtungen, Schiffe, Forschung).
 * Je Warteschlange startet der erste Eintrag, solange er startbar ist – so auch mehrere in einem Tick.
 * Fehlt nur etwas, das noch kommen kann (Ressourcen, Platz, Ende der laufenden Forschung), wartet er;
 * sonst wird er verworfen und der nächste ist an der Reihe.
 */
function processQueues(state: GameState, empireId: EmpireId, pending: EventEntry[]): GameState {
  let next = state;
  for (const kind of QUEUE_KINDS) {
    for (;;) {
      const entry = next.empires[empireId]!.queues[kind][0];
      if (!entry) break;
      const action = queuedOrderAction(empireId, entry);
      const result = validateAction(next, action);
      if (!result.ok && isQueueWaitingReason(result.reason)) break;
      next = updateEmpire(next, empireId, (e) => ({ ...e, queues: { ...e.queues, [kind]: e.queues[kind].slice(1) } }));
      if (result.ok) {
        next = applyAction(next, action);
        // Quadranten melden sich selbst (QUADRANTS_ANNEXED mit Kosten)
        if (kind !== 'annex') pending.push({ empireId, payload: { type: 'QUEUE_STARTED', order: orderOf(entry) } });
      } else {
        pending.push({ empireId, payload: { type: 'QUEUE_DROPPED', order: orderOf(entry), reason: result.reason } });
      }
    }
  }
  return next;
}

/** Verfall über der Kapazität (Phase 77) für ein Imperium; zieht den PRNG nur, wenn etwas zu verteilen ist. */
function applyOverCapacityDecay(state: GameState, empireId: EmpireId, pending: EventEntry[]): GameState {
  const result = decayOverCapacity(state.empires[empireId]!, state.rng);
  if (countShips(result.losses) === 0) return state;
  pending.push({ empireId, payload: { type: 'SHIPS_DECAYED', ships: result.losses, excess: result.excess } });
  return { ...updateEmpire(state, empireId, () => result.empire), rng: result.rng };
}

/**
 * Rückt das Spiel um einen Tick vor und gibt einen neuen State zurück (Eingabe bleibt unverändert).
 * Reihenfolge: 1. Wirtschaft aller Imperien, Tickende des Markts (Berichte, Verlauf, Ablauf)  2. Flotten aller Imperien  3. erfüllte Aufträge (sortierte IDs)
 * 4. Verfall über der Kapazität (Phase 77; nach Bau, Kampf und Rückkehr dieses Ticks)  5. Warteschlangen (sortierte IDs)
 * 6. Messpunkt für den Verlauf jedes Imperiums.
 */
export function advanceTick(state: GameState): GameState {
  const empires = { ...state.empires };
  const pending: EventEntry[] = [];
  const ids = getSortedEmpireIds(state);

  for (const id of ids) {
    const result = advanceEmpire(state.empires[id]!, state.tick + 1);
    empires[id] = result.empire;
    for (const payload of result.events) pending.push({ empireId: id, payload });
  }

  let next: GameState = closeMarketTick({ ...state, tick: state.tick + 1, empires }, pending);
  for (const id of ids) {
    if (next.empires[id]!.fleets.length > 0) next = advanceFleets(next, id, pending);
  }
  for (const id of ids) next = completeMissions(next, id, pending);
  for (const id of ids) next = applyOverCapacityDecay(next, id, pending);
  // Ereignisse dieses Ticks zuerst, damit gestartete Aufträge danach stehen (applyAction hängt eigene an)
  next = appendEvents(next, pending);
  const queueEvents: EventEntry[] = [];
  for (const id of ids) {
    if (QUEUE_KINDS.some((kind) => next.empires[id]!.queues[kind].length > 0)) next = processQueues(next, id, queueEvents);
  }
  next = appendEvents(next, queueEvents);
  return recordEmpireHistory(next);
}

/** Zählt einen Kampf für beide Seiten (Statistik, Auftrag „Einen Angriff abwehren“; Phase 56). */
function countBattle(state: GameState, attackerId: EmpireId, defenderId: EmpireId, attackerWon: boolean): GameState {
  const next = updateEmpire(state, attackerId, (e) => ({
    ...e,
    stats: attackerWon ? { ...e.stats, attacksWon: e.stats.attacksWon + 1 } : { ...e.stats, attacksLost: e.stats.attacksLost + 1 },
  }));
  return updateEmpire(next, defenderId, (e) => ({
    ...e,
    stats: attackerWon ? { ...e.stats, defensesLost: e.stats.defensesLost + 1 } : { ...e.stats, defensesWon: e.stats.defensesWon + 1 },
  }));
}
