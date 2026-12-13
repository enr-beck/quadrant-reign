import { useI18n } from '../i18n/I18nContext';

/** Tabellenzelle mit der Quadrantenzahl eines Imperiums (öffentlich seit Phase 81, vorher nur aus der Aufklärung). */
export function QuadrantCell({ quadrants }: { quadrants: number }) {
  const { m, fmt } = useI18n();
  return (
    <td className="num" data-label={m.quadrantIntel.column}>
      {fmt(quadrants)}
    </td>
  );
}

/**
 * Spaltenkopf „Q“ für Quadranten (0.90.0): spart Platz in Tabellen mit vielen Zahlenspalten.
 * Der volle Name steht im Tooltip und als zugänglicher Name; die Kartenansicht nutzt ihn per data-label.
 */
export function QuadrantHeader() {
  const { m } = useI18n();
  const full = m.quadrantIntel.column;
  return (
    <th className="num" aria-label={full}>
      <abbr title={full}>{m.common.quadrantsShort}</abbr>
    </th>
  );
}
