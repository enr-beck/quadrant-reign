import { useRef } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { activateUpdate } from '../pwa';
import { CURRENT_BUILD, reloadHref, type BuildInfo } from '../update';
import { useHeightVar } from './useHeightVar';

/**
 * Hinweis auf eine neue Version mit Link zum Neuladen; „Später“ blendet ihn bis zur nächsten Version aus.
 * Der Link aktiviert vorher den wartenden Service Worker (pwa.ts); ohne Worker lädt er einfach die Adresse.
 */
export function UpdateBanner({ update, onDismiss }: { update: BuildInfo; onDismiss: () => void }) {
  const { m } = useI18n();
  const t = m.update;
  const href = reloadHref(update);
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
        <a
          className="button primary"
          href={href}
          onClick={(e) => {
            // Neuer Tab, Mittelklick usw. bleiben normale Links
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            void activateUpdate(href);
          }}
        >
          {t.reload}
        </a>
        <button onClick={onDismiss}>{t.later}</button>
      </span>
    </div>
  );
}
