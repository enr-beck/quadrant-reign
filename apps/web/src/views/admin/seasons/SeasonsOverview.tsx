import { useEffect, useState } from 'react';
import type { SeasonSchedule, SeasonSummary } from '@quadrant-reign/game-core';
import { Panel } from '../../../components/ui';
import type { AdminApi } from '../../../game/useGame';
import { useRequest } from '../../../game/useRequest';
import { useI18n } from '../../../i18n/I18nContext';
import { NewSeasonForm, SeasonEndForm, WorldOpeningForm } from './SeasonEndForm';
import { seasonHref, shortMatchId } from './shared';

export function SeasonsOverview({ admin, season }: { admin: AdminApi; season: SeasonSchedule }) {
  const { m, fmt, fmtDateTime } = useI18n();
  const t = m.adminSeasons;
  const { overview, archived, queryOverview, archive } = admin.seasons;
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const date = (at: number) => fmtDateTime(new Date(at).toISOString());

  useEffect(() => {
    queryOverview();
  }, [queryOverview]);

  const archiveRequest = useRequest(archive, archived, (answer) => {
    setNotice(answer.season ? { ok: true, text: t.archived(fmt(answer.season.tick)) } : { ok: false, text: t.archiveFailed });
    queryOverview();
  });
  const archiving = archiveRequest.pending;

  const onArchive = () => {
    archiveRequest.run();
    setNotice(null);
  };

  if (!overview) {
    return (
      <div className="grid">
        <Panel title={t.currentTitle} wide>
          <p className="dim">{t.loading}</p>
        </Panel>
      </div>
    );
  }
  const c = overview.current;
  return (
    <div className="grid">
      <Panel title={t.currentTitle} wide>
        <p className="dim">{t.intro}</p>
        <table className="kv season-current">
          <tbody>
            <tr>
              <th>{t.matchId}</th>
              <td>
                <code>{c.matchId}</code>
              </td>
            </tr>
            <tr>
              <th>{t.tick}</th>
              <td>{fmt(c.tick)}</td>
            </tr>
            <tr>
              <th>{t.tickSeconds}</th>
              <td>{c.tickChanged ? t.tickChanged(t.seconds(fmt(c.tickSeconds))) : t.seconds(fmt(c.tickSeconds))}</td>
            </tr>
            <tr>
              <th>{t.version}</th>
              <td>{c.version}</td>
            </tr>
            <tr>
              <th>{t.empires}</th>
              <td>{t.empiresValue(fmt(c.empires), fmt(c.humans))}</td>
            </tr>
            <tr>
              <th>{t.samples}</th>
              <td>{c.lastSampleTick === null ? t.noSamples : t.samplesValue(fmt(c.samples), fmt(c.lastSampleTick))}</td>
            </tr>
            <tr>
              <th>{t.lastArchive}</th>
              <td>{c.archivedAt === null ? t.never : date(c.archivedAt)}</td>
            </tr>
            <tr>
              <th>{t.end}</th>
              <td data-testid="season-end-value">
                {season.endedAt !== null ? t.endedOn(date(season.endedAt)) : season.endsAt !== null ? date(season.endsAt) : t.noEnd}
              </td>
            </tr>
          </tbody>
        </table>
        {!overview.available && <p className="notice">{t.unavailable}</p>}
        <div className="admin-actions">
          {overview.available && (
            <button className="primary" disabled={archiving} onClick={onArchive}>
              {archiving ? t.archiving : t.archive}
            </button>
          )}
          <a className="button" href={seasonHref(c.matchId)}>
            {t.showDetails}
          </a>
        </div>
        {notice && (
          <p className={notice.ok ? 'good' : 'notice'} role="status">
            {notice.text}
          </p>
        )}
      </Panel>
      {season.endedAt === null && (
        <Panel title={t.openingTitle} wide>
          {/* Phase 166: auf einer Welt mit laufender Season lehnt der Server eine Eröffnung ab */}
          {season.opensAt === undefined && c.tick > 0 ? <p className="dim">{t.openingErrors.WORLD_OPENING_RUNNING}</p> : <WorldOpeningForm admin={admin} season={season} />}
        </Panel>
      )}
      <Panel title={t.endTitle} wide>
        <SeasonEndForm admin={admin} season={season} />
        <NewSeasonForm admin={admin} season={season} />
      </Panel>
      {overview.available && (
        <Panel title={t.listTitle} wide>
          <SeasonList seasons={overview.seasons} currentMatchId={c.matchId} />
        </Panel>
      )}
    </div>
  );
}

function SeasonList({ seasons, currentMatchId }: { seasons: readonly SeasonSummary[]; currentMatchId: string }) {
  const { m, fmt, fmtDateTime } = useI18n();
  const t = m.adminSeasons;
  if (seasons.length === 0) return <p className="dim">{t.empty}</p>;
  return (
    <table className="data season-list">
      <thead>
        <tr>
          <th>{t.matchId}</th>
          <th>{t.status}</th>
          <th className="num">{t.tick}</th>
          <th className="num">{t.empires}</th>
          <th>{t.version}</th>
          <th>{t.archivedAt}</th>
        </tr>
      </thead>
      <tbody>
        {seasons.map((s) => (
          <tr key={s.matchId}>
            <td data-label={t.matchId}>
              <a href={seasonHref(s.matchId)}>
                <code>{shortMatchId(s.matchId)}</code>
              </a>
            </td>
            <td data-label={t.status}>
              {s.endedAt !== null ? t.ended : t.interim}
              {s.matchId === currentMatchId && <span className="dim"> · {t.running}</span>}
            </td>
            <td className="num" data-label={t.tick}>
              {fmt(s.tick)}
            </td>
            <td className="num" data-label={t.empires}>
              {t.empiresValue(fmt(s.empires), fmt(s.humans))}
            </td>
            <td data-label={t.version}>{s.version}</td>
            <td data-label={t.archivedAt}>{fmtDateTime(new Date(s.endedAt ?? s.archivedAt).toISOString())}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
