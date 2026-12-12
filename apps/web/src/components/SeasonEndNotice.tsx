import { useEffect, useState } from 'react';
import type { SeasonSchedule } from '@quadrant-reign/game-core';
import type { Messages } from '../i18n/de';
import { useI18n } from '../i18n/I18nContext';
import { routeHash } from '../route';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Restzeit grob in der größten sinnvollen Einheit: ab 2 Tagen in Tagen, ab 2 Stunden in Stunden, sonst in Minuten. */
export function remainingText(t: Messages['seasonEnd'], ms: number): string {
  if (ms <= 0) return t.soon;
  if (ms >= 2 * DAY_MS) return t.inDays(Math.floor(ms / DAY_MS));
  if (ms >= 2 * HOUR_MS) return t.inHours(Math.floor(ms / HOUR_MS));
  return t.inMinutes(Math.max(1, Math.ceil(ms / MINUTE_MS)));
}

/**
 * Hinweis über dem offenen Reiter (Phase 90): angekündigtes Ende der Season mit Restzeit bzw. nach dem Ende,
 * dass die Welt eingefroren ist. Nur im Onlinespiel, solange ein Ende angekündigt oder erreicht ist.
 */
export function SeasonEndNotice({ season, rankingOpen }: { season: SeasonSchedule; rankingOpen: boolean }) {
  const { m, fmtDateTime } = useI18n();
  const t = m.seasonEnd;
  const [now, setNow] = useState(() => Date.now());
  const running = season.endedAt === null && season.endsAt !== null;
  useEffect(() => {
    if (!running) return;
    const handle = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(handle);
  }, [running]);

  if (season.endedAt === null && season.endsAt === null) return null;
  const date = (ms: number) => fmtDateTime(new Date(ms).toISOString());
  const text = season.endedAt !== null ? t.ended(date(season.endedAt)) : t.announced(date(season.endsAt!), remainingText(t, season.endsAt! - now));
  return (
    <p className={season.endedAt !== null ? 'season-end-notice ended' : 'season-end-notice'} role="status" data-testid="season-end-notice">
      {text}
      {!rankingOpen && (
        <>
          {' '}
          <a href={routeHash('ranking')}>{t.rankingLink}</a>
        </>
      )}
    </p>
  );
}
