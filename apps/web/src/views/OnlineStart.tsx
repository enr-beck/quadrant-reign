import { useState } from 'react';
import { PASSWORD_MAX_LENGTH, USERNAME_MAX_LENGTH, type Emblem, type RaceId } from '@quadrant-reign/game-core';
import { EmblemEditor, randomEmblem } from '../components/EmblemEditor';
import { NewSeasonNotice } from '../components/NewSeasonNotice';
import { RacePicker } from '../components/RacePicker';
import type { JoinRequest, OnlineError, OnlinePhase, OnlineRecord } from '../game/online';
import type { AccountApi } from '../game/useGame';
import type { WorldEntry } from '../game/worlds';
import { useI18n } from '../i18n/I18nContext';
import { DeleteAccountForm } from './Account';

export interface OnlineJoinProps {
  phase: OnlinePhase;
  error: OnlineError | null;
  /** angemeldetes Konto (Phase „authenticated“) */
  username: string | null;
  savedRecord: OnlineRecord | null;
  /** Feld für die Serveradresse zeigen (nur Tests) */
  serverSelection: boolean;
  /** Anmelden oder Registrieren */
  onJoin: (request: JoinRequest) => void;
  /** gespeicherten Zugang fortsetzen */
  onResume: () => void;
  onForget: () => void;
  onLogout: () => void;
  onCreateEmpire: (name: string, race: RaceId, emblem: Emblem) => void;
  onLinkEmpire: () => void;
  /** Konto (angemeldet ohne Imperium): löschen ohne Spiel (Phase 112) */
  account: AccountApi | null;
  /** Phase 125: seit dem letzten Besuch hat eine neue Season begonnen (Hinweis bis zum Schließen) */
  newSeason: boolean;
  onDismissNewSeason: () => void;
}

/** Online: anmelden oder registrieren, gespeicherte Anmeldung fortsetzen, angemeldet ein Imperium gründen oder übernehmen. */
export function OnlineStart({
  online,
  world,
  url,
  form = true,
}: {
  online: OnlineJoinProps;
  world: WorldEntry | null;
  /** Server für Anmeldung und Registrierung */
  url: string;
  /** Formular zum Anmelden zeigen; false, wenn dieser Server die Anmeldung sicher ablehnt */
  form?: boolean;
}) {
  const i18n = useI18n();
  const t = i18n.m.newGame;
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState(online.savedRecord?.username ?? '');
  const [password, setPassword] = useState('');
  const [typedUrl, setServerUrl] = useState(url);
  const serverUrl = online.serverSelection ? typedUrl : url;
  const [empireName, setEmpireName] = useState('');
  const [race, setRace] = useState<RaceId>('terran');
  const [emblem, setEmblem] = useState<Emblem>(randomEmblem);
  const connecting = online.phase === 'connecting' || online.phase === 'reconnecting';
  const saved = online.savedRecord;

  const error = online.error && (
    <p className="notice" role="alert">
      {i18n.m.online[online.error]}
    </p>
  );

  if (online.phase === 'authenticated') {
    const legacy = saved?.token ? saved : null;
    return (
      <>
        {error}
        {online.newSeason && <NewSeasonNotice account onDismiss={online.onDismissNewSeason} />}
        <div className="resume">
          <span>{t.loggedInAs(online.username ?? '')}</span>
          <button className="danger" onClick={online.onLogout}>
            {t.logout}
          </button>
        </div>
        {legacy && (
          <section className="link-empire" aria-label={t.linkTitle}>
            <p>{t.linkText(legacy.name ?? '')}</p>
            <button className="primary" onClick={online.onLinkEmpire}>
              {t.link}
            </button>
          </section>
        )}
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            online.onCreateEmpire(empireName.trim() || t.defaultName, race, emblem);
          }}
        >
          <p className="dim">{world ? t.worlds.noEmpireIn(world.name) : t.noEmpireYet}</p>
          <label className="field">
            <span>{t.name}</span>
            <input value={empireName} placeholder={t.defaultName} maxLength={40} onChange={(e) => setEmpireName(e.target.value)} />
          </label>
          <RacePicker race={race} onChange={setRace} />
          <EmblemEditor value={emblem} onChange={setEmblem} />
          <button className="primary big" type="submit">
            {t.createEmpire}
          </button>
        </form>
        {online.account && (
          <details className="delete-account">
            <summary>{i18n.m.account.deleteTitle}</summary>
            <DeleteAccountForm account={online.account} connected withEmpire={false} />
          </details>
        )}
      </>
    );
  }

  return (
    <>
      {error}
      {saved?.session && saved.username && (
        <div className="resume">
          <span>
            {t.savedAccount} <strong>{t.accountEmpire(saved.username, saved.name ?? '–')}</strong>
            {online.serverSelection && <span className="dim"> {t.onServer(saved.url)}</span>}
          </span>
          <button className="primary" onClick={() => online.onResume()} disabled={connecting}>
            {world ? t.worlds.resumeIn(world.name) : t.resume}
          </button>
          <button className="danger" onClick={online.onLogout} disabled={connecting}>
            {t.logout}
          </button>
        </div>
      )}
      {saved && !saved.session && saved.token && (
        <div className="resume">
          <span>
            {t.savedEmpire} <strong>{saved.name}</strong>
            {online.serverSelection && <span className="dim"> {t.onServer(saved.url)}</span>}
          </span>
          <button onClick={() => online.onResume()} disabled={connecting}>
            {t.resumeWithoutAccount}
          </button>
          <button className="danger" onClick={online.onForget} disabled={connecting}>
            {t.forget}
          </button>
          <p className="dim small legacy-hint">{t.legacyHint}</p>
        </div>
      )}
      {form && (
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            online.onJoin({ url: serverUrl.trim(), mode: authMode, username: username.trim(), password });
            setPassword('');
          }}
        >
          <div className="auth-tabs" role="group" aria-label={t.authLabel}>
            <button type="button" aria-pressed={authMode === 'login'} className={authMode === 'login' ? 'active' : undefined} onClick={() => setAuthMode('login')}>
              {t.login}
            </button>
            <button type="button" aria-pressed={authMode === 'register'} className={authMode === 'register' ? 'active' : undefined} onClick={() => setAuthMode('register')}>
              {t.register}
            </button>
          </div>
          <div className="row">
            <label className="field">
              <span>{t.username}</span>
              <input
                value={username}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={USERNAME_MAX_LENGTH * 2}
                onChange={(e) => setUsername(e.target.value)}
              />
              {authMode === 'register' && <small className="dim">{t.usernameHint}</small>}
            </label>
            <label className="field">
              <span>{t.password}</span>
              <input
                type="password"
                value={password}
                autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                maxLength={PASSWORD_MAX_LENGTH}
                onChange={(e) => setPassword(e.target.value)}
              />
              {authMode === 'register' && <small className="dim">{t.passwordHint}</small>}
            </label>
            {online.serverSelection && (
              <label className="field">
                <span>{t.server}</span>
                <input value={typedUrl} size={32} onChange={(e) => setServerUrl(e.target.value)} />
              </label>
            )}
          </div>
          <p className="dim small">{t.accountNote}</p>
          <button className="primary big" type="submit" disabled={connecting || serverUrl.trim() === '' || username.trim() === '' || password === ''}>
            {connecting ? t.connecting : authMode === 'login' ? t.login : t.registerSubmit}
          </button>
        </form>
      )}
    </>
  );
}
