/**
 * Rangliste aller Imperien nach Punkten – arbeitet nur mit öffentlichen Daten,
 * damit sie auf dem vollen Spielstand und auf der Spielersicht gleich aussieht.
 */
import type { EmpireId, PublicEmpire } from './types';

export interface RankingEntry {
  /** Platz ab 1; gleiche Punkte teilen sich den Platz (1, 2, 2, 4) */
  rank: number;
  empire: PublicEmpire;
  /** Punkte Rückstand auf das nächstbessere Imperium mit mehr Punkten; 0 für die Spitze */
  behind: number;
}

/** Sortiert nach Punkten absteigend; bei Gleichstand nach ID, damit die Reihenfolge stabil bleibt. */
export function getRanking(empires: Readonly<Record<EmpireId, PublicEmpire>>): RankingEntry[] {
  const sorted = Object.values(empires).sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const entries: RankingEntry[] = [];
  sorted.forEach((empire, index) => {
    const prev = entries[index - 1];
    const tied = prev !== undefined && prev.empire.score === empire.score;
    entries.push({
      empire,
      rank: tied ? prev.rank : index + 1,
      behind: tied ? prev.behind : prev === undefined ? 0 : prev.empire.score - empire.score,
    });
  });
  return entries;
}
