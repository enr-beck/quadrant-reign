import { SIEGE_LOSS_FACTOR, SIEGE_WINDOW_TICKS, type SiegeStatus } from '@quadrant-reign/game-core';
import { useI18n } from '../i18n/I18nContext';
import { Icon } from './Icon';

/** Klasse für den Imperiumsnamen: bei gelbem bzw. rotem Angriffs-Status in derselben Farbe wie das Schild (0.84.1). */
export function siegeNameClass(status: SiegeStatus): string | undefined {
  return status === 'white' ? undefined : `siege-${status}`;
}

/**
 * Angriffs-Status als Etikett: Schild und der Anteil, den das Imperium bei einer weiteren Niederlage noch verliert
 * (seit 0.81.1 statt „Weiß/Gelb/Rot“; die Farbe bleibt als Zusatz). Der Tooltip erklärt die Wirkung.
 * `labelled`: Schild trägt den unsichtbaren Namen „Angriffs-Status“ (am Imperiumsnamen, wo keine Beschriftung danebensteht).
 */
export function SiegeBadge({ status, labelled = false }: { status: SiegeStatus; labelled?: boolean }) {
  const { m, fmt, fmtPct } = useI18n();
  const t = m.galaxy;
  const window = fmt(SIEGE_WINDOW_TICKS);
  const title = status === 'white' ? t.siegeTitles.white(window) : t.siegeTitles[status](window, fmtPct(SIEGE_LOSS_FACTOR[status]));
  return (
    <span className={`siege siege-${status}`} title={title}>
      <Icon name="defense" label={labelled ? t.siege : undefined} /> {fmtPct(SIEGE_LOSS_FACTOR[status])}
    </span>
  );
}
