import { MAX_EVENTS_PER_EMPIRE } from './constants';
import type { EmpireId, GameEvent, GameEventPayload, GameState } from './types';

/** Ein noch nicht nummeriertes Ereignis. */
export interface EventEntry {
  empireId: EmpireId;
  payload: GameEventPayload;
}

/** Behält je Imperium nur die neuesten MAX_EVENTS_PER_EMPIRE Ereignisse (Reihenfolge bleibt erhalten). */
function capPerEmpire(events: GameEvent[]): GameEvent[] {
  const counts = new Map<EmpireId, number>();
  const keep: boolean[] = new Array<boolean>(events.length);
  let dropped = false;
  for (let i = events.length - 1; i >= 0; i--) {
    const id = events[i]!.empireId;
    const n = (counts.get(id) ?? 0) + 1;
    counts.set(id, n);
    keep[i] = n <= MAX_EVENTS_PER_EMPIRE;
    if (!keep[i]) dropped = true;
  }
  return dropped ? events.filter((_, i) => keep[i]) : events;
}

/**
 * Hängt Ereignisse an das Log an (mit fortlaufender ID) und kappt es je Imperium auf MAX_EVENTS_PER_EMPIRE,
 * damit die Berichte eines Spielers nicht von den Ereignissen anderer Imperien verdrängt werden.
 */
export function appendEvents(state: GameState, entries: ReadonlyArray<EventEntry>): GameState {
  if (entries.length === 0) return state;
  let nextEventId = state.nextEventId;
  const created: GameEvent[] = entries.map(({ empireId, payload }) => ({
    id: nextEventId++,
    tick: state.tick,
    empireId,
    ...payload,
  }));
  return { ...state, events: capPerEmpire([...state.events, ...created]), nextEventId };
}

/** Ereignisse eines Imperiums in zeitlicher Reihenfolge. */
export function getEmpireEvents(state: GameState, empireId: EmpireId): GameEvent[] {
  return state.events.filter((e) => e.empireId === empireId);
}
