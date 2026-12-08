import type { QuadrantKnowledge } from '../game/intel';
import { useI18n } from '../i18n/I18nContext';

/**
 * Tabellenzelle mit der Quadrantenzahl eines Imperiums: die eigene genau, fremde nur aus dem letzten
 * Aufklärungsbericht (mit Alter), sonst „?“.
 */
export function QuadrantCell({ known }: { known: QuadrantKnowledge }) {
  const { m, fmt } = useI18n();
  const t = m.quadrantIntel;
  if (known.kind === 'own') {
    return (
      <td className="num quadrant-intel" data-label={t.column}>
        {fmt(known.quadrants)}
      </td>
    );
  }
  if (known.kind === 'unknown') {
    return (
      <td className="num quadrant-intel dim" data-label={t.column} title={t.unknownTitle}>
        {t.unknown}
      </td>
    );
  }
  return (
    <td className="num quadrant-intel" data-label={t.column} title={t.spiedTitle(fmt(known.tick))}>
      {t.spied(fmt(known.quadrants))}
      <span className="dim small quadrant-age">{known.age === 0 ? t.current : t.age(fmt(known.age))}</span>
    </td>
  );
}
