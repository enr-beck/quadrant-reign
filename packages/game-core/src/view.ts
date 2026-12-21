/**
 * Gefilterte Spielersicht: was ein einzelner Spieler vom Spielstand sehen darf.
 */
import { combatBreakdownFor, combatReportFor, needsCombatReportFilter } from './combat';
import { getEmpireEvents } from './events';
import { allianceActivityForView, allianceExitsForView, allianceIdsByMember, allianceReportsForView, alliancesForView, getAllianceExits, getAlliances } from './alliances';
import { getMarketViews } from './market';
import { getDormantAfterTicks, toPublicEmpire } from './protection';
import { getSortedEmpireIds } from './state';
import type { EmpireId, GameEvent, GameState, PlayerView, PublicEmpire } from './types';

/**
 * Kampfberichte aus Sicht der eigenen Seite (combatReportFor: Phasen 65, 83, 110); neue Berichte entstehen schon so,
 * ältere gespeicherte filtert erst die Sicht (auch das Berichtsarchiv des Servers, Phase 66).
 */
export function toViewEvent(event: GameEvent): GameEvent {
  if (event.type !== 'COMBAT') return event;
  const breakdown = event.role === 'attacker' && event.breakdown?.defense !== undefined;
  if (!needsCombatReportFilter(event.role, event.report) && !breakdown) return event;
  return {
    ...event,
    report: combatReportFor(event.role, event.report),
    ...(breakdown && event.breakdown ? { breakdown: combatBreakdownFor('attacker', event.breakdown) } : {}),
  };
}

export function getPlayerView(state: GameState, playerId: EmpireId): PlayerView {
  const self = Object.prototype.hasOwnProperty.call(state.empires, playerId) ? state.empires[playerId] : undefined;
  if (!self) throw new Error(`getPlayerView: unbekanntes Imperium ${playerId}`);
  const alliances = getAlliances(state);
  const allianceIds = allianceIdsByMember(alliances);
  const dormantAfter = getDormantAfterTicks(state);
  const empires: Record<EmpireId, PublicEmpire> = {};
  for (const id of getSortedEmpireIds(state)) empires[id] = toPublicEmpire(state.empires[id]!, state.tick, allianceIds.get(id), dormantAfter);
  const allianceReports = allianceReportsForView(state, playerId);
  const allianceExits = allianceExitsForView(getAllianceExits(state), playerId, state.tick);
  const allianceActivity = allianceActivityForView(state, playerId);
  return {
    tick: state.tick,
    playerId,
    self,
    empires,
    events: getEmpireEvents(state, playerId).map(toViewEvent),
    markets: getMarketViews(state.markets, playerId),
    alliances: alliancesForView(alliances, playerId),
    ...(allianceReports.length > 0 ? { allianceReports } : {}),
    ...(allianceExits.length > 0 ? { allianceExits } : {}),
    ...(allianceActivity ? { allianceActivity } : {}),
  };
}

/** Sortierte Imperiums-IDs der Sicht. */
export function getViewEmpireIds(view: PlayerView): EmpireId[] {
  return Object.keys(view.empires).sort();
}
