import { useI18n } from '../i18n/I18nContext';

/** Etikett „ruht“ am Imperiumsnamen (Phase 160): Spieler lange ohne Aktion, nicht angreifbar; der Tooltip erklärt die Wirkung. */
export function DormantTag() {
  const { m } = useI18n();
  return (
    <span className="tag dormant" title={m.galaxy.dormantTitle}>
      {m.galaxy.dormant}
    </span>
  );
}
