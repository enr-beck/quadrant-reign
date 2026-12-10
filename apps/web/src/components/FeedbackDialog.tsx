import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FEEDBACK_KINDS, FEEDBACK_MAX_LENGTH, normalizeFeedbackText, type FeedbackContext, type FeedbackKind } from '@quadrant-reign/game-core';
import type { FeedbackDraft, FeedbackOutcome } from '../game/feedback';
import { codeText } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { IconText } from './Icon';

type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent' } | { kind: 'failed'; text: string };

export interface FeedbackProps {
  /** Kontext zum Zeitpunkt des Öffnens (Reiter, Tick …) */
  context: () => FeedbackContext;
  send: (draft: FeedbackDraft, context: FeedbackContext) => Promise<FeedbackOutcome>;
  /** Einzelspiel: Adresse des Servers, an den das Feedback geht (wird angezeigt) */
  serverUrl: string | null;
}

/** Knopf „Feedback“ mit Dialog: Art, Text, Anzeige des Kontexts, Senden. */
export function FeedbackButton({ context, send, serverUrl }: FeedbackProps) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.feedback;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<FeedbackContext | null>(null);
  const [kind, setKind] = useState<FeedbackKind>('idea');
  const [text, setText] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const show = () => {
    setSnapshot(context());
    if (status.kind === 'sent') {
      setText('');
      setStatus({ kind: 'idle' });
    }
    setOpen(true);
  };

  const length = [...text].length;
  const valid = normalizeFeedbackText(text) !== null;

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (!snapshot || !valid || status.kind === 'sending') return;
    setStatus({ kind: 'sending' });
    void send({ kind, text }, snapshot).then((outcome) => {
      if (outcome.ok) setStatus({ kind: 'sent' });
      else setStatus({ kind: 'failed', text: outcome.code === 'CONNECTION_FAILED' ? t.unreachable : codeText(i18n, outcome.code) });
    });
  };

  const c = snapshot;
  return (
    <>
      <button type="button" className="feedback-open nav-icon-button" title={t.open} onClick={show}>
        <IconText name="feedback" textClass="nav-label">{t.open}</IconText>
      </button>
      <dialog ref={dialogRef} className="feedback-dialog" aria-labelledby="feedback-title" onClose={() => setOpen(false)}>
        {open && c && (
          <form method="dialog" onSubmit={submit}>
            <h2 id="feedback-title">{t.title}</h2>
            {status.kind === 'sent' ? (
              <p className="good" role="status">
                {t.sent}
              </p>
            ) : (
              <>
                <p className="dim">{t.intro}</p>
                <label className="field">
                  <span>{t.kind}</span>
                  <select value={kind} onChange={(e) => setKind(e.target.value as FeedbackKind)}>
                    {FEEDBACK_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {t.kinds[k]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>{t.text}</span>
                  <textarea
                    value={text}
                    rows={6}
                    maxLength={FEEDBACK_MAX_LENGTH * 2}
                    placeholder={t.placeholder}
                    onChange={(e) => setText(e.target.value)}
                  />
                  <small className={length > FEEDBACK_MAX_LENGTH ? 'notice' : 'dim'}>{t.chars(fmt(length), fmt(FEEDBACK_MAX_LENGTH))}</small>
                </label>
                <div className="feedback-context small dim">
                  <strong>{t.contextTitle}:</strong> {t.contextLine(c.version, t.modes[c.mode], c.language)}
                  {c.tick !== null && (
                    <>
                      {' · '}
                      {t.contextGame(fmt(c.tick), c.race && Object.prototype.hasOwnProperty.call(m.races, c.race) ? m.races[c.race].name : '–', c.view && Object.prototype.hasOwnProperty.call(m.app.tabs, c.view) ? m.app.tabs[c.view as keyof typeof m.app.tabs] : (c.view ?? '–'))}
                    </>
                  )}
                  {' · '}
                  {t.screens[c.screen]}
                </div>
                <p className="small dim">{c.mode === 'online' ? t.privacyOnline : t.privacySingle}</p>
                {c.mode === 'single' && serverUrl && <p className="small dim feedback-server">{t.server(serverUrl)}</p>}
                {status.kind === 'failed' && (
                  <p className="notice" role="alert">
                    {status.text}
                  </p>
                )}
              </>
            )}
            <div className="feedback-actions">
              {status.kind === 'sent' ? (
                <button type="button" className="primary" onClick={() => setOpen(false)}>
                  {t.close}
                </button>
              ) : (
                <>
                  <button type="submit" className="primary" disabled={!valid || status.kind === 'sending'}>
                    {status.kind === 'sending' ? t.sending : t.send}
                  </button>
                  <button type="button" onClick={() => setOpen(false)}>
                    {t.cancel}
                  </button>
                </>
              )}
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
