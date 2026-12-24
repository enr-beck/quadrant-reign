import { useState, type CSSProperties, type MouseEvent } from 'react';
import { centerOf, createRotation, discover, showEgg } from '../game/easterEggs';
import { useI18n } from '../i18n/I18nContext';
import { useReducedMotion } from '../useReducedMotion';
import { useWinter } from '../useWinter';

type HatTrick = 'hop' | 'color' | 'gift' | 'launch' | 'line' | 'sleigh' | 'snow';
const TRICKS: readonly HatTrick[] = ['hop', 'color', 'gift', 'launch', 'line', 'sleigh', 'snow'];
/** Ohne Bewegung bleiben Farbe und Spruch */
const CALM_TRICKS: readonly HatTrick[] = ['color', 'line'];
/** Farben der Lichterkette, danach wieder Rot (0) */
const COLORS = [0, 3, 4, 2] as const;
const SNOW = ['var(--snow)', 'var(--snow-shade)'] as const;

/** Weihnachtsmütze; das Elternelement legt über CSS fest, wo sie sitzt. Beim Anklicken passiert reihum etwas anderes (Phase 169). */
export function SantaHat() {
  const { festive } = useWinter();
  const { m } = useI18n();
  const reduced = useReducedMotion();
  const [trick, setTrick] = useState<HatTrick | null>(null);
  const [color, setColor] = useState(0);
  const [nextTrick] = useState(() => createRotation());
  const [nextLine] = useState(() => createRotation());
  if (!festive) return null;
  const click = (event: MouseEvent<SVGSVGElement>) => {
    // Auf dem Schriftzug sitzt die Mütze in einem Link; im Handy-Menü öffnet der Knopf darunter trotzdem seine Gruppe
    event.preventDefault();
    const at = centerOf(event.currentTarget);
    const now = nextTrick(reduced ? CALM_TRICKS : TRICKS);
    setTrick(now);
    discover('hat');
    if (now === 'color') setColor((c) => (c + 1) % COLORS.length);
    else if (now === 'gift') showEgg({ kind: 'gifts', from: at, count: 1 });
    else if (now === 'line') showEgg({ kind: 'line', text: nextLine(m.eggs.hat) });
    else if (now === 'sleigh') showEgg({ kind: 'sleigh' });
    else if (now === 'snow') showEgg({ kind: 'sparks', at, colors: SNOW });
  };
  const light = COLORS[color];
  const style = light ? ({ '--hat': `var(--light-${light})`, '--hat-dark': `color-mix(in srgb, var(--light-${light}) 70%, var(--bg))` } as CSSProperties) : undefined;
  return (
    <svg className="santa-hat" viewBox="0 0 44 36" data-testid="santa-hat" data-trick={trick ?? undefined} style={style} aria-hidden="true" onClick={click}>
      {/* Etwas größer als die Mütze, damit sie auch mit dem Finger zu treffen ist */}
      <rect className="egg-area" x="-6" y="-8" width="56" height="46" />
      <path className="winter-red" d="M6 28C8 12 20 2 32 5 39 7 41 14 40 20 36 15 33 15 32 17L36 28z" />
      <path className="winter-red-dark" d="M32 17C33 15 36 15 40 20 41 14 39 7 32 5 35 9 34 13 32 17zM22 28C22 20 26 17 32 17L36 28z" />
      <circle className="winter-white" cx="40" cy="22" r="4.5" />
      <path className="winter-white-shade" d="M36 24a4.5 4.5 0 0 0 8-2 6 6 0 0 1-8 2z" />
      <rect className="winter-white" x="2" y="26" width="38" height="8" rx="4" />
      <path className="winter-white-shade" d="M3 31a4 4 0 0 0 3 3H36a4 4 0 0 0 4-3Q22 34 3 31z" />
    </svg>
  );
}
