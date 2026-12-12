import { SIEGE_LOSS_FACTOR, SIEGE_WINDOW_TICKS, type SiegeStatus } from '@quadrant-reign/game-core';
import { useI18n } from '../i18n/I18nContext';

/** Angriffs-Status als farbiges Etikett; der Tooltip erklärt die Wirkung (Galaxie und Rangliste). */
export function SiegeBadge({ status }: { status: SiegeStatus }) {
  const { m, fmt, fmtPct } = useI18n();
  const t = m.galaxy;
  const window = fmt(SIEGE_WINDOW_TICKS);
  const title = status === 'white' ? t.siegeTitles.white(window) : t.siegeTitles[status](window, fmtPct(SIEGE_LOSS_FACTOR[status]));
  return (
    <span className={`siege siege-${status}`} title={title}>
      {t.siegeLevels[status]}
    </span>
  );
}
