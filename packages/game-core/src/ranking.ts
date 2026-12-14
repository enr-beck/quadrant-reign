/**
 * Rangliste aller Imperien nach Punkten – arbeitet nur mit öffentlichen Daten,
 * damit sie auf dem vollen Spielstand und auf der Spielersicht gleich aussieht.
 */
import type { Alliance, EmpireId, PublicEmpire } from './types';

/** Platz des Siegers einer Season (Phase 104): der Erste der Endrangliste, auch ein KI-Imperium. */
export const SEASON_WINNER_RANK = 1;

/** Sieger einer Season aus ihrer Endrangliste (Phase 104): alle auf Platz 1, bei Punktgleichstand mehrere. */
export function getSeasonWinners<T extends { rank: number }>(standings: readonly T[]): T[] {
  return standings.filter((s) => s.rank === SEASON_WINNER_RANK);
}

export interface RankingEntry {
  /** Platz ab 1; gleiche Punkte teilen sich den Platz (1, 2, 2, 4) */
  rank: number;
  empire: PublicEmpire;
  /**
   * Ganze Punkte für die Rangliste. Punkte können Bruchteile haben (Schiffe); gewertet wird
   * gerundet, damit gleich angezeigte Punkte auch denselben Platz ergeben.
   */
  points: number;
  /** Punkte Rückstand auf das nächstbessere Imperium mit mehr Punkten; 0 für die Spitze */
  behind: number;
}

export function getRankingPoints(score: number): number {
  return Math.round(score);
}

/** Sortiert nach Punkten absteigend; bei Gleichstand nach ID, damit die Reihenfolge stabil bleibt. */
export function getRanking(empires: Readonly<Record<EmpireId, PublicEmpire>>): RankingEntry[] {
  const sorted = Object.values(empires)
    .map((empire) => ({ empire, points: getRankingPoints(empire.score) }))
    .sort((a, b) => b.points - a.points || (a.empire.id < b.empire.id ? -1 : a.empire.id > b.empire.id ? 1 : 0));
  const entries: RankingEntry[] = [];
  sorted.forEach(({ empire, points }, index) => {
    const prev = entries[index - 1];
    const tied = prev !== undefined && prev.points === points;
    entries.push({
      empire,
      points,
      rank: tied ? prev.rank : index + 1,
      behind: tied ? prev.behind : prev === undefined ? 0 : prev.points - points,
    });
  });
  return entries;
}

export interface AllianceRankingEntry {
  /** Platz ab 1; gleiche Punkte teilen sich den Platz (1, 2, 2, 4) */
  rank: number;
  alliance: Alliance;
  /** Summe der gerundeten Ranglistenpunkte der Mitglieder */
  points: number;
  /** Summe der Quadranten der Mitglieder */
  quadrants: number;
  /** Phase 127: KI-Allianz (alle Mitglieder sind KI-Imperien) */
  ai: boolean;
  /** Anzahl der Mitglieder (nur Imperien, die es noch gibt) */
  members: number;
  /** Punkte Rückstand auf die nächstbessere Allianz mit mehr Punkten; 0 für die Spitze */
  behind: number;
}

/**
 * Allianz-Rangliste (Phase 117): Punkte und Quadranten der Mitglieder summiert, nach Punkten absteigend; bei
 * Gleichstand nach ID. Mitglieder, die es in `empires` nicht gibt, zählen nicht.
 */
export function getAllianceRanking(
  alliances: readonly Alliance[],
  empires: Readonly<Record<EmpireId, PublicEmpire>>,
): AllianceRankingEntry[] {
  const sorted = alliances
    .map((alliance) => {
      const members = alliance.members.map((id) => empires[id]).filter((e): e is PublicEmpire => e !== undefined);
      return {
        alliance,
        points: members.reduce((sum, e) => sum + getRankingPoints(e.score), 0),
        quadrants: members.reduce((sum, e) => sum + e.quadrants, 0),
        members: members.length,
        ai: members.length > 0 && members.every((e) => e.isAI),
      };
    })
    .sort((a, b) => b.points - a.points || (a.alliance.id < b.alliance.id ? -1 : a.alliance.id > b.alliance.id ? 1 : 0));
  const entries: AllianceRankingEntry[] = [];
  sorted.forEach((entry, index) => {
    const prev = entries[index - 1];
    const tied = prev !== undefined && prev.points === entry.points;
    entries.push({
      ...entry,
      rank: tied ? prev.rank : index + 1,
      behind: tied ? prev.behind : prev === undefined ? 0 : prev.points - entry.points,
    });
  });
  return entries;
}
