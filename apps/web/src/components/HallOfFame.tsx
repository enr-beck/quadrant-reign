import { useEffect, useState } from 'react';
import { getSeasonWinners, isRaceId, type PublicSeason, type PublicStanding } from '@quadrant-reign/game-core';
import { fetchSeasonsInfo } from '../game/seasonsInfo';
import { useI18n } from '../i18n/I18nContext';
import { Emblem } from './Emblem';

/** Beendete Seasons mit Endrangliste (Phase 104): die beendete laufende zuerst, dann das Archiv (neueste zuerst). */
export function endedSeasons(current: PublicSeason, past: readonly PublicSeason[]): PublicSeason[] {
  return [...(current.endedAt !== null ? [current] : []), ...past].filter((s) => s.standings.length > 0);
}

/**
 * Hall of Fame (Phase 104): je beendeter Season der Sieger (Platz 1, auch KI) und die komplette Endrangliste,
 * eingeklappt, damit die Seite bei vielen Imperien kurz bleibt.
 */
export function HallOfFame({ seasons, showTitle = true }: { seasons: readonly PublicSeason[]; showTitle?: boolean }) {
  const { m, fmt, fmtDateTime } = useI18n();
  const t = m.ranking.hallOfFame;
  const time = (ms: number | null) => (ms === null ? t.unknown : fmtDateTime(new Date(ms).toISOString()));
  const raceName = (race: string) => (isRaceId(race) ? m.races[race].name : race);
  const name = (s: PublicStanding) => (
    <>
      {s.emblem && <Emblem emblem={s.emblem} size={20} />} {s.name}
      {s.isAI && <span className="tag">{m.ranking.ai}</span>}
    </>
  );

  return (
    <section className="hall-of-fame" aria-label={t.title}>
      {showTitle && <h3>{t.title}</h3>}
      {seasons.length === 0 ? (
        <p className="dim">{t.empty}</p>
      ) : (
        seasons.map((season, i) => (
          <article key={`${season.endedAt ?? 'x'}-${i}`} className="hof-season">
            <h4>{t.season(time(season.startedAt), time(season.endedAt))}</h4>
            <ul className="hof-winners" aria-label={t.winners}>
              {getSeasonWinners(season.standings).map((s, w) => (
                <li key={`${s.name}-${w}`}>
                  <strong className="hof-winner">{t.winner}</strong> {name(s)}
                  <span className="dim"> · {raceName(s.race)} · {t.points(fmt(s.points))}</span>
                </li>
              ))}
            </ul>
            <details className="hof-details" open={i === 0 && !showTitle}>
              <summary>{t.final(fmt(season.standings.length))}</summary>
              <table className="data hof-standings">
                <thead>
                  <tr>
                    <th className="num">{m.ranking.rank}</th>
                    <th>{m.ranking.empire}</th>
                    <th>{m.ranking.race}</th>
                    <th className="num">{m.quadrantIntel.column}</th>
                    <th className="num">{m.ranking.score}</th>
                  </tr>
                </thead>
                <tbody>
                  {season.standings.map((s, row) => (
                    <tr key={`${s.name}-${row}`}>
                      <td className="num rank" data-label={m.ranking.rank}>{fmt(s.rank)}.</td>
                      <td data-label={m.ranking.empire}>{name(s)}</td>
                      <td data-label={m.ranking.race}>{raceName(s.race)}</td>
                      <td className="num" data-label={m.quadrantIntel.column}>{fmt(s.quadrants)}</td>
                      <td className="num" data-label={m.ranking.score}>{fmt(s.points)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </article>
        ))
      )}
    </section>
  );
}

/** Hall of Fame im Spiel (Rangliste, nur online): fragt die Season-Übersicht über eine kurze eigene Verbindung ab. */
export function OnlineHallOfFame({ serverUrl, refreshKey }: { serverUrl: string; refreshKey: number | null }) {
  const { m } = useI18n();
  const [seasons, setSeasons] = useState<PublicSeason[] | null | 'failed'>(null);
  useEffect(() => {
    let active = true;
    void fetchSeasonsInfo(serverUrl).then((info) => {
      if (active) setSeasons(info.ok ? endedSeasons(info.current, info.past) : 'failed');
    });
    return () => {
      active = false;
    };
    // erneut laden, wenn die laufende Season endet
  }, [serverUrl, refreshKey]);
  if (seasons === null) return <p className="dim" role="status">{m.ranking.hallOfFame.loading}</p>;
  if (seasons === 'failed') return <p className="dim">{m.ranking.hallOfFame.failed}</p>;
  return <HallOfFame seasons={seasons} showTitle={false} />;
}
