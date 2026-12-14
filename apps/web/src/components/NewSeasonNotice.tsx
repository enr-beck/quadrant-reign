import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';

/**
 * Einmaliger Hinweis nach einem Season-Wechsel (Phase 125). Im Spiel mit Verweisen auf die Abschlussrangliste (Hall of
 * Fame in der Rangliste) und „Meine Seasons“ (Konto); auf dem Beitrittsbildschirm (ohne `navigate`) nur als Text.
 */
export function NewSeasonNotice({ navigate, account, onDismiss }: { navigate?: Navigate; account: boolean; onDismiss: () => void }) {
  const { m } = useI18n();
  const t = m.newSeason;
  const open = (tab: 'ranking' | 'account') => {
    onDismiss();
    navigate?.(tab);
  };
  return (
    <section className="panel wide new-season-notice" role="status" aria-labelledby="new-season-title" data-testid="new-season-notice">
      <header className="panel-head">
        <h2 id="new-season-title">{t.title}</h2>
      </header>
      <p>
        {t.text}
        {!navigate && <> {t.join}</>}
      </p>
      <div className="away-actions">
        {navigate && (
          <>
            <button type="button" onClick={() => open('ranking')}>
              {t.hallOfFame}
            </button>
            {account && (
              <button type="button" onClick={() => open('account')}>
                {t.mySeasons}
              </button>
            )}
          </>
        )}
        <button type="button" onClick={onDismiss}>
          {t.dismiss}
        </button>
      </div>
    </section>
  );
}
