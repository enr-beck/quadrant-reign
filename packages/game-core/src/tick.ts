import { appendEvents } from './events';
import { getCreditsPerTick, getTitaniumPerTick } from './modifiers';
import { getSortedEmpireIds } from './state';
import type { Empire, EmpireId, GameEventPayload, GameState } from './types';

type PendingEvent = { empireId: EmpireId; payload: GameEventPayload };

/**
 * Berechnet einen Tick für ein Imperium. Reihenfolge:
 * 1. Produktion (mit dem Stand vor den Fertigstellungen dieses Ticks)
 * 2. Gebäude-Bauschleife  3. Schiffs-Bauschleife  4. Forschung
 */
function advanceEmpire(empire: Empire): { empire: Empire; events: GameEventPayload[] } {
  const events: GameEventPayload[] = [];

  // 1. Produktion
  const resources = {
    credits: empire.resources.credits + getCreditsPerTick(empire),
    titanium: empire.resources.titanium + getTitaniumPerTick(empire),
  };

  // 2. Gebäude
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

  // 3. Schiffe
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

  // 4. Forschung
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

  return {
    empire: { ...empire, resources, buildings, buildQueue, ships, shipQueue, research, activeResearch },
    events,
  };
}

/** Rückt das Spiel um einen Tick vor und gibt einen neuen State zurück (Eingabe bleibt unverändert). */
export function advanceTick(state: GameState): GameState {
  const empires = { ...state.empires };
  const pending: PendingEvent[] = [];

  for (const id of getSortedEmpireIds(state)) {
    const result = advanceEmpire(state.empires[id]!);
    empires[id] = result.empire;
    for (const payload of result.events) pending.push({ empireId: id, payload });
  }

  return appendEvents({ ...state, tick: state.tick + 1, empires }, pending);
}
