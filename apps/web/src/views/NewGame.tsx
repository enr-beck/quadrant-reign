import { useState } from 'react';
import { RACE_IDS, RACES, type RaceId } from '@quadrant-reign/game-core';
import type { OnlineError, OnlinePhase, OnlineRecord, JoinRequest } from '../game/online';
import type { LoadResult } from '../game/persistence';
import { MAX_OPPONENTS, MIN_OPPONENTS, type NewGameOptions } from '../game/setup';
import { ONLINE_TEXT, raceBonusLines } from '../game/text';

const LOAD_HINT: Partial<Record<LoadResult['status'], string>> = {
  incompatible: 'Der gespeicherte Spielstand stammt aus einer älteren Version und wurde verworfen.',
  corrupt: 'Der gespeicherte Spielstand war beschädigt und wurde verworfen.',
};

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
}: {
  onStart: (o: NewGameOptions) => void;
  loadStatus: LoadResult['status'];
  online: OnlineJoinProps;
}) {
  const [mode, setMode] = useState<Mode>(online.savedRecord || online.phase !== 'idle' ? 'online' : 'local');
  const [playerName, setPlayerName] = useState('');
  const [race, setRace] = useState<RaceId>('terran');
  const [opponents, setOpponents] = useState(3);
  const [seed, setSeed] = useState('');
  const [serverUrl, setServerUrl] = useState(online.defaultUrl);

  const hint = LOAD_HINT[loadStatus];
  const connecting = online.phase === 'connecting';

  return (
    <main className="newgame">
      <h1 className="logo">QUADRANT REIGN</h1>
      <p className="tagline">Ein tick-basiertes Weltraum-Strategiespiel</p>
      {hint && <p className="notice">{hint}</p>}

      <nav className="mode-tabs" aria-label="Spielmodus">
        <button className={mode === 'local' ? 'active' : undefined} aria-pressed={mode === 'local'} onClick={() => setMode('local')}>
          Einzelspieler
        </button>
        <button className={mode === 'online' ? 'active' : undefined} aria-pressed={mode === 'online'} onClick={() => setMode('online')}>
          Online
        </button>
      </nav>

      {mode === 'online' && online.error && (
        <p className="notice" role="alert">
          {ONLINE_TEXT[online.error]}
        </p>
      )}
      {mode === 'online' && online.savedRecord && (
        <div className="resume">
          <span>
            Gespeichertes Imperium <strong>{online.savedRecord.name}</strong> <span className="dim">auf {online.savedRecord.url}</span>
          </span>
          <button className="primary" onClick={online.onResume} disabled={connecting}>
            Fortsetzen
          </button>
          <button className="danger" onClick={online.onForget} disabled={connecting}>
            Vergessen
          </button>
        </div>
      )}

      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          if (mode === 'online') {
            online.onJoin({ url: serverUrl.trim(), name: playerName.trim() || 'Kommandant', race });
            return;
          }
          const parsed = Number.parseInt(seed, 10);
          onStart({
            playerName,
            race,
            opponents,
            // Zufälliger Seed im Frontend ist erlaubt; der Kern bleibt deterministisch.
            seed: Number.isFinite(parsed) ? parsed : Math.floor(Math.random() * 2 ** 32),
          });
        }}
      >
        <label className="field">
          <span>Name deines Imperiums</span>
          <input value={playerName} placeholder="Kommandant" maxLength={40} onChange={(e) => setPlayerName(e.target.value)} />
        </label>

        <fieldset className="races">
          <legend>Rasse</legend>
          {RACE_IDS.map((id) => (
            <label key={id} className={id === race ? 'race selected' : 'race'}>
              <input type="radio" name="race" value={id} checked={id === race} onChange={() => setRace(id)} />
              <strong>{RACES[id].name}</strong>
              <em>{RACES[id].description}</em>
              <ul>
                {raceBonusLines(id).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </label>
          ))}
        </fieldset>

        {mode === 'local' ? (
          <div className="row">
            <label className="field">
              <span>Gegner (KI)</span>
              <select value={opponents} onChange={(e) => setOpponents(Number(e.target.value))}>
                {Array.from({ length: MAX_OPPONENTS - MIN_OPPONENTS + 1 }, (_, i) => MIN_OPPONENTS + i).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Seed (optional)</span>
              <input value={seed} inputMode="numeric" placeholder="zufällig" onChange={(e) => setSeed(e.target.value)} />
            </label>
          </div>
        ) : (
          <div className="row">
            <label className="field">
              <span>Server</span>
              <input value={serverUrl} size={32} onChange={(e) => setServerUrl(e.target.value)} />
            </label>
          </div>
        )}

        <button className="primary big" type="submit" disabled={mode === 'online' && (connecting || serverUrl.trim() === '')}>
          {mode === 'local' ? 'Spiel starten' : connecting ? 'Verbinde …' : 'Partie beitreten'}
        </button>
      </form>
    </main>
  );
}
