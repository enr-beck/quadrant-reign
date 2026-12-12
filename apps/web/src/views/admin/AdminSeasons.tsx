import { useEffect, useId, useState } from 'react';
import type { SeasonRaceSummary, SeasonSchedule, SeasonSeries, SeasonStanding, SeasonSummary } from '@quadrant-reign/game-core';
import { Emblem } from '../../components/Emblem';
import { LineChart } from '../../components/LineChart';
import { Panel } from '../../components/ui';
import type { AdminApi } from '../../game/useGame';
import { codeText } from '../../game/text';
import { useRequest } from '../../game/useRequest';
import type { Messages } from '../../i18n/de';
import { useI18n } from '../../i18n/I18nContext';
import { routeHash } from '../../route';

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

const seasonHref = (matchId: string) => routeHash('admin', `${SEASONS_SUB}/${matchId}`);

function raceName(m: Messages, race: string): string {
  return Object.prototype.hasOwnProperty.call(m.races, race) ? m.races[race as keyof Messages['races']].name : race;
}

/** Season-Bereich der Admin-Ansicht: Übersicht mit Archiv oder Details einer Season. */
export function AdminSeasons({ admin, season, matchId }: { admin: AdminApi; season: SeasonSchedule; matchId?: string }) {
  return matchId ? <SeasonDetailView key={matchId} admin={admin} matchId={matchId} /> : <SeasonsOverview admin={admin} season={season} />;
}

/** Zeitpunkt (ms) als Wert eines `datetime-local`-Felds in der Ortszeit des Browsers: "2027-03-01T18:00". */
export function toLocalInput(ms: number): string {
  const d = new Date(ms);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** Ende der Season ankündigen, verschieben oder aufheben (Phase 90). Prüfung und Grenzen macht der Server. */
function SeasonEndForm({ admin, season }: { admin: AdminApi; season: SeasonSchedule }) {
  const i18n = useI18n();
  const { m, fmtDateTime } = i18n;
  const t = m.adminSeasons;
  const [value, setValue] = useState(() => (season.endsAt !== null ? toLocalInput(season.endsAt) : ''));
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const request = useRequest(admin.seasons.scheduleEnd, admin.lastResult, (answer) =>
    setNotice(answer.result.ok ? { ok: true, text: t.endSaved } : { ok: false, text: t.endErrors[answer.result.reason] ?? codeText(i18n, answer.result.reason) }),
  );
  const date = (at: number) => fmtDateTime(new Date(at).toISOString());
  const inputId = useId();

  if (season.endedAt !== null) return <p className="notice">{t.endReached(date(season.endedAt))}</p>;
  const parsed = value ? new Date(value).getTime() : Number.NaN;
  const submit = (endsAt: number | null) => {
    setNotice(null);
    request.run(endsAt);
  };
  return (
    <form
      className="season-end-form"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (Number.isFinite(parsed)) submit(parsed);
      }}
    >
      <p className="dim">{t.endIntro}</p>
      <div className="field">
        <label htmlFor={inputId}>{t.endLabel}</label>
        <input id={inputId} type="datetime-local" value={value} onChange={(ev) => setValue(ev.target.value)} />
      </div>
      <div className="admin-actions">
        <button className="primary" type="submit" disabled={request.pending || !Number.isFinite(parsed)}>
          {season.endsAt === null ? t.endSet : t.endChange}
        </button>
        {season.endsAt !== null && (
          <button type="button" disabled={request.pending} onClick={() => submit(null)}>
            {t.endClear}
          </button>
        )}
      </div>
      {notice && (
        <p className={notice.ok ? 'good' : 'notice'} role="status">
          {notice.text}
        </p>
      )}
    </form>
  );
}

