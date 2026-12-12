import { useEffect } from 'react';
import { Panel } from '../../../components/ui';
import type { AdminApi } from '../../../game/useGame';
import { useRequest } from '../../../game/useRequest';
import { useI18n } from '../../../i18n/I18nContext';
import { routeHash } from '../../../route';
import { SeasonHistory } from './SeasonHistory';
import { SEASONS_SUB, shortMatchId } from './shared';
import { RaceTable, StandingsTable } from './SeasonTables';

export function SeasonDetailView({ admin, matchId }: { admin: AdminApi; matchId: string }) {
  const { m, fmt, fmtDateTime } = useI18n();
  const t = m.adminSeasons;
  const { detail, queryDetail } = admin.seasons;
  const { run, requestId } = useRequest(queryDetail, detail);
  useEffect(() => {
    run(matchId);
  }, [matchId, run]);
  // vor der ersten Anfrage (erstes Rendern) genügt eine Antwort zu derselben Season
  const loaded = detail !== null && detail.matchId === matchId && (requestId === null || detail.requestId === requestId);

  const back = (
    <p>
      <a href={routeHash('admin', SEASONS_SUB)}>← {t.back}</a>
    </p>
  );
  if (!loaded) {
    return (
      <div className="grid">
        <Panel title={t.detailTitle(shortMatchId(matchId))} wide>
          {back}
          <p className="dim">{t.loading}</p>
        </Panel>
      </div>
    );
  }
  const s = detail.season;
  return (
    <div className="grid">
      <Panel title={t.detailTitle(shortMatchId(matchId))} wide>
        {back}
        {detail.live && <p className="dim">{t.liveNote}</p>}
        {!detail.live && !s && <p className="notice">{t.unknown}</p>}
        {s && (
          <table className="kv season-current">
            <tbody>
              <tr>
                <th>{t.matchId}</th>
                <td>
                  <code>{s.matchId}</code>
                </td>
              </tr>
              <tr>
                <th>{t.status}</th>
                <td>{s.endedAt !== null ? `${t.ended} · ${fmtDateTime(new Date(s.endedAt).toISOString())}` : `${t.interim} · ${fmtDateTime(new Date(s.archivedAt).toISOString())}`}</td>
              </tr>
              <tr>
                <th>{t.tick}</th>
                <td>{fmt(s.tick)}</td>
              </tr>
              {s.tickSeconds !== null && (
                <tr>
                  <th>{t.tickSeconds}</th>
                  <td>{s.tickChanged ? t.tickChanged(t.seconds(fmt(s.tickSeconds))) : t.seconds(fmt(s.tickSeconds))}</td>
                </tr>
              )}
              <tr>
                <th>{t.version}</th>
                <td>{s.version}</td>
              </tr>
              <tr>
                <th>{t.empires}</th>
                <td>{t.empiresValue(fmt(s.empires), fmt(s.humans))}</td>
              </tr>
            </tbody>
          </table>
        )}
      </Panel>
      {detail.standings.length > 0 && (
        <>
          <SeasonHistory series={detail.series} />
          <Panel title={t.racesTitle} wide>
            <p className="dim">{t.racesIntro}</p>
            <RaceTable races={detail.races} />
          </Panel>
          <Panel title={t.standingsTitle} wide>
            <StandingsTable standings={detail.standings} />
          </Panel>
        </>
      )}
    </div>
  );
}
