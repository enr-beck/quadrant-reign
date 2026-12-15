import { LegalLinks } from './Legal';
import { useState, type ReactNode } from 'react';
import { PASSWORD_MAX_LENGTH, RACE_IDS, USERNAME_MAX_LENGTH, type Emblem, type RaceId } from '@quadrant-reign/game-core';
import { EmblemEditor, randomEmblem } from '../components/EmblemEditor';
import { NewSeasonNotice } from '../components/NewSeasonNotice';
import { SeasonOverview } from '../components/SeasonOverview';
import { StartHero } from '../components/StartHero';
import type { OnlineError, OnlinePhase, OnlineRecord, JoinRequest } from '../game/online';
import type { LoadResult } from '../game/persistence';
import { cycleRaces, MAX_OPPONENTS, MIN_OPPONENTS, OPPONENT_RACE_MODES, type NewGameOptions, type OpponentRaceMode } from '../game/setup';
import { plannedRaceBonuses, raceBonuses, raceSpecialShip } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import type { AccountApi } from '../game/useGame';
import { DeleteAccountForm } from './Account';
import { GAMEPLAY_HASH, routeHash } from '../route';
import { RaceFleet } from '../components/ShipArt';
import { RaceEmblem } from '../components/RaceEmblem';
import { useIllustrations } from '../useSettings';

type Mode = 'local' | 'online';

export interface OnlineJoinProps {
  phase: OnlinePhase;
  error: OnlineError | null;
  /** angemeldetes Konto (Phase „authenticated“) */
  username: string | null;
  savedRecord: OnlineRecord | null;
  defaultUrl: string;
  /** Feld für die Serveradresse zeigen (nur Tests); sonst gilt immer defaultUrl */
  serverSelection: boolean;
  /** Anmelden oder Registrieren */
  onJoin: (request: JoinRequest) => void;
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

/** Auswahl der Rasse mit Beschreibung, Boni und Spezialschiff. */
function RacePicker({ race, onChange }: { race: RaceId; onChange: (race: RaceId) => void }) {
  const i18n = useI18n();
  const illustrations = useIllustrations();
  const specialLine = (id: RaceId) => {
    const special = raceSpecialShip(i18n, id);
    return special ? i18n.m.raceGuide.specialShipLine(special.name, special.ability) : null;
  };
  return (
    <fieldset className={illustrations ? 'races with-patterns' : 'races'}>
      <legend>{i18n.m.newGame.race}</legend>
      {RACE_IDS.map((id) => (
        <label key={id} className={`race race-${id}${id === race ? ' selected' : ''}`} data-testid="race-card">
          <input type="radio" name="race" value={id} checked={id === race} onChange={() => onChange(id)} />
          <span className="race-title">
            <RaceEmblem race={id} size={32} />
            <strong>{i18n.m.races[id].name}</strong>
          </span>
          {illustrations && <RaceFleet race={id} />}
          <em>{i18n.m.races[id].description}</em>
          <ul>
            {raceBonuses(i18n, id).map((b) => (
              <li key={b.key} className={b.drawback ? 'drawback' : undefined}>
                {b.drawback ? i18n.m.raceGuide.drawback(b.text) : b.text}
              </li>
            ))}
            {plannedRaceBonuses(i18n, id).map((text) => (
              <li key={text} className="planned">
                {i18n.m.raceGuide.plannedItem(text)}
              </li>
            ))}
            {specialLine(id) && <li className="special-ship">{specialLine(id)}</li>}
          </ul>
        </label>
      ))}
    </fieldset>
  );
}

/** Online: anmelden oder registrieren, gespeicherte Anmeldung fortsetzen, angemeldet ein Imperium gründen oder übernehmen. */
function OnlineStart({ online }: { online: OnlineJoinProps }) {
  const i18n = useI18n();
  const t = i18n.m.newGame;
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState(online.savedRecord?.username ?? '');
  const [password, setPassword] = useState('');
  const [serverUrl, setServerUrl] = useState(online.defaultUrl);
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
          <p className="dim">{t.noEmpireYet}</p>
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
          <button className="primary" onClick={online.onResume} disabled={connecting}>
            {t.resume}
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
          <button onClick={online.onResume} disabled={connecting}>
            {t.resumeWithoutAccount}
          </button>
          <button className="danger" onClick={online.onForget} disabled={connecting}>
            {t.forget}
          </button>
          <p className="dim small legacy-hint">{t.legacyHint}</p>
        </div>
      )}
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
              <input value={serverUrl} size={32} onChange={(e) => setServerUrl(e.target.value)} />
            </label>
          )}
        </div>
        <p className="dim small">{t.accountNote}</p>
        <button className="primary big" type="submit" disabled={connecting || serverUrl.trim() === '' || username.trim() === '' || password === ''}>
          {connecting ? t.connecting : authMode === 'login' ? t.login : t.registerSubmit}
        </button>
      </form>
    </>
  );
}

