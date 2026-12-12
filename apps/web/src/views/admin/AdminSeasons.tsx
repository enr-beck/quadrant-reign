import type { SeasonSchedule } from '@quadrant-reign/game-core';
import type { AdminApi } from '../../game/useGame';
import { SeasonDetailView } from './seasons/SeasonDetailView';
import { SeasonsOverview } from './seasons/SeasonsOverview';

export { parseSeasonsSub, SEASONS_SUB, shortMatchId } from './seasons/shared';

/** Season-Bereich der Admin-Ansicht: Übersicht mit Archiv oder Details einer Season. */
export function AdminSeasons({ admin, season, matchId }: { admin: AdminApi; season: SeasonSchedule; matchId?: string }) {
  return matchId ? <SeasonDetailView key={matchId} admin={admin} matchId={matchId} /> : <SeasonsOverview admin={admin} season={season} />;
}
