import { useState } from 'react';
import { getEmpireScoreDetails, type Empire } from '@quadrant-reign/game-core';
import { researchLevelText } from '../game/text';
import { useI18n } from '../i18n/I18nContext';

/**
 * Aufklappbare Aufschlüsselung der eigenen Punkte (0.107.0, Feedback #34): je Posten Anzahl × Punkte = Summe.
 * Alle Zahlen kommen aus `getEmpireScoreDetails`. Die Tabelle entsteht erst beim Aufklappen.
 */
export function ScoreBreakdown({ empire, points }: { empire: Empire; points: number }) {
  const { m, fmt } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <details className="hof-details score-details" onToggle={(ev) => setOpen(ev.currentTarget.open)}>
      <summary>{m.ranking.scoreDetails.title(fmt(points))}</summary>
      {open && <ScoreTables empire={empire} />}
    </details>
  );
}

function ScoreTables({ empire }: { empire: Empire }) {
  const i18n = useI18n();
  const { m, fmt, fmtDecimal } = i18n;
  const t = m.ranking.scoreDetails;
  const d = getEmpireScoreDetails(empire);
  const sum = (rows: readonly { points: number }[]) => rows.reduce((total, r) => total + r.points, 0);
  const groups = [
    { id: 'quadrants', points: d.quadrants.points, rows: [{ key: 'quadrants', name: t.quadrants, ...d.quadrants }] },
    { id: 'buildings', points: sum(d.buildings), rows: d.buildings.map((r) => ({ key: r.id, name: m.buildings[r.id], ...r })) },
    { id: 'ships', points: sum(d.ships), rows: d.ships.map((r) => ({ key: r.id, name: m.ships[r.id], ...r })) },
    { id: 'research', points: sum(d.research), rows: d.research.map((r) => ({ key: r.id, name: researchLevelText(i18n, r.id, r.level), points: r.points })) },
  ] as const;
  return (
    <>
      {groups.filter((g) => g.rows.length > 0).map((g) => (
        <table key={g.id} className="data score-table" data-group={g.id}>
          <caption>
            {t[g.id]}: {fmt(Math.round(g.points))}
          </caption>
          <thead>
            <tr>
              <th>{t.item}</th>
              <th className="num">{t.count}</th>
              <th className="num">{t.each}</th>
              <th className="num">{m.ranking.score}</th>
            </tr>
          </thead>
          <tbody>
            {g.rows.map((r) => (
              <tr key={r.key}>
                <td>{r.name}</td>
                <td className="num" data-label={t.count}>{'count' in r ? fmt(r.count) : '–'}</td>
                <td className="num" data-label={t.each}>{'each' in r ? fmtDecimal(r.each) : '–'}</td>
                <td className="num" data-label={m.ranking.score}>{fmtDecimal(r.points)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
      <p className="dim small">{t.note}</p>
    </>
  );
}
