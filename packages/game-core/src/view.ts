/**
 * Gefilterte Spielersicht: was ein einzelner Spieler vom Spielstand sehen darf.
 */
import { combatBreakdownFor, combatReportFor } from './combat';
import { getEmpireEvents } from './events';
import { allianceIdsByMember, alliancesForView, getAlliances } from './alliances';
import { getMarketViews } from './market';
import { toPublicEmpire } from './protection';
import { getSortedEmpireIds } from './state';
import type { EmpireId, GameEvent, GameState, PlayerView, PublicEmpire } from './types';

/**
 * Kampfberichte des Angreifers ohne Verteidigungskraft (Phase 65); neue Berichte entstehen schon so, ältere
 * gespeicherte filtert erst die Sicht (auch das Berichtsarchiv des Servers, Phase 66).
 */
export function toViewEvent(event: GameEvent): GameEvent {
  if (event.type !== 'COMBAT' || event.role !== 'attacker') return event;
  if (event.report.defensePower === undefined && !event.breakdown?.defense) return event;
  return {
    ...event,
    report: combatReportFor('attacker', event.report),
    ...(event.breakdown ? { breakdown: combatBreakdownFor('attacker', event.breakdown) } : {}),
  };
}

export function getPlayerView(state: GameState, playerId: EmpireId): PlayerView {
  const self = Object.prototype.hasOwnProperty.call(state.empires, playerId) ? state.empires[playerId] : undefined;
  if (!self) throw new Error(`getPlayerView: unbekanntes Imperium ${playerId}`);
  const alliances = getAlliances(state);
  const allianceIds = allianceIdsByMember(alliances);
  const empires: Record<EmpireId, PublicEmpire> = {};
  for (const id of getSortedEmpireIds(state)) empires[id] = toPublicEmpire(state.empires[id]!, state.tick, allianceIds.get(id));
  return {
    tick: state.tick,
    playerId,
    self,
    empires,
    events: getEmpireEvents(state, playerId).map(toViewEvent),
    markets: getMarketViews(state.markets, playerId),
    alliances: alliancesForView(alliances, playerId),
  };
}

/** Sortierte Imperiums-IDs der Sicht. */
export function getViewEmpireIds(view: PlayerView): EmpireId[] {
  return Object.keys(view.empires).sort();
}
