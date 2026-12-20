import { useEffect, useState } from 'react';
import type { PublicSeason } from '@quadrant-reign/game-core';
import { fetchSeasonsInfo, type SeasonsInfoOutcome } from '../game/seasonsInfo';
import { endedSeasons, HallOfFame } from './HallOfFame';
import { useI18n } from '../i18n/I18nContext';

/**
 * Öffentliche Season-Übersicht im Online-Bereich der Startseite (Phase 88): laufende Season des Servers
 * und beendete Seasons. Fragt den Server einmal über eine kurze eigene Verbindung ab, ohne Anmeldung.
 */
export function SeasonOverview({ serverUrl, title }: { serverUrl: string; /** Überschrift statt „Season-Übersicht“ (Phase 152: mit Weltnamen) */ title?: string }) {
  const { m, fmt, fmtDateTime } = useI18n();
  const t = m.newGame.seasons;
  const [info, setInfo] = useState<SeasonsInfoOutcome | null>(null);

  useEffect(() => {
    let active = true;
    setInfo(null);
    void fetchSeasonsInfo(serverUrl).then((result) => {
      if (active) setInfo(result);
    });
    return () => {
      active = false;
    };
  }, [serverUrl]);

  const time = (ms: number | null) => (ms === null ? t.unknown : fmtDateTime(new Date(ms).toISOString()));
  const tickLength = (seconds: number | null) =>
    seconds === null ? t.unknown : seconds >= 60 && seconds % 60 === 0 ? t.everyMinutes(fmt(seconds / 60)) : t.everySeconds(fmt(seconds));
  /** zuletzt gültige Tickdauer, bei einer Änderung während der Season markiert (Phase 100) */
  const tickText = (s: PublicSeason) => (s.tickChanged ? t.tickChanged(tickLength(s.tickSeconds)) : tickLength(s.tickSeconds));

  const current = (s: PublicSeason) => (
    <table className="data seasons-current">
      <thead>
        <tr>
          <th className="num">{t.players}</th>
          <th className="num">{t.empires}</th>
          <th className="num">{t.tick}</th>
          <th>{t.tickDuration}</th>
          <th>{t.started}</th>
          <th>{t.plannedEnd}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td className="num" data-label={t.players}>{fmt(s.humans)}</td>
          <td className="num" data-label={t.empires}>{fmt(s.empires)}</td>
          <td className="num" data-label={t.tick}>{fmt(s.tick)}</td>
          <td data-label={t.tickDuration}>{tickText(s)}</td>
          <td data-label={t.started}>{time(s.startedAt)}</td>
          <td data-label={t.plannedEnd}>
            {s.endedAt !== null ? t.endedOn(time(s.endedAt)) : s.plannedEndAt === null ? t.noPlannedEnd : time(s.plannedEndAt)}
          </td>
        </tr>
      </tbody>
    </table>
  );

  return (
    <section className="season-overview" aria-labelledby="season-overview-title">
      <h2 id="season-overview-title">{title ?? t.title}</h2>
      {info === null ? (
        <p className="dim" role="status">
          {t.loading}
        </p>
      ) : !info.ok ? (
        <p className="dim">{t.failed}</p>
      ) : (
        <>
          <h3>{t.current}</h3>
          {current(info.current)}
          {info.past.length > 0 && (
            <>
              <h3>{t.past}</h3>
              <table className="data seasons-past">
                <thead>
                  <tr>
                    <th>{t.started}</th>
                    <th>{t.ended}</th>
                    <th className="num">{t.players}</th>
                    <th className="num">{t.empires}</th>
                    <th>{t.tickDuration}</th>
                  </tr>
                </thead>
                <tbody>
                  {info.past.map((s, i) => (
                    <tr key={`${s.endedAt ?? 'x'}-${i}`}>
                      <td data-label={t.started}>{time(s.startedAt)}</td>
                      <td data-label={t.ended}>{time(s.endedAt)}</td>
                      <td className="num" data-label={t.players}>{fmt(s.humans)}</td>
                      <td className="num" data-label={t.empires}>{fmt(s.empires)}</td>
                      <td data-label={t.tickDuration}>{tickText(s)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {endedSeasons(info.current, info.past).length > 0 && <HallOfFame seasons={endedSeasons(info.current, info.past)} />}
        </>
      )}
    </section>
  );
}
