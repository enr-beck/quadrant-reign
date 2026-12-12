import type { Messages } from '../../../i18n/de';
import { routeHash } from '../../../route';

/** Unterziel der Season-Ansicht: `#admin/seasons` bzw. `#admin/seasons/<matchId>` (Phase 70). */
export const SEASONS_SUB = 'seasons';

/** Liest `seasons` bzw. `seasons/<matchId>`; null bei anderem Unterziel. */
export function parseSeasonsSub(sub: string | undefined): { matchId?: string } | null {
  if (sub === SEASONS_SUB) return {};
  if (sub?.startsWith(`${SEASONS_SUB}/`)) {
    const matchId = sub.slice(SEASONS_SUB.length + 1);
    return matchId ? { matchId } : {};
  }
  return null;
}

/** Kurzform einer Partie-Kennung (UUID) für Tabellen und Titel. */
export const shortMatchId = (matchId: string) => matchId.slice(0, 8);

export const seasonHref = (matchId: string) => routeHash('admin', `${SEASONS_SUB}/${matchId}`);

export function raceName(m: Messages, race: string): string {
  return Object.prototype.hasOwnProperty.call(m.races, race) ? m.races[race as keyof Messages['races']].name : race;
}
