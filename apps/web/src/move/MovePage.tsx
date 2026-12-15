/**
 * Umzugsseite (Phase 138): Ein Build mit VITE_MOVED_TO (GitHub Pages) zeigt nur diese Seite statt des Spiels.
 * Der Spieler entscheidet per Knopf, ob seine Daten mitreisen; ohne gespeicherte Daten genügt ein Link.
 */
import { useMemo, useState } from 'react';
import { browserStorage } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import { LegalLinks } from '../views/Legal';
import { collectTransfer, encodeTransfer, transferUrl, type TransferEntries } from './transfer';

type Problem = 'tooLarge' | 'failed' | null;

export function MovePage({ target }: { target: string }) {
  const { m } = useI18n();
  const t = m.move;
  const entries = useMemo<TransferEntries>(() => {
    const storage = browserStorage();
    return storage ? collectTransfer(storage) : {};
  }, []);
  const hasData = Object.keys(entries).length > 0;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);

  const go = async () => {
    setBusy(true);
    try {
      const url = transferUrl(target, await encodeTransfer(entries));
      if (url === null) setProblem('tooLarge');
      else window.location.assign(url);
    } catch {
      setProblem('failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app">
      <main className="intro move-page" data-testid="move-page">
        <h1>{t.title}</h1>
        <p>{t.body}</p>
        <p>
          <a href={target} className="move-target">
            {target.replace(/^https:\/\//, '')}
          </a>
        </p>
        <p>{hasData ? t.carry : t.nothing}</p>
        <p>{t.login}</p>
        {problem && (
          <p className="move-problem" role="alert">
            {t[problem]}
          </p>
        )}
        <div className="move-actions">
          {hasData && !problem ? (
            <button type="button" className="primary big" onClick={go} disabled={busy}>
              {busy ? t.preparing : t.go}
            </button>
          ) : (
            <a className="button primary big" href={target}>
              {t.goPlain}
            </a>
          )}
        </div>
        <p className="dim">{t.bookmark}</p>
        {/* Datenschutz und Impressum liegen bei der neuen Adresse (dort gibt es imprint.json) */}
        <LegalLinks base={`${target.replace(/\/+$/, '')}/`} />
      </main>
    </div>
  );
}
