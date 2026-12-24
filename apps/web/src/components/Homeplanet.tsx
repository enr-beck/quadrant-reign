import { useRef, useState } from 'react';
import type { RaceId } from '@quadrant-reign/game-core';
import { discover, showEgg } from '../game/easterEggs';
import { useI18n } from '../i18n/I18nContext';
import { Homeworld } from './HomeworldArt';

/** So oft muss man anklopfen, bis die Heimatwelt antwortet */
const KNOCKS = 3;

/** Kleine Heimatwelt in der Werft (Phase 169): Wer mehrmals anklopft, bekommt einen Funkspruch, bei jeder Rasse einen anderen. */
export function Homeplanet({ race }: { race: RaceId }) {
  const { m } = useI18n();
  const knocks = useRef(0);
  const [turn, setTurn] = useState(0);
  const knock = () => {
    setTurn((n) => n + 1);
    if (++knocks.current % KNOCKS !== 0) return;
    showEgg({ kind: 'line', text: m.eggs.planet[race] });
    discover('planet');
  };
  return (
    <button type="button" className="egg-button home-planet" data-testid="home-planet" aria-label={m.eggs.planetLabel} onClick={knock}>
      <svg key={turn} className={`race-${race}${turn > 0 ? ' knocked' : ''}`} viewBox="-46 -12 116 104" aria-hidden="true">
        <Homeworld race={race} />
      </svg>
    </button>
  );
}
