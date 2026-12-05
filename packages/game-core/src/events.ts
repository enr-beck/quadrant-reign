import { MAX_EVENT_LOG } from './constants';
import type { EmpireId, GameEvent, GameEventPayload, GameState } from './types';

/** Hängt Ereignisse an das Log an (mit fortlaufender ID) und kappt es auf MAX_EVENT_LOG. */
export function appendEvents(
  state: GameState,
  entries: ReadonlyArray<{ empireId: EmpireId; payload: GameEventPayload }>,
): GameState {
  if (entries.length === 0) return state;
  let nextEventId = state.nextEventId;
  const created: GameEvent[] = entries.map(({ empireId, payload }) => ({
    id: nextEventId++,
    tick: state.tick,
    empireId,
    ...payload,
  }));
  const events = [...state.events, ...created];
  return {
    ...state,
    events: events.length > MAX_EVENT_LOG ? events.slice(events.length - MAX_EVENT_LOG) : events,
    nextEventId,
  };
}
