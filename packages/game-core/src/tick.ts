import { refillSpyActions } from './spyActions';
import { applyQueuedAction, validateAction } from './actions';
import { recordAiDefenseFloor } from './aiDefenseFloor';
import { recordAiRebuild } from './aiRebuild';
import { combatBreakdownFor, combatReportFor, resolveBattle } from './combat';
import { RACES, SHIP_BROOD_FALLBACK_SHIP, SHIPS, SPY_TRAVEL_TICKS } from './constants';
import { appendEvents, type EventEntry } from './events';
import { recordEmpireHistory } from './history';
import { closeMarketTick } from './market';
import { getDormantAfterTicks, grantRevenge, isDormant } from './protection';
import { completeMissions } from './missions';
import { decayOverCapacity } from './overcapacity';
import { allyCombatEvents, areAllied, handOverInactiveFounders, storeSharedReports } from './alliances';
import { resolveSpyMission } from './espionage';
import {
  getFleetTravelTicks,
  getPioneerQuadrantsPerTick,
  getResourcesAfterProduction,
  getShipCapacity,
  getUsedCapacity,
} from './modifiers';
import { floorSafe, tidyFraction } from './math';
import { getNestBrood, isSpecialShip } from './specialShips';
import { advanceUpgrades } from './upgrades';
import { getQueueMode, newQueueProgress, orderOf, queuedOrderAction, stepQueueEntry } from './queues';
import { addShips, countShips } from './ships';
import { getSortedEmpireIds, updateEmpire } from './state';
import type { Empire, EmpireId, Fleet, GameEventPayload, GameState, ShipCounts, ShipTypeId } from './types';

/**
 * Berechnet einen Tick für ein Imperium. Reihenfolge:
 * 1. Produktion (mit dem Stand vor den Fertigstellungen dieses Ticks), danach Raffinerien aus dem neuen Vorrat
 * 2. Ankunft gekaufter Quadranten  3. Gebäude-Bauschleife  4. Schiffs-Bauschleife  5. Forschung  6. Schiffsbrut
 * `tick` ist die Nummer des neuen Ticks.
 */
