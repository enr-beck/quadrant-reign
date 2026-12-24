import { useRef, useState, type MouseEvent } from 'react';
import type { Emblem as EmblemData, RaceId } from '@quadrant-reign/game-core';
import { centerOf, createRotation, discover, showEgg } from '../game/easterEggs';
import { useI18n } from '../i18n/I18nContext';
import { useReducedMotion } from '../useReducedMotion';
import { Emblem, emblemColors } from './Emblem';

type CrestTrick = 'spin' | 'sparks' | 'shield' | 'fleet' | 'line';
const TRICKS: readonly CrestTrick[] = ['spin', 'sparks', 'shield', 'fleet', 'line'];
const CALM_TRICKS: readonly CrestTrick[] = ['line'];
/** Bei jedem so vielten Klick beschwert sich das Wappen */
const POLISHED_CLICKS = 12;

/** Eigenes Wappen in der Kommandozentrale: Beim Anklicken passiert reihum etwas anderes (Phase 169), das ganze Jahr. */
export function OwnCrest({ emblem, race }: { emblem: EmblemData; race: RaceId }) {
  const { m } = useI18n();
  const reduced = useReducedMotion();
  const [trick, setTrick] = useState<CrestTrick | null>(null);
  const [nextTrick] = useState(() => createRotation());
  const [nextLine] = useState(() => createRotation());
  const clicks = useRef(0);
  const click = (event: MouseEvent<HTMLButtonElement>) => {
    const at = centerOf(event.currentTarget);
    discover('crest');
    if (++clicks.current % POLISHED_CLICKS === 0) {
      setTrick('line');
      showEgg({ kind: 'line', text: m.eggs.crestPolished });
      return;
    }
    const now = nextTrick(reduced ? CALM_TRICKS : TRICKS);
    setTrick(now);
    if (now === 'sparks') showEgg({ kind: 'sparks', at, colors: emblemColors(emblem) });
    else if (now === 'fleet') showEgg({ kind: 'fleet', race, y: at.y });
    else if (now === 'line') showEgg({ kind: 'line', text: nextLine(m.eggs.crest) });
  };
  return (
    <button type="button" className="egg-button own-crest" data-testid="own-crest" data-trick={trick ?? undefined} onClick={click}>
      <Emblem emblem={emblem} size={40} label={m.emblem.title} />
    </button>
  );
}
