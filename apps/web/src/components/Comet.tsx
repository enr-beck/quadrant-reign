import { useEffect, useState } from 'react';
import { centerOf, createRotation, discover, showEgg } from '../game/easterEggs';
import { useI18n } from '../i18n/I18nContext';
import { useReducedMotion } from '../useReducedMotion';

/** So oft könnte ein Komet kommen, solange die Galaxie offen ist, und mit dieser Wahrscheinlichkeit kommt er */
const COMET_CHECK_MS = 40_000;
const COMET_CHANCE = 0.15;
const TAIL = ['var(--accent)', 'var(--light-2)'] as const;

/** Seltener Komet über der Galaxie (Phase 169); wer ihn erwischt, darf sich etwas wünschen. */
export function Comet() {
  const { m } = useI18n();
  const reduced = useReducedMotion();
  const [flying, setFlying] = useState(false);
  const [nextLine] = useState(() => createRotation());
  useEffect(() => {
    if (reduced) return;
    const handle = window.setInterval(() => {
      if (!document.hidden && Math.random() < COMET_CHANCE) setFlying(true);
    }, COMET_CHECK_MS);
    return () => window.clearInterval(handle);
  }, [reduced]);
  if (!flying || reduced) return null;
  return (
    <svg
      className="egg-comet"
      viewBox="0 0 120 40"
      data-testid="egg-comet"
      aria-hidden="true"
      onAnimationEnd={() => setFlying(false)}
      // Schon beim Drücken: Er bewegt sich
      onPointerDown={(event) => {
        showEgg({ kind: 'sparks', at: centerOf(event.currentTarget), colors: TAIL });
        showEgg({ kind: 'line', text: nextLine(m.eggs.comet) });
        discover('comet');
        setFlying(false);
      }}
    >
      <rect className="egg-area" width="120" height="40" />
      <path className="comet-tail" d="M102 12Q50 14 4 20 50 26 102 28z" />
      <path className="comet-tail" d="M102 15Q70 17 34 20 70 23 102 25z" />
      <circle className="comet-head" cx="104" cy="20" r="9" />
    </svg>
  );
}
