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
