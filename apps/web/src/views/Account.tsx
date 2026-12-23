import { useEffect, useId, useState, type FormEvent } from 'react';
import { PASSWORD_MAX_LENGTH, isValidPassword, type RaceId } from '@quadrant-reign/game-core';
import { Panel } from '../components/ui';
import { RaceLabel } from '../components/RaceEmblem';
import type { AccountResult } from '../game/online';
import type { AccountApi, GameApi } from '../game/useGame';
import { useRequest } from '../game/useRequest';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';

/** ohne Konto: keine Anfrage möglich */
const offline = () => null;

/** Hinweis zum Ergebnis der eigenen, zuletzt gestellten Anfrage. */
function ResultNote({ answer, success }: { answer: AccountResult | null; success: string }) {
  const { m } = useI18n();
  if (!answer) return null;
  return answer.result.ok ? (
    <p className="good" role="status">
      {success}
    </p>
  ) : (
    <p className="notice" role="alert">
      {m.online[answer.result.code]}
    </p>
  );
}

/** Reiter „Konto“ einer Online-Partie */
export function Account({ game }: { game: GameApi; navigate: Navigate }) {
  return <AccountPanels account={game.online?.account ?? null} connected={game.online?.connected ?? false} seasons />;
}

/**
 * Kontoverwaltung: Passwort ändern, Daten herunterladen, Konto löschen; `seasons`: dazu „Meine Seasons“ der Welt. Seit Phase 165
 * auch auf der Übersicht, dort ohne Seasons (jede Welt führt ihr eigenes Archiv).
 */
export function AccountPanels({ account, connected, seasons }: { account: AccountApi | null; connected: boolean; seasons: boolean }) {
  const { m } = useI18n();
  const t = m.account;

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const lastResult = account?.lastResult ?? null;
  const change = useRequest(account?.changePassword ?? offline, lastResult);
  const exportData = useRequest(account?.exportData ?? offline, lastResult);
  const hintId = useId();
  const mismatchId = useId();
  // Meine Seasons (Phase 125): beim Öffnen und nach jedem Neuverbinden einmal abfragen
  const querySeasons = account?.querySeasons;
  useEffect(() => {
    if (connected && seasons) querySeasons?.();
    // nur beim Öffnen bzw. Verbinden, nicht bei jeder neuen Funktion
  }, [connected, seasons]);

  if (!account) return <></>;

  const mismatch = repeat !== '' && next !== repeat;
  const tooShort = next !== '' && !isValidPassword(next);
  const canChange = connected && current !== '' && next !== '' && next === repeat && !tooShort;

  const submitChange = (ev: FormEvent) => {
    ev.preventDefault();
    if (!canChange) return;
    if (change.run(current, next) !== null) {
      setCurrent('');
      setNext('');
      setRepeat('');
    }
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
          <ResultNote answer={change.current} success={t.passwordChanged} />
        </form>
      </Panel>

      {seasons && <MySeasons account={account} />}

      <Panel title={t.exportTitle}>
        <p className="dim small">{t.exportText}</p>
        <button disabled={!connected} onClick={() => exportData.run()}>
          {t.exportButton}
        </button>
        <ResultNote answer={exportData.current} success={t.exported} />
      </Panel>

      <Panel title={t.deleteTitle}>
        <DeleteAccountForm account={account} connected={connected} />
      </Panel>
    </div>
  );
}

/**
 * Konto löschen mit Passwort und Rückfrage. Auch auf dem Bildschirm „Imperium gründen“ (Phase 112):
 * ohne Imperium fehlt der Hinweis, dass die KI es übernimmt.
 */
export function DeleteAccountForm({ account, connected, withEmpire = true }: { account: AccountApi; connected: boolean; withEmpire?: boolean }) {
  const { m } = useI18n();
  const t = m.account;
  const remove = useRequest(account.deleteAccount, account.lastResult);
  const [deletePassword, setDeletePassword] = useState('');
  const [confirming, setConfirming] = useState(false);
  const submitDelete = (ev: FormEvent) => {
    ev.preventDefault();
    if (!connected || deletePassword === '') return;
    if (!confirming) return setConfirming(true);
    remove.run(deletePassword);
    setDeletePassword('');
    setConfirming(false);
  };
  return (
        <form onSubmit={submitDelete} aria-label={t.deleteTitle}>
          <p className="dim small">{withEmpire ? t.deleteText : t.deleteTextNoEmpire}</p>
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
              {withEmpire ? t.confirmDelete : t.confirmDeleteNoEmpire}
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
          <ResultNote answer={remove.current} success="" />
        </form>
  );
}

/** Beendete Seasons des Kontos mit Platz und Punkten (Phase 125). */
function MySeasons({ account }: { account: AccountApi }) {
  const { m, fmt, fmtDate } = useI18n();
  const t = m.account;
  const data = account.seasons;
  return (
    <Panel title={t.seasonsTitle}>
      <p className="dim small">{t.seasonsIntro}</p>
      {data === null ? (
        <p className="dim">{t.seasonsLoading}</p>
      ) : !data.available ? (
        <p className="notice">{t.seasonsUnavailable}</p>
      ) : data.seasons.length === 0 ? (
        <p className="dim">{t.seasonsEmpty}</p>
      ) : (
        <table className="data my-seasons">
          <thead>
            <tr>
              <th>{t.seasonsEnded}</th>
              <th>{t.seasonsEmpire}</th>
              <th>{t.seasonsRace}</th>
              <th className="num">{t.seasonsRank}</th>
              <th className="num">{t.seasonsPoints}</th>
            </tr>
          </thead>
          <tbody>
            {data.seasons.map((s) => (
              <tr key={s.endedAt}>
                <td data-label={t.seasonsEnded}>{fmtDate(new Date(s.endedAt).toISOString().slice(0, 10))}</td>
                <td data-label={t.seasonsEmpire}>{s.name}</td>
                <td data-label={t.seasonsRace}>
                  {/* Rassen-IDs im Archiv stammen aus dem Spielstand */}
                  <RaceLabel race={s.race as RaceId} />
                </td>
                <td className="num" data-label={t.seasonsRank}>
                  {t.rankOf(fmt(s.rank), fmt(s.empires))}
                </td>
                <td className="num" data-label={t.seasonsPoints}>
                  {fmt(s.points)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
