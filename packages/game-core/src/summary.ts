/**
 * „Während du weg warst“: Zusammenfassung der eigenen Ereignisse und des Verlaufs seit einer Lesemarke.
 * Reine Auswertung der Spielersicht – keine Spielregel, ändert nichts.
 */
import { EMPIRE_HISTORY_TICKS, MAX_EVENTS_PER_EMPIRE } from './constants';
import { countShips } from './ships';
import type { BuildingId, EmpireId, EmpireSample, GameEvent, PlayerView, ResearchId, Resources, ShipCounts } from './types';

/** Lesemarke: zuletzt gesehener Tick und die höchste gesehene Ereignis-ID. */
export interface SeenMarker {
  tick: number;
  eventId: number;
}

export interface AwaySummary {
  fromTick: number;
  toTick: number;
  /** false: Ereignisse oder Verlauf reichen nicht bis zur Lesemarke zurück (Listen sind gekappt) */
  complete: boolean;
  /** Angriffe gegen das eigene Imperium */
  defense: { battles: number; repelled: number; shipsLost: number; quadrantsLost: number };
  /** eigene Angriffe, die angekommen sind */
  offense: { battles: number; won: number; shipsLost: number; quadrantsConquered: number };
  /** bemerkte Spionage gegen das eigene Imperium */
  spyIncidents: { count: number; stolen: Resources; shipsDestroyed: number };
  /** eigene Spionageberichte */
  spyReports: { count: number; successful: number };
  completed: {
    quadrants: number;
    buildings: number;
    ships: number;
    researchLevels: number;
    missions: number;
    /** fertige Einrichtungen je Art */
    buildingsByType: Partial<Record<BuildingId, number>>;
    /** fertige Schiffe je Typ */
    shipsByType: ShipCounts;
    /** je Forschung Stufe vor der ersten und nach der letzten fertigen Stufe, in der Reihenfolge des ersten Abschlusses */
    research: { research: ResearchId; from: number; to: number }[];
  };
  /** verworfene Einträge der Warteschlangen */
  queueDropped: number;
  /** Platz und Punkte bei der Lesemarke (bzw. ältester Messpunkt) und jetzt; null ohne Verlauf */
  rank: { before: number; after: number } | null;
  points: { before: number; after: number } | null;
  /** Angreifer, gegen die jetzt ein Racherecht gilt, mit dem letzten Tick (ausschließlich) */
  revenge: { attackerId: EmpireId; until: number }[];
  /** nichts im Bau bzw. keine Forschung, und die Warteschlange dafür ist leer */
  idle: { building: boolean; research: boolean };
  /** Ereignisse seit der Lesemarke, die einen eigenen Bericht haben (Kämpfe, Spionage), neueste zuerst */
  reports: GameEvent[];
}

const NO_RESOURCES: Resources = { credits: 0, titanium: 0, nexium: 0 };

/** Ältere Berichte (vor Phase 89) haben kein Nexium. */
function addStolen(a: Resources, b: Partial<Resources> | undefined): Resources {
  return b ? { credits: a.credits + (b.credits ?? 0), titanium: a.titanium + (b.titanium ?? 0), nexium: a.nexium + (b.nexium ?? 0) } : a;
}

/** Messpunkt zum Tick `tick` (der letzte gehört zum aktuellen Tick); ältester, wenn der Verlauf nicht so weit reicht. */
function sampleAt(history: readonly EmpireSample[], viewTick: number, tick: number): { sample: EmpireSample; exact: boolean } | null {
  if (history.length === 0) return null;
  const index = history.length - 1 - (viewTick - tick);
  return index >= 0 ? { sample: history[index]!, exact: true } : { sample: history[0]!, exact: false };
}

