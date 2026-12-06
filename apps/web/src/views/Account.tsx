import { useId, useState, type FormEvent } from 'react';
import { PASSWORD_MAX_LENGTH, isValidPassword, type AccountRequestKind } from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import type { AccountApi, GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';

/** Hinweis zum Ergebnis einer eigenen Anfrage (nur, wenn die Antwort zu ihr gehört). */
function ResultNote({ account, requestId, request, success }: { account: AccountApi; requestId: number | null; request: AccountRequestKind; success: string }) {
  const { m } = useI18n();
  const last = account.lastResult;
  if (requestId === null || !last || last.requestId !== requestId || last.request !== request) return null;
  return last.result.ok ? (
    <p className="good" role="status">
      {success}
    </p>
  ) : (
    <p className="notice" role="alert">
      {m.online[last.result.code]}
    </p>
  );
}

/** Kontoverwaltung einer Online-Partie: Passwort ändern, Daten herunterladen, Konto löschen. */
export function Account({ game }: { game: GameApi; navigate: Navigate }) {
  const { m } = useI18n();
  const t = m.account;
  const account = game.online?.account ?? null;
  const connected = game.online?.connected ?? false;

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [changeId, setChangeId] = useState<number | null>(null);
  const [exportId, setExportId] = useState<number | null>(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const hintId = useId();
  const mismatchId = useId();

  if (!account) return <></>;

  const mismatch = repeat !== '' && next !== repeat;
  const tooShort = next !== '' && !isValidPassword(next);
  const canChange = connected && current !== '' && next !== '' && next === repeat && !tooShort;

  const submitChange = (ev: FormEvent) => {
    ev.preventDefault();
    if (!canChange) return;
    const id = account.changePassword(current, next);
    setChangeId(id);
    if (id !== null) {
      setCurrent('');
      setNext('');
      setRepeat('');
    }
  };

  const submitDelete = (ev: FormEvent) => {
    ev.preventDefault();
    if (!connected || deletePassword === '') return;
    if (!confirming) return setConfirming(true);
    setDeleteId(account.deleteAccount(deletePassword));
    setDeletePassword('');
    setConfirming(false);
  };

  return (
    <div className="grid two account">
      <Panel title={t.title}>
        <p>{t.signedInAs(account.username)}</p>
        <p className="dim small">{t.storedData}</p>
      </Panel>

      <Panel title={t.passwordTitle}>
        <form onSubmit={submitChange} aria-label={t.passwordTitle}>
          {/* Hilft Passwortmanagern, das Konto zuzuordnen */}
          <input type="text" name="username" autoComplete="username" value={account.username} readOnly hidden />
          <label className="field">
            <span>{t.currentPassword}</span>
            <input type="password" autoComplete="current-password" maxLength={PASSWORD_MAX_LENGTH} value={current} onChange={(e) => setCurrent(e.target.value)} />
          </label>
          <label className="field">
            <span>{t.newPassword}</span>
            <input
              type="password"
              autoComplete="new-password"
              maxLength={PASSWORD_MAX_LENGTH}
              aria-describedby={hintId}
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          </label>
          {/* Hinweise außerhalb der Beschriftung, damit sie nicht zum Namen des Felds gehören */}
          <small id={hintId} className={tooShort ? 'field-hint notice-inline' : 'field-hint dim'}>
            {m.newGame.passwordHint}
          </small>
          <label className="field">
            <span>{t.repeatPassword}</span>
            <input
              type="password"
              autoComplete="new-password"
              maxLength={PASSWORD_MAX_LENGTH}
              aria-describedby={mismatch ? mismatchId : undefined}
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
            />
          </label>
          {mismatch && (
            <small id={mismatchId} className="field-hint notice-inline">
              {t.mismatch}
            </small>
          )}
          <p className="dim small">{t.passwordNote}</p>
          <button className="primary" type="submit" disabled={!canChange}>
            {t.changePassword}
          </button>
          <ResultNote account={account} requestId={changeId} request="changePassword" success={t.passwordChanged} />
        </form>
      </Panel>

      <Panel title={t.exportTitle}>
        <p className="dim small">{t.exportText}</p>
        <button disabled={!connected} onClick={() => setExportId(account.exportData())}>
          {t.exportButton}
        </button>
        <ResultNote account={account} requestId={exportId} request="exportData" success={t.exported} />
      </Panel>

      <Panel title={t.deleteTitle}>
        <form onSubmit={submitDelete} aria-label={t.deleteTitle}>
          <p className="dim small">{t.deleteText}</p>
          <label className="field">
            <span>{t.currentPassword}</span>
            <input
              type="password"
              autoComplete="current-password"
              maxLength={PASSWORD_MAX_LENGTH}
              value={deletePassword}
              onChange={(e) => {
                setDeletePassword(e.target.value);
                setConfirming(false);
              }}
            />
          </label>
          {confirming && (
            <p className="notice" role="alert">
              {t.confirmDelete}
            </p>
          )}
          <div className="row">
            <button className="danger" type="submit" disabled={!connected || deletePassword === ''}>
              {confirming ? t.deleteFinal : t.deleteButton}
            </button>
            {confirming && (
              <button type="button" onClick={() => setConfirming(false)}>
                {t.cancel}
              </button>
            )}
          </div>
          <ResultNote account={account} requestId={deleteId} request="deleteAccount" success="" />
        </form>
      </Panel>
    </div>
  );
}
