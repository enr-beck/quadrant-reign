import type { SeasonRaceSummary, SeasonStanding } from '@quadrant-reign/game-core';
import { Emblem } from '../../../components/Emblem';
import { useI18n } from '../../../i18n/I18nContext';
import { raceName } from './shared';

export function StandingsTable({ standings }: { standings: readonly SeasonStanding[] }) {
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

export function RaceTable({ races }: { races: readonly SeasonRaceSummary[] }) {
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
          <th className="num">{t.avgResearchPoints}</th>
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
            <td className="num" data-label={t.avgResearchPoints}>
              {fmt(r.avgResearchPoints)}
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