function advanceEmpire(empire: Empire, tick: number, dormantAfter: number): { empire: Empire; events: GameEventPayload[] } {
  const events: GameEventPayload[] = [];

  // Ruhende Imperien (Phase 160) produzieren nichts (Rohstoffe, Pioniere, Brut); begonnene Aufträge laufen weiter
  const dormant = isDormant(empire, tick, dormantAfter);
  // 1. Produktion; die Raffinerien (Phase 89) wandeln aus dem Vorrat nach der Produktion um
  const resources = dormant ? empire.resources : getResourcesAfterProduction(empire).resources;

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
  let pioneerProgress = dormant ? empire.pioneerProgress : tidyFraction(empire.pioneerProgress + getPioneerQuadrantsPerTick(empire));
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

  // 5b. Ausbaustufen (Phase 146)
  const upgrades = advanceUpgrades(empire, events);

  const advanced: Empire = {
    ...empire,
    ...upgrades,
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

  if (dormant) return { empire: advanced, events };
  // 6. Schiffsbrut (Phase 84), mit dem Stand nach den Fertigstellungen dieses Ticks; ohne Ereignis (sonst jeden Tick eines)
  const brood = getShipBrood(advanced);
  const bred = brood ? { ...advanced, ships: addShips(advanced.ships, brood.bred), broodProgress: brood.progress } : advanced;
  // 7. Nestschiffe (Phase 92): jeden NEST_SHIP_INTERVAL_TICKS-ten Tick Panzerlinge bis zur freien Kapazität; ohne Ereignis
  const nest = getNestBrood(bred, tick, getShipCapacity(bred) - getUsedCapacity(bred));
  return { empire: countShips(nest) > 0 ? { ...bred, ships: addShips(bred.ships, nest) } : bred, events };
}

/**
 * Brut-Rate (Phase 84, seit 0.80.0 je Tick): Quadranten × Rassenbonus Schiffe je Tick, aufgeteilt nach dem Anteil jedes
 * Typs an allen eigenen Schiffen (Heimatsektor und Flotten); ohne Schiffe alles als SHIP_BROOD_FALLBACK_SHIP.
 * Rate vor der Kapazitätsgrenze; `free` = freie Plätze (0 = die Brut ruht). null bei Rassen ohne Bonus.
 */
export function getShipBroodRate(
  empire: Empire,
): { perTick: number; byType: Partial<Record<ShipTypeId, number>>; free: number } | null {
  const bonus = RACES[empire.race].modifiers.shipBrood;
  const fallback = SHIP_BROOD_FALLBACK_SHIP[empire.race];
  if (bonus <= 0 || !fallback) return null;
  const perTick = empire.quadrants * bonus;
  const owned = empire.fleets.reduce((sum, fleet) => addShips(sum, fleet.ships), empire.ships);
  // ohne Spezialschiffe (Phase 92), damit sich die Anteile der übrigen Typen weiter zu 1 summieren
  const ownedTotal = (Object.keys(SHIPS) as ShipTypeId[]).reduce((sum, id) => sum + (isSpecialShip(id) ? 0 : (owned[id] ?? 0)), 0);
  const byType: Partial<Record<ShipTypeId, number>> = {};
  for (const shipType of Object.keys(SHIPS) as ShipTypeId[]) {
    // Spezialschiffe (Phase 92) brüten nicht nach
    if (isSpecialShip(shipType)) continue;
    const share = ownedTotal > 0 ? (owned[shipType] ?? 0) / ownedTotal : shipType === fallback ? 1 : 0;
    if (share > 0) byType[shipType] = perTick * share;
  }
  return { perTick, byType, free: Math.max(0, getShipCapacity(empire) - getUsedCapacity(empire)) };
}

/**
 * Schiffsbrut eines Ticks (Phase 84): die Rate aus getShipBroodRate; Bruchteile werden je Typ in broodProgress
 * angesammelt; ganze Schiffe entstehen im Heimatsektor, höchstens bis zur freien Kapazität, darüber hinaus verfallen
 * sie (der Bruchteil bleibt). null bei Rassen ohne Bonus.
 */
export function getShipBrood(empire: Empire): { bred: ShipCounts; progress: Partial<Record<ShipTypeId, number>> } | null {
  const rate = getShipBroodRate(empire);
  if (!rate) return null;
  let free = rate.free;
  const bred: ShipCounts = {};
  const progress: Partial<Record<ShipTypeId, number>> = {};
  // feste Reihenfolge (SHIPS), damit die Verteilung knapper Kapazität deterministisch ist
  for (const shipType of Object.keys(SHIPS) as ShipTypeId[]) {
    const total = tidyFraction((empire.broodProgress?.[shipType] ?? 0) + (rate.byType[shipType] ?? 0));
    const whole = floorSafe(total);
    const granted = Math.min(free, whole);
    free -= granted;
    if (granted > 0) bred[shipType] = granted;
    const rest = tidyFraction(Math.max(0, total - whole));
    if (rest > 0) progress[shipType] = rest;
  }
  return { bred, progress };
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
    const target = next.empires[fleet.targetId];
    if (fleet.phase === 'outbound' && (areAllied(next, ownerId, fleet.targetId) || (target !== undefined && isDormant(target, next.tick, getDormantAfterTicks(next))))) {
      // Inzwischen verbündet (Phase 91) oder das Ziel ruht (Phase 160): kein Kampf und keine Mission, die Flotte kehrt um
      const travelTicks = fleet.mission ? SPY_TRAVEL_TICKS : getFleetTravelTicks(state.empires[ownerId]!, fleet.ships);
      remaining.push({ ...fleet, phase: 'returning', ticksLeft: travelTicks });
    } else if (fleet.phase === 'outbound' && fleet.mission) {
      // Phase 128: Flotten des Ziels sind schon bewegt, wenn es vor dem Spion an der Reihe war
      const order = getSortedEmpireIds(next);
      const targetMoved = order.indexOf(fleet.targetId) < order.indexOf(ownerId);
      const spy = resolveSpyMission(next, ownerId, fleet.targetId, fleet.mission, fleet.ships, fleet.share === true, targetMoved);
      next = spy.state;
      pending.push(...spy.events);
      if (countShips(spy.survivors) > 0) {
        remaining.push({ ...fleet, ships: spy.survivors, phase: 'returning', ticksLeft: SPY_TRAVEL_TICKS });
      }
    } else if (fleet.phase === 'outbound') {
      const battle = resolveBattle(next, ownerId, fleet.targetId, fleet.ships);
      next = battle.state;
      // Der Verteidiger bekommt Racherecht gegen den Angreifer, ob der Angriff gelingt oder nicht – außer bei Tarnung (Phase 83).
      const cloaked = battle.report.cloaked === true;
      if (!cloaked) next = updateEmpire(next, fleet.targetId, (d) => grantRevenge(d, ownerId, next.tick));
      // Statistik und Auftrag „Einen Angriff abwehren“ (Phase 56)
      next = countBattle(next, ownerId, fleet.targetId, battle.report.attackerWon);
      // KI merkt sich aus ihrem Bericht (nur Stufe) die Mindestverteidigung des Ziels (Phase 65)
      const attackerReport = combatReportFor('attacker', battle.report);
      next = updateEmpire(next, ownerId, (e) => recordAiDefenseFloor(e, attackerReport, next.tick));
      // KI-Verteidiger merkt sich die Angriffskraft für ihren Wiederaufbau-Plan (Phase 144), auch bei Tarnung
      next = updateEmpire(next, fleet.targetId, (d) => recordAiRebuild(d, battle.report.attackPower, next.tick, battle.report.attackerWon));
      const revengeUntil = cloaked ? undefined : next.empires[fleet.targetId]!.revengeUntilByTarget[ownerId];
      const defenderReport = combatReportFor('defender', battle.report);
      // Rückkehr der Überlebenden im Bericht des Angreifers (Phase 61), gezählt wie beim Spionagebericht
      const travelTicks = getFleetTravelTicks(state.empires[ownerId]!, battle.survivors);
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
            report: defenderReport,
            ...(revengeUntil === undefined ? {} : { revengeUntil }),
            breakdown: combatBreakdownFor('defender', battle.breakdown),
          },
        },
        // Meldung an die Verbündeten des Ziels (Phase 124), Angreifer wie im Bericht des Opfers
        ...allyCombatEvents(next, fleet.targetId, defenderReport.attackerId, battle.report.attackerWon),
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
 * Arbeitet die gemeinsame Warteschlange eines Imperiums ab (Phase 126): ein Durchgang in Listenreihenfolge, jeder Eintrag
 * wird gegen den Stand nach den vorher gestarteten geprüft (so auch mehrere in einem Tick). Was startet, wartet oder
 * verworfen wird, entscheidet stepQueueEntry nach dem gewählten QueueMode.
 */
function processQueue(state: GameState, empireId: EmpireId, pending: EventEntry[]): GameState {
  let next = state;
  const mode = getQueueMode(state.empires[empireId]!);
  const progress = newQueueProgress();
  for (const entry of state.empires[empireId]!.queue) {
    const action = queuedOrderAction(empireId, entry);
    const step = stepQueueEntry(progress, entry, mode, () => validateAction(next, action));
    if (step.step === 'waiting' || step.step === 'blocked') continue;
    next = updateEmpire(next, empireId, (e) => ({ ...e, queue: e.queue.filter((q) => q.id !== entry.id) }));
    if (step.step === 'start') {
      next = applyQueuedAction(next, action);
      // Quadranten melden sich selbst (QUADRANTS_ANNEXED mit Kosten)
      if (entry.kind !== 'annex') pending.push({ empireId, payload: { type: 'QUEUE_STARTED', order: orderOf(entry) } });
    } else {
      pending.push({ empireId, payload: { type: 'QUEUE_DROPPED', order: orderOf(entry), reason: step.reason } });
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
  const dormantAfter = getDormantAfterTicks(state);

  for (const id of ids) {
    const result = advanceEmpire(state.empires[id]!, state.tick + 1, dormantAfter);
    // Ab hier zählt die Zeit bis zum Ruhen (Phase 160) auch für Spieler ohne bekannte Aktion (ältere Spielstände, nie gehandelt)
    empires[id] = !result.empire.isAI && result.empire.lastActionTick === undefined ? { ...result.empire, lastActionTick: state.tick + 1 } : result.empire;
    for (const payload of result.events) pending.push({ empireId: id, payload });
  }

  let next: GameState = closeMarketTick({ ...state, tick: state.tick + 1, empires }, pending);
  for (const id of ids) {
    if (next.empires[id]!.fleets.length > 0) next = advanceFleets(next, id, pending);
  }
  for (const id of ids) next = completeMissions(next, id, pending);
  for (const id of ids) next = applyOverCapacityDecay(next, id, pending);
  // Ereignisse dieses Ticks zuerst, damit gestartete Aufträge danach stehen (applyAction hängt eigene an)
  const firstEventId = next.nextEventId;
  next = appendEvents(next, pending);
  // Zum Teilen markierte Aufklärung in den Speicher der Allianz (Phase 124; braucht die Ereignis-IDs)
  next = storeSharedReports(next, firstEventId);
  next = handOverInactiveFounders(next);
  const queueEvents: EventEntry[] = [];
  for (const id of ids) {
    if (next.empires[id]!.queue.length > 0) next = processQueue(next, id, queueEvents);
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
