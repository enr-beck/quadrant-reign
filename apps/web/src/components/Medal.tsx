import type { AchievementTier } from '@quadrant-reign/game-core';

/** Abzeichen einer Stufe: farbig, wenn erreicht, sonst nur als Umriss. Reine Zierde, der Text daneben sagt dasselbe. */
export function Medal({ tier, earned }: { tier: AchievementTier; earned: boolean }) {
  return (
    <svg className={`medal tier-${tier}${earned ? ' earned' : ''}`} viewBox="0 0 24 24" aria-hidden="true">
      <path className="medal-ribbon" d="M8 13.5 6 22l6-3 6 3-2-8.5" />
      <circle className="medal-disc" cx="12" cy="9" r="7" />
      <path className="medal-star" d="m12 5 1.2 2.6 2.8.3-2.1 1.9.6 2.8L12 11.2l-2.5 1.4.6-2.8L8 7.9l2.8-.3z" />
    </svg>
  );
}
