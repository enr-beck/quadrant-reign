import { Panel } from '../../components/ui';
import type { GameApi } from '../../game/useGame';
import { useI18n } from '../../i18n/I18nContext';

/**
 * Statistik der Angriffe und Spionage (Phase 56). Eigene Angriffe und Missionen zählen beim Start, das Ergebnis bei der
 * Ankunft; Spionage gegen den Spieler nur, soweit er sie bemerkt (gleiche Sicht wie die Berichte).
 */
export function StatisticsPanel({ game }: { game: GameApi }) {
  const { m, fmt } = useI18n();
  const t = m.reports.stats;
  const s = game.view.self.stats;
  const rows = [
    { key: 'ownAttacks', label: t.ownAttacks, total: s.attacks, good: s.attacksWon, bad: s.attacksLost },
    { key: 'attacksOnYou', label: t.attacksOnYou, total: s.defensesWon + s.defensesLost, good: s.defensesWon, bad: s.defensesLost },
    { key: 'ownSpy', label: t.ownSpy, total: s.spyMissions, good: s.spySucceeded, bad: s.spyFailed },
    { key: 'spyOnYou', label: t.spyOnYou, total: s.spyRepelled + s.spySuffered, good: s.spyRepelled, bad: s.spySuffered },
  ];
  return (
    <Panel title={t.title}>
      <table className="data statistics">
        <thead>
          <tr>
            <th>{t.category}</th>
            <th className="num">{t.total}</th>
            <th className="num">{t.good}</th>
            <th className="num">{t.bad}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td data-label={t.category}>{row.label}</td>
              <td className="num" data-label={t.total}>{fmt(row.total)}</td>
              <td className="num good" data-label={t.good}>{fmt(row.good)}</td>
              <td className="num bad" data-label={t.bad}>{fmt(row.bad)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="dim small">{t.note}</p>
    </Panel>
  );
}
