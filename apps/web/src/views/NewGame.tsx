import { useState } from 'react';
import { RACE_IDS, RACES, type RaceId } from '@star-attack/game-core';
import type { LoadResult } from '../game/persistence';
import { MAX_OPPONENTS, MIN_OPPONENTS, type NewGameOptions } from '../game/setup';
import { raceBonusLines } from '../game/text';

const LOAD_HINT: Partial<Record<LoadResult['status'], string>> = {
  incompatible: 'Der gespeicherte Spielstand stammt aus einer älteren Version und wurde verworfen.',
  corrupt: 'Der gespeicherte Spielstand war beschädigt und wurde verworfen.',
};

export function NewGame({ onStart, loadStatus }: { onStart: (o: NewGameOptions) => void; loadStatus: LoadResult['status'] }) {
  const [playerName, setPlayerName] = useState('');
  const [race, setRace] = useState<RaceId>('terran');
  const [opponents, setOpponents] = useState(3);
  const [seed, setSeed] = useState('');

  const hint = LOAD_HINT[loadStatus];

  return (
    <main className="newgame">
      <h1 className="logo">STAR ATTACK 2</h1>
      <p className="tagline">Ein tick-basiertes Weltraum-Strategiespiel</p>
      {hint && <p className="notice">{hint}</p>}

      <form
        onSubmit={(ev) => {
          ev.preventDefault();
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

        <button className="primary big" type="submit">
          Spiel starten
        </button>
      </form>
    </main>
  );
}