export function summarizeSince(view: PlayerView, since: SeenMarker): AwaySummary {
  const self = view.self;
  const events = view.events.filter((e) => e.id > since.eventId);
  const summary: AwaySummary = {
    fromTick: since.tick,
    toTick: view.tick,
    complete: true,
    defense: { battles: 0, repelled: 0, shipsLost: 0, quadrantsLost: 0 },
    offense: { battles: 0, won: 0, shipsLost: 0, quadrantsConquered: 0 },
    spyIncidents: { count: 0, stolen: NO_RESOURCES, shipsDestroyed: 0 },
    spyReports: { count: 0, successful: 0 },
    completed: { quadrants: 0, buildings: 0, ships: 0, researchLevels: 0, missions: 0, buildingsByType: {}, shipsByType: {}, research: [] },
    queueDropped: 0,
    rank: null,
    points: null,
    revenge: [],
    idle: {
      building: self.buildQueue.length === 0 && !self.queue.some((q) => q.kind === 'building'),
      research: self.activeResearch === null && !self.queue.some((q) => q.kind === 'research'),
    },
    reports: [],
  };

  for (const e of events) {
    switch (e.type) {
      case 'COMBAT':
        if (e.role === 'defender') {
          summary.defense.battles++;
          if (!e.report.attackerWon) summary.defense.repelled++;
          summary.defense.shipsLost += countShips(e.report.defenderLosses);
          summary.defense.quadrantsLost += e.report.quadrantsConquered;
        } else {
          summary.offense.battles++;
          if (e.report.attackerWon) summary.offense.won++;
          summary.offense.shipsLost += countShips(e.report.attackerLosses);
          summary.offense.quadrantsConquered += e.report.quadrantsConquered;
        }
        summary.reports.push(e);
        break;
      case 'SPY_INCIDENT':
        summary.spyIncidents.count++;
        summary.spyIncidents.stolen = addStolen(summary.spyIncidents.stolen, e.stolen);
        summary.spyIncidents.shipsDestroyed += e.destroyed ? countShips(e.destroyed) : 0;
        summary.reports.push(e);
        break;
      case 'SPY_REPORT':
        summary.spyReports.count++;
        if (e.report.success) summary.spyReports.successful++;
        summary.reports.push(e);
        break;
      case 'QUADRANTS_ARRIVED':
        summary.completed.quadrants += e.count;
        break;
      case 'BUILDING_COMPLETED':
        summary.completed.buildings += e.count;
        summary.completed.buildingsByType[e.building] = (summary.completed.buildingsByType[e.building] ?? 0) + e.count;
        break;
      case 'SHIPS_COMPLETED':
        summary.completed.ships += e.count;
        summary.completed.shipsByType[e.shipType] = (summary.completed.shipsByType[e.shipType] ?? 0) + e.count;
        break;
      case 'RESEARCH_COMPLETED': {
        summary.completed.researchLevels++;
        const entry = summary.completed.research.find((r) => r.research === e.research);
        if (entry) {
          entry.from = Math.min(entry.from, e.level - 1);
          entry.to = Math.max(entry.to, e.level);
        } else summary.completed.research.push({ research: e.research, from: e.level - 1, to: e.level });
        break;
      }
      case 'MISSION_COMPLETED':
        summary.completed.missions++;
        break;
      case 'QUEUE_DROPPED':
        summary.queueDropped++;
        break;
      default:
        break;
    }
  }
  summary.reports.reverse();

  // Gekappte Ereignisliste: Das älteste vorhandene Ereignis liegt nach der Marke, ältere können fehlen.
  const oldest = view.events[0];
  if (view.events.length >= MAX_EVENTS_PER_EMPIRE && oldest && oldest.id > since.eventId + 1 && oldest.tick > since.tick) summary.complete = false;

  const before = sampleAt(self.history, view.tick, since.tick);
  const now = self.history[self.history.length - 1];
  if (before && now) {
    summary.rank = { before: before.sample.rank, after: now.rank };
    summary.points = { before: before.sample.points, after: now.points };
    if (!before.exact && view.tick - since.tick >= EMPIRE_HISTORY_TICKS) summary.complete = false;
  }

  for (const [attackerId, until] of Object.entries(self.revengeUntilByTarget)) {
    if (until !== undefined && until > view.tick) summary.revenge.push({ attackerId, until });
  }
  summary.revenge.sort((a, b) => a.until - b.until || a.attackerId.localeCompare(b.attackerId));
  return summary;
}

/** Gibt es etwas, das sich zu zeigen lohnt? (Rang und Punkte allein zählen nur, wenn sie sich geändert haben.) */
export function hasAwayNews(s: AwaySummary): boolean {
  return (
    s.defense.battles > 0 ||
    s.offense.battles > 0 ||
    s.spyIncidents.count > 0 ||
    s.spyReports.count > 0 ||
    s.completed.quadrants + s.completed.buildings + s.completed.ships + s.completed.researchLevels + s.completed.missions > 0 ||
    s.queueDropped > 0 ||
    (s.rank !== null && s.rank.before !== s.rank.after) ||
    (s.points !== null && s.points.before !== s.points.after)
  );
}

/** Lesemarke für den aktuellen Stand der Sicht. */
export function seenMarker(view: PlayerView): SeenMarker {
  const last = view.events[view.events.length - 1];
  return { tick: view.tick, eventId: last ? last.id : -1 };
}

/** Ereignisse seit der Marke, die in den Tab-Titel gehören: Angriffe und Spionage gegen das eigene Imperium. */
export function countAlertsSince(view: PlayerView, since: SeenMarker): number {
  return view.events.filter((e) => e.id > since.eventId && isIncomingHostile(e)).length;
}

/** Feindliche Aktion gegen das eigene Imperium: Angriff auf den Heimatsektor oder bemerkte Spionage (gelungen oder abgewehrt). */
export function isIncomingHostile(e: GameEvent): boolean {
  return (e.type === 'COMBAT' && e.role === 'defender') || e.type === 'SPY_INCIDENT';
}
