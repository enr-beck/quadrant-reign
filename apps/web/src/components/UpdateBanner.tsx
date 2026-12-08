import { useRef } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { CURRENT_BUILD, reloadHref, type BuildInfo } from '../update';
import { useHeightVar } from './useHeightVar';

/** Hinweis auf eine neue Version mit Link zum Neuladen; „Später“ blendet ihn bis zur nächsten Version aus. */
export function UpdateBanner({ update, onDismiss }: { update: BuildInfo; onDismiss: () => void }) {
  const { m } = useI18n();
  const t = m.update;
  const versionChanged = update.version !== CURRENT_BUILD.version;
  // Die fixierte Kopfzeile (Desktop) beginnt unter dem Banner
  const ref = useRef<HTMLDivElement>(null);
  useHeightVar(ref, '--banner-height');
  return (
    <div ref={ref} className="update-banner" role="status" aria-label={t.label}>
      <span className="update-text">
        <strong>{versionChanged ? t.titleVersion(update.version) : t.title}</strong> {t.body}
      </span>
      <span className="update-actions">
        <a className="button primary" href={reloadHref(update)}>
          {t.reload}
        </a>
        <button onClick={onDismiss}>{t.later}</button>
      </span>
    </div>
  );
}
