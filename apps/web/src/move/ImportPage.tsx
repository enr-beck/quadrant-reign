/**
 * Übernahme nach dem Umzug (Phase 138): Die neue Adresse wurde mit `#import=…` aufgerufen. Ohne Konflikt werden die
 * Daten sofort übernommen; gibt es hier schon ein Einzelspiel, entscheidet der Spieler. Danach lädt die Seite ohne
 * Fragment neu (ersetzt den Verlaufseintrag), und das Spiel startet wie gewohnt mit den übernommenen Daten.
 */
import { useEffect, useState } from 'react';
import { browserStorage } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import { applyTransfer, decodeTransfer, saveConflict, type TransferEntries } from './transfer';

type Step = { kind: 'reading' } | { kind: 'conflict'; entries: TransferEntries } | { kind: 'invalid' };

/** Seite ohne Fragment neu laden; `replace`, damit die Adresse mit den Daten nicht im Verlauf bleibt. */
function restart(): void {
  window.location.replace(window.location.pathname + window.location.search);
}

export function ImportPage({ encoded }: { encoded: string }) {
  const { m } = useI18n();
  const t = m.moveImport;
  const [step, setStep] = useState<Step>({ kind: 'reading' });

  useEffect(() => {
    let cancelled = false;
    void decodeTransfer(encoded).then((entries) => {
      if (cancelled) return;
      const storage = browserStorage();
      if (!entries || !storage) return setStep({ kind: 'invalid' });
      if (saveConflict(storage, entries)) return setStep({ kind: 'conflict', entries });
      applyTransfer(storage, entries, false);
      restart();
    });
    return () => {
      cancelled = true;
    };
  }, [encoded]);

  const finish = (entries: TransferEntries, replaceSave: boolean) => {
    const storage = browserStorage();
    if (storage) applyTransfer(storage, entries, replaceSave);
    restart();
  };

  return (
    <div className="app">
      <main className="intro move-page" data-testid="move-import">
        <h1>{t.title}</h1>
        {step.kind === 'reading' && <p>{t.reading}</p>}
        {step.kind === 'conflict' && (
          <>
            <p>{t.conflict}</p>
            <div className="move-actions">
              <button type="button" onClick={() => finish(step.entries, false)}>
                {t.keepHere}
              </button>
              <button type="button" className="primary" onClick={() => finish(step.entries, true)}>
                {t.takeMoved}
              </button>
            </div>
          </>
        )}
        {step.kind === 'invalid' && (
          <>
            <p role="alert">{t.invalid}</p>
            <div className="move-actions">
              <button type="button" className="primary" onClick={restart}>
                {t.continue}
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