function SeasonsOverview({ admin, season }: { admin: AdminApi; season: SeasonSchedule }) {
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
              <td>{t.seconds(fmt(c.tickSeconds))}</td>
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
      <Panel title={t.endTitle} wide>
        <SeasonEndForm admin={admin} season={season} />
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

function SeasonDetailView({ admin, matchId }: { admin: AdminApi; matchId: string }) {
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
                  <td>{t.seconds(fmt(s.tickSeconds))}</td>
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

function StandingsTable({ standings }: { standings: readonly SeasonStanding[] }) {
  const { m, fmt } = useI18n();
  const t = m.adminSeasons;
  return (
    <table className="data season-standings">
      <thead>
        <tr>
          <th className="num">{t.rank}</th>
          <th>{t.name}</th>
          <th>{t.race}</th>
          <th>{t.kind}</th>
          <th className="num">{t.points}</th>
          <th className="num">{t.quadrantPoints}</th>
          <th className="num">{t.buildingPoints}</th>
          <th className="num">{t.shipPoints}</th>
          <th className="num">{t.researchPoints}</th>
          <th className="num">{t.quadrants}</th>
          <th className="num">{t.research}</th>
        </tr>
      </thead>
      <tbody>
        {standings.map((s) => (
          <tr key={s.empireId}>
            <td className="num" data-label={t.rank}>
              {fmt(s.rank)}
            </td>
            <td data-label={t.name}>
              {s.emblem && <Emblem emblem={s.emblem} size={20} />} {s.name}
            </td>
            <td data-label={t.race}>{raceName(m, s.race)}</td>
            <td data-label={t.kind}>{s.isAI ? t.ai : t.human}</td>
            <td className="num" data-label={t.points}>
              {fmt(s.points)}
            </td>
            <td className="num" data-label={t.quadrantPoints}>
              {fmt(s.quadrantPoints)}
            </td>
            <td className="num" data-label={t.buildingPoints}>
              {fmt(s.buildingPoints)}
            </td>
            <td className="num" data-label={t.shipPoints}>
              {fmt(s.shipPoints)}
            </td>
            <td className="num" data-label={t.researchPoints}>
              {fmt(s.researchPoints)}
            </td>
            <td className="num" data-label={t.quadrants}>
              {fmt(s.quadrants)}
            </td>
            <td className="num" data-label={t.research}>
              {fmt(s.researchLevels)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RaceTable({ races }: { races: readonly SeasonRaceSummary[] }) {
  const { m, fmt } = useI18n();
  const t = m.adminSeasons;
  return (
    <table className="data season-races">
      <thead>
        <tr>
          <th>{t.race}</th>
          <th>{t.kind}</th>
          <th className="num">{t.count}</th>
          <th className="num">{t.avgRank}</th>
          <th className="num">{t.bestRank}</th>
          <th className="num">{t.avgPoints}</th>
          <th className="num">{t.avgQuadrantPoints}</th>
          <th className="num">{t.avgBuildingPoints}</th>
          <th className="num">{t.avgShipPoints}</th>
          <th className="num">{t.attacks}</th>
          <th className="num">{t.defenses}</th>
        </tr>
      </thead>
      <tbody>
        {races.map((r) => (
          <tr key={`${r.race}|${r.isAI ? 1 : 0}`}>
            <td data-label={t.race}>{raceName(m, r.race)}</td>
            <td data-label={t.kind}>{r.isAI ? t.ai : t.human}</td>
            <td className="num" data-label={t.count}>
              {fmt(r.count)}
            </td>
            <td className="num" data-label={t.avgRank}>
              {fmt(r.avgRank)}
            </td>
            <td className="num" data-label={t.bestRank}>
              {fmt(r.bestRank)}
            </td>
            <td className="num" data-label={t.avgPoints}>
              {fmt(r.avgPoints)}
            </td>
            <td className="num" data-label={t.avgQuadrantPoints}>
              {fmt(r.avgQuadrantPoints)}
            </td>
            <td className="num" data-label={t.avgBuildingPoints}>
              {fmt(r.avgBuildingPoints)}
            </td>
            <td className="num" data-label={t.avgShipPoints}>
              {fmt(r.avgShipPoints)}
            </td>
            <td className="num" data-label={t.attacks}>
              {t.wonLost(fmt(r.attacksWon), fmt(r.attacksLost))}
            </td>
            <td className="num" data-label={t.defenses}>
              {t.wonLost(fmt(r.defensesWon), fmt(r.defensesLost))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type Metric = 'points' | 'rank';
const METRICS: readonly Metric[] = ['points', 'rank'];

/** Verlauf eines der besten Imperien (Auswahl) als Punkte oder Platz. */
function SeasonHistory({ series }: { series: readonly SeasonSeries[] }) {
  const { m, fmt } = useI18n();
  const t = m.adminSeasons;
  const id = useId();
  const [empireId, setEmpireId] = useState(series[0]?.empireId ?? '');
  const [metric, setMetric] = useState<Metric>('points');
  const selected = series.find((s) => s.empireId === empireId) ?? series[0];
  const samples = selected?.samples ?? [];
  const values = samples.map((p) => p[metric]);
  const ticks = samples.map((p) => p.tick);
  const format = (v: number) => fmt(Math.round(v));
  return (
    <Panel
      title={t.historyTitle}
      wide
      aside={
        <span className="filters metric-switch" role="group" aria-label={t.metricLabel}>
          {METRICS.map((mt) => (
            <button key={mt} className={mt === metric ? 'active' : undefined} aria-pressed={mt === metric} onClick={() => setMetric(mt)}>
              {t.metrics[mt]}
            </button>
          ))}
        </span>
      }
    >
      {series.length > 0 && (
        <div className="field season-empire">
          <label htmlFor={id}>
            <span>{t.historyEmpire}</span>
          </label>
          <select id={id} value={selected?.empireId ?? ''} onChange={(ev) => setEmpireId(ev.target.value)}>
            {series.map((s) => (
              <option key={s.empireId} value={s.empireId}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {selected && values.length >= 2 ? (
        <LineChart
          className="season-chart"
          values={values}
          sampleTicks={ticks}
          lastTick={ticks[ticks.length - 1]!}
          format={format}
          caption={t.historyCaption(selected.name, fmt(values.length))}
          summary={t.historySummary(selected.name, t.metrics[metric], fmt(ticks[0]!), fmt(ticks[ticks.length - 1]!), format(values[0]!), format(values[values.length - 1]!))}
          valueHeader={t.metrics[metric]}
          invert={metric === 'rank'}
          scale={metric === 'rank' ? { integer: true, floor: 1 } : { integer: true, floor: 0 }}
        />
      ) : (
        <p className="dim">{t.noHistory}</p>
      )}
    </Panel>
  );
}
