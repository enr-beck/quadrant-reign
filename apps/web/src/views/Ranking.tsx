import { areAllied, getAllianceRanking, getEmpireScoreParts, getRanking, isNewbieProtected, type Empire } from '@quadrant-reign/game-core';
import { AdminTag } from '../components/AdminTag';
import { AllianceTag } from '../components/AllianceTag';
import { Emblem } from '../components/Emblem';
import { EmpireTreemap } from '../components/EmpireTreemap';
import { OnlineHallOfFame } from '../components/HallOfFame';
import { QuadrantCell, QuadrantHeader } from '../components/QuadrantCell';
import { RaceLabel } from '../components/RaceEmblem';
import { ScoreBreakdown } from '../components/ScoreBreakdown';
import { rankingRowClass } from '../components/rankingRow';
import { SiegeBadge, siegeNameClass } from '../components/SiegeBadge';
import { DormantTag } from '../components/DormantTag';
import { Num, Panel, ValueTip } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';

/** Rangliste aller Imperien nach Punkten; das eigene und die der eigenen Allianz sind hervorgehoben. */
export function Ranking({ game }: { game: GameApi }) {
  const { m, fmt } = useI18n();
  const t = m.ranking;
  const { view } = game;
  const ranking = getRanking(view.empires);
  const own = ranking.find((r) => r.empire.id === view.playerId);
  // Nach dem Ende der Season (Phase 90) ist die eingefrorene Rangliste der Endstand (Phase 104)
  const endedAt = game.online?.season.endedAt ?? null;

  return (
    <div className="grid">
      <Panel help="formulas"
        title={endedAt !== null ? t.finalTitle : t.title}
        aside={own && <span className="dim">{t.ownRank(fmt(own.rank), fmt(ranking.length))}</span>}
      >
        {endedAt !== null && <p className="season-final-note">{t.finalNote}</p>}
        <EmpireTreemap ranking={ranking} playerId={view.playerId} />
        {own && <ScoreBreakdown empire={view.self} points={own.points} />}
        <table className="data ranking">
          <thead>
            <tr>
              <th className="num">{t.rank}</th>
              <th>{t.empire}</th>
              <th>{t.race}</th>
              <QuadrantHeader />
              <th className="num">{t.score}</th>
              <th className="num">{t.behind}</th>
              <th>{t.status}</th>
            </tr>
          </thead>
          <tbody>
            {ranking.map(({ rank, empire: e, points, behind }) => {
              const isOwn = e.id === view.playerId;
              const isAlly = !isOwn && areAllied(view, view.playerId, e.id);
              return (
                <tr key={e.id} className={rankingRowClass(isOwn, isAlly)} aria-current={isOwn ? 'true' : undefined}>
                  <td className="num rank">{fmt(rank)}.</td>
                  <td>
                    <Emblem emblem={e.emblem} size={24} /> <span className={siegeNameClass(e.siege)}>{e.name}</span>
                    {isOwn && <span className="tag">{t.you}</span>}
                    {isAlly && <span className="tag">{t.ally}</span>}
                    {e.isAI && <span className="tag">{t.ai}</span>}
                    <AllianceTag view={game.view} empireId={e.id} />
                    <AdminTag game={game} empireId={e.id} />
                    {/* Angriffs-Status seit 0.81.1 als Etikett am Namen, nur wenn eingeschränkt (gelb/rot) */}
                    {e.siege !== 'white' && <> <SiegeBadge status={e.siege} labelled /></>}
                    {e.dormant && <DormantTag />}
                  </td>
                  <td data-label={t.race}><RaceLabel race={e.race} /></td>
                  <QuadrantCell quadrants={e.quadrants} />
                  <td className="num" data-label={t.score}>{isOwn ? <OwnScore empire={view.self} points={points} /> : <Num value={points} />}</td>
                  <td className="num dim" data-label={t.behind}>{behind > 0 ? <>−<Num value={behind} /></> : '–'}</td>
                  <td className="dim" data-label={t.status}>{isNewbieProtected(view, e) ? t.protectedUntil(fmt(e.protectedUntilTick)) : ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="dim small">{t.note}</p>
      </Panel>
      <AllianceRanking game={game} />
      {game.online && (
        <Panel title={t.hallOfFame.title} wide>
          <OnlineHallOfFame serverUrl={game.online.serverUrl} refreshKey={endedAt} />
          <p className="dim small">{t.hallOfFame.note}</p>
        </Panel>
      )}
    </div>
  );
}

/**
 * Allianz-Rangliste (Phase 117): Punkte und Quadranten aller Mitglieder summiert, die eigene Allianz hervorgehoben.
 * Nur, wenn es Allianzen gibt oder online gespielt wird (im Einzelspiel gibt es keine).
 */
function AllianceRanking({ game }: { game: GameApi }) {
  const { m, fmt } = useI18n();
  const t = m.ranking;
  const a = t.alliances;
  const { view } = game;
  const ranking = getAllianceRanking(view.alliances, view.empires);
  if (ranking.length === 0 && !game.online) return null;
  const own = ranking.find((r) => r.alliance.members.includes(view.playerId));

  return (
    <Panel title={a.title} aside={own && <span className="dim">{a.ownRank(fmt(own.rank), fmt(ranking.length))}</span>}>
      {ranking.length === 0 ? (
        <p className="dim">{a.empty}</p>
      ) : (
        <>
          <table className="data ranking alliance-ranking">
            <thead>
              <tr>
                <th className="num">{t.rank}</th>
                <th>{a.alliance}</th>
                <th className="num">{a.members}</th>
                <QuadrantHeader />
                <th className="num">{t.score}</th>
                <th className="num">{t.behind}</th>
              </tr>
            </thead>
            <tbody>
              {ranking.map(({ rank, alliance, points, quadrants, members, behind, ai }) => {
                const isOwn = alliance === own?.alliance;
                const names = alliance.members.map((id) => view.empires[id]?.name).filter((n) => n !== undefined).join(', ');
                return (
                  <tr key={alliance.id} className={isOwn ? 'highlight' : undefined} aria-current={isOwn ? 'true' : undefined}>
                    <td className="num rank">{fmt(rank)}.</td>
                    <td>
                      {alliance.name} <span className="tag alliance-tag">[{alliance.tag}]</span>
                      {isOwn && <span className="tag">{a.yours}</span>}
                      {ai && <span className="tag">{t.ai}</span>}
                    </td>
                    <td className="num" data-label={a.members} title={names}>{fmt(members)}</td>
                    <QuadrantCell quadrants={quadrants} />
                    <td className="num" data-label={t.score}><Num value={points} /></td>
                    <td className="num dim" data-label={t.behind}>{behind > 0 ? <>−<Num value={behind} /></> : '–'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="dim small">{a.note}</p>
        </>
      )}
    </Panel>
  );
}

/** Eigene Punkte mit Aufteilung nach Quadranten, Einrichtungen, Schiffen und Forschung (0.90.0); fremde nur als Summe. */
function OwnScore({ empire, points }: { empire: Empire; points: number }) {
  const { m, fmt, fmtShort } = useI18n();
  const t = m.ranking.scoreTip;
  const full = fmt(points);
  const short = fmtShort(points);
  const parts = getEmpireScoreParts(empire);
  const n = (value: number) => fmt(Math.round(value));
  return (
    <ValueTip
      marked
      label={t.label(fmt(points))}
      tip={
        <>
          {short !== full && <span className="line">{m.common.exactNumber(full)}</span>}
          <span className="line">{t.quadrants(n(parts.quadrants))}</span>
          <span className="line">{t.buildings(n(parts.buildings))}</span>
          <span className="line">{t.ships(n(parts.ships))}</span>
          <span className="line">{t.research(n(parts.research))}</span>
          <span className="line dim">{t.formula}</span>
        </>
      }
    >
      {short}
    </ValueTip>
  );
}