export function NewGame({
  onStart,
  loadStatus,
  online,
  settingsMenu,
  startOnline = false,
  newsNew = false,
}: {
  onStart: (o: NewGameOptions) => void;
  loadStatus: LoadResult['status'];
  online: OnlineJoinProps;
  /** Auswahl von Sprache und Theme (oben rechts) */
  settingsMenu?: ReactNode;
  /** mit dem Online-Reiter öffnen (z. B. nach dem Abmelden) */
  startOnline?: boolean;
  /** ungelesene Neuigkeiten: „Neu“ am Link */
  newsNew?: boolean;
}) {
  const i18n = useI18n();
  const t = i18n.m.newGame;
  const [mode, setMode] = useState<Mode>(startOnline || online.savedRecord || online.phase !== 'idle' ? 'online' : 'local');
  const [playerName, setPlayerName] = useState('');
  const [race, setRace] = useState<RaceId>('terran');
  const [emblem, setEmblem] = useState<Emblem>(randomEmblem);
  const [opponents, setOpponents] = useState(3);
  const [raceMode, setRaceMode] = useState<OpponentRaceMode>('cycle');
  /** Gewählte Rassen je Gegner (nur bei „Selbst wählen“); ungesetzte Plätze reihum */
  const [customRaces, setCustomRaces] = useState<RaceId[]>([]);
  const shownRaces = cycleRaces(race, opponents).map((fallback, i) => customRaces[i] ?? fallback);
  const [seed, setSeed] = useState('');

  const hint = loadStatus === 'incompatible' ? t.incompatible : loadStatus === 'corrupt' ? t.corrupt : null;

  return (
    <main className="newgame">
      {settingsMenu && <div className="newgame-settings">{settingsMenu}</div>}
      <StartHero />
      <h1 className="logo">QUADRANT REIGN</h1>
      <p className="tagline">{t.tagline}</p>
      <p className="guide-link">
        <a className="button" href={GAMEPLAY_HASH}>
          {i18n.m.gameplay.link}
        </a>
        {/* Hilfe und Neuigkeiten auch vor dem ersten Spiel (eigene Seiten, 0.63.1) */}
        <a className="button" href={routeHash('help')}>
          {i18n.m.app.tabs.help}
        </a>
        <a className="button" href={routeHash('news')}>
          {i18n.m.app.tabs.news}
          {newsNew && (
            <span className="badge" title={i18n.m.news.newHint}>
              {i18n.m.news.newBadge}
            </span>
          )}
        </a>
      </p>
      <section className="intro" aria-labelledby="intro-title">
        <h2 id="intro-title">{t.intro.title}</h2>
        <ol>
          {t.intro.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="intro-goal">{t.intro.goal}</p>
        <a className="intro-more" href={routeHash('help', 'basics')}>
          {t.intro.more} →
        </a>
      </section>
      {hint && <p className="notice">{hint}</p>}

      <nav className="mode-tabs" aria-label={t.modeLabel}>
        <button className={mode === 'local' ? 'active' : undefined} aria-pressed={mode === 'local'} onClick={() => setMode('local')}>
          {t.local}
        </button>
        <button className={mode === 'online' ? 'active' : undefined} aria-pressed={mode === 'online'} onClick={() => setMode('online')}>
          {t.online}
        </button>
      </nav>

      {mode === 'online' ? (
        <>
          <OnlineStart online={online} />
          {/* Phase 88: laufende und beendete Seasons des Servers, ohne Anmeldung */}
          <SeasonOverview serverUrl={online.defaultUrl} />
        </>
      ) : (
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            const parsed = Number.parseInt(seed, 10);
            onStart({
              playerName: playerName.trim() || t.defaultName,
              race,
              emblem,
              opponents,
              raceMode,
              opponentRaces: raceMode === 'custom' ? shownRaces : undefined,
              // Zufälliger Seed im Frontend ist erlaubt; der Kern bleibt deterministisch.
              seed: Number.isFinite(parsed) ? parsed : Math.floor(Math.random() * 2 ** 32),
            });
          }}
        >
          <label className="field">
            <span>{t.name}</span>
            <input value={playerName} placeholder={t.defaultName} maxLength={40} onChange={(e) => setPlayerName(e.target.value)} />
          </label>
          <RacePicker race={race} onChange={setRace} />
          <EmblemEditor value={emblem} onChange={setEmblem} />
          <div className="row">
            <label className="field">
              <span>{t.opponents}</span>
              <select value={opponents} onChange={(e) => setOpponents(Number(e.target.value))}>
                {Array.from({ length: MAX_OPPONENTS - MIN_OPPONENTS + 1 }, (_, i) => MIN_OPPONENTS + i).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{t.raceMode}</span>
              <select value={raceMode} onChange={(e) => setRaceMode(e.target.value as OpponentRaceMode)}>
                {OPPONENT_RACE_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {t.raceModes[mode]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{t.seed}</span>
              <input value={seed} inputMode="numeric" placeholder={t.seedPlaceholder} onChange={(e) => setSeed(e.target.value)} />
            </label>
          </div>
          {raceMode === 'custom' && (
            <fieldset className="opponent-races">
              <legend>{t.opponentRacesLabel}</legend>
              {shownRaces.map((r, i) => (
                <label key={i} className="field">
                  <span>{t.opponentRace(i18n.fmt(i + 1))}</span>
                  <select
                    value={r}
                    onChange={(e) => {
                      const next = [...shownRaces];
                      next[i] = e.target.value as RaceId;
                      setCustomRaces(next);
                    }}
                  >
                    {RACE_IDS.map((id) => (
                      <option key={id} value={id}>
                        {i18n.m.races[id].name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </fieldset>
          )}
          <button className="primary big" type="submit">
            {t.start}
          </button>
        </form>
      )}
      <LegalLinks />
    </main>
  );
}
