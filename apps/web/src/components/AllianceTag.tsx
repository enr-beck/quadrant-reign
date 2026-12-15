import { getAllianceRanking, getRankingPoints, type EmpireId, type PlayerView } from '@quadrant-reign/game-core';
import { useI18n } from '../i18n/I18nContext';
import { ValueTip } from './ui';

/**
 * Kürzel der Allianz am Namen eines Imperiums (Phase 91). Seit 0.97.1 ein Knopf, der die Allianz-Info öffnet:
 * Name, Gründer, Platz in der Allianz-Rangliste und Mitglieder mit Punkten (alles aus der Spielersicht).
 */
export function AllianceTag({ view, empireId }: { view: PlayerView; empireId: EmpireId }) {
  const { m, fmt } = useI18n();
  const t = m.alliance;
  const allianceId = view.empires[empireId]?.allianceId;
  const alliance = allianceId === undefined ? undefined : view.alliances.find((a) => a.id === allianceId);
  if (!alliance) return null;
  const ranking = getAllianceRanking(view.alliances, view.empires);
  const entry = ranking.find((r) => r.alliance.id === alliance.id);
  const nameOf = (id: EmpireId) => view.empires[id]?.name ?? id;
  const members = alliance.members
    .filter((id) => view.empires[id] !== undefined)
    .map((id) => ({ id, points: getRankingPoints(view.empires[id]!.score) }))
    .sort((a, b) => b.points - a.points);
  const tip = (
    <>
      <strong className="line">{t.label(alliance.name, alliance.tag)}</strong>
      {alliance.description && <span className="line alliance-description">{alliance.description}</span>}
      <span className="line">{t.infoFounder(nameOf(alliance.founderId))}</span>
      {entry && <span className="line">{t.infoRank(fmt(entry.rank), fmt(ranking.length), fmt(entry.points))}</span>}
      <span className="line">{t.infoMembers(fmt(members.length))}</span>
      <ul className="alliance-info-members">
        {members.map((member) => (
          <li key={member.id}>{t.infoMember(nameOf(member.id), fmt(member.points))}</li>
        ))}
      </ul>
    </>
  );
  return (
    <span className="tag alliance-tag">
      <ValueTip label={t.infoLabel(t.label(alliance.name, alliance.tag))} tip={tip}>
        [{alliance.tag}]
      </ValueTip>
    </span>
  );
}
