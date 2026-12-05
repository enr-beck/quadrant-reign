import { useState, type ReactNode } from 'react';
import { RACE_IDS, type RaceId } from '@quadrant-reign/game-core';
import type { OnlineError, OnlinePhase, OnlineRecord, JoinRequest } from '../game/online';
import type { LoadResult } from '../game/persistence';
import { MAX_OPPONENTS, MIN_OPPONENTS, type NewGameOptions } from '../game/setup';
import { raceBonusLines } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { GAMEPLAY_HASH } from '../route';

type Mode = 'local' | 'online';

export interface OnlineJoinProps {
  phase: OnlinePhase;
  error: OnlineError | null;
  savedRecord: OnlineRecord | null;
  defaultUrl: string;
  onJoin: (request: JoinRequest) => void;
  onResume: () => void;
  onForget: () => void;
}

export function NewGame({
  onStart,
  loadStatus,
  online,
  settingsMenu,
}: {
  onStart: (o: NewGameOptions) => void;
  loadStatus: LoadResult['status'];
  online: OnlineJoinProps;
  /** Auswahl von Sprache und Theme (oben rechts) */
  settingsMenu?: ReactNode;
}) {
  const i18n = useI18n();
  const t = i18n.m.newGame;
  const [mode, setMode] = useState<Mode>(online.savedRecord || online.phase !== 'idle' ? 'online' : 'local');
  const [playerName, setPlayerName] = useState('');
  const [race, setRace] = useState<RaceId>('terran');
  const [opponents, setOpponents] = useState(3);
  const [seed, setSeed] = useState('');
  const [serverUrl, setServerUrl] = useState(online.defaultUrl);

  const hint = loadStatus === 'incompatible' ? t.incompatible : loadStatus === 'corrupt' ? t.corrupt : null;
  const connecting = online.phase === 'connecting';

  return (
    <main className="newgame">
      {settingsMenu && <div className="newgame-settings">{settingsMenu}</div>}
      <h1 className="logo">QUADRANT REIGN</h1>
      <p className="tagline">{t.tagline}</p>
      <p className="guide-link">
        <a className="button" href={GAMEPLAY_HASH}>
          {i18n.m.gameplay.link}
        </a>
      </p>
      {hint && <p className="notice">{hint}</p>}

      <nav className="mode-tabs" aria-label={t.modeLabel}>
        <button className={mode === 'local' ? 'active' : undefined} aria-pressed={mode === 'local'} onClick={() => setMode('local')}>
          {t.local}
        </button>
        <button className={mode === 'online' ? 'active' : undefined} aria-pressed={mode === 'online'} onClick={() => setMode('online')}>
          {t.online}
        </button>
      </nav>

      {mode === 'online' && online.error && (
        <p className="notice" role="alert">
          {i18n.m.online[online.error]}
        </p>
      )}
      {mode === 'online' && online.savedRecord && (
        <div className="resume">
          <span>
            {t.savedEmpire} <strong>{online.savedRecord.name}</strong> <span className="dim">{t.onServer(online.savedRecord.url)}</span>
          </span>
          <button className="primary" onClick={online.onResume} disabled={connecting}>
            {t.resume}
          </button>
          <button className="danger" onClick={online.onForget} disabled={connecting}>
            {t.forget}
          </button>
        </div>
      )}

      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          if (mode === 'online') {
            online.onJoin({ url: serverUrl.trim(), name: playerName.trim() || t.defaultName, race });
            return;
          }
          const parsed = Number.parseInt(seed, 10);
          onStart({
            playerName: playerName.trim() || t.defaultName,
            race,
            opponents,
            // Zufälliger Seed im Frontend ist erlaubt; der Kern bleibt deterministisch.
            seed: Number.isFinite(parsed) ? parsed : Math.floor(Math.random() * 2 ** 32),
          });
        }}
      >
        <label className="field">
          <span>{t.name}</span>
          <input value={playerName} placeholder={t.defaultName} maxLength={40} onChange={(e) => setPlayerName(e.target.value)} />
        </label>

        <fieldset className="races">
          <legend>{t.race}</legend>
          {RACE_IDS.map((id) => (
            <label key={id} className={id === race ? 'race selected' : 'race'}>
              <input type="radio" name="race" value={id} checked={id === race} onChange={() => setRace(id)} />
              <strong>{i18n.m.races[id].name}</strong>
              <em>{i18n.m.races[id].description}</em>
              <ul>
                {raceBonusLines(i18n, id).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </label>
          ))}
        </fieldset>

        {mode === 'local' ? (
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
              <span>{t.seed}</span>
              <input value={seed} inputMode="numeric" placeholder={t.seedPlaceholder} onChange={(e) => setSeed(e.target.value)} />
            </label>
          </div>
        ) : (
          <div className="row">
            <label className="field">
              <span>{t.server}</span>
              <input value={serverUrl} size={32} onChange={(e) => setServerUrl(e.target.value)} />
            </label>
          </div>
        )}

        <button className="primary big" type="submit" disabled={mode === 'online' && (connecting || serverUrl.trim() === '')}>
          {mode === 'local' ? t.start : connecting ? t.connecting : t.join}
        </button>
      </form>
    </main>
  );
}
