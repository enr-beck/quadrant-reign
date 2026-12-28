import { useEffect, useState } from 'react';
import { ACHIEVEMENTS } from '@quadrant-reign/game-core';
import type { EarnedTier } from '../game/achievements';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';
import { Medal } from './Medal';

/** So lange bleibt der Hinweis auf neue Achievements stehen. */
const ACHIEVEMENT_TOAST_MS = 12_000;

/** Hinweis auf neu erreichte Achievements (Phase 170): eines mit Namen und Stufe, mehrere als Zahl. */
export function AchievementToast({ fresh, navigate }: { fresh: readonly EarnedTier[] | null; navigate: Navigate }) {
  const { m } = useI18n();
  const t = m.achievements;
  const [dismissed, setDismissed] = useState<readonly EarnedTier[] | null>(null);
  useEffect(() => {
    if (!fresh) return;
    const handle = window.setTimeout(() => setDismissed(fresh), ACHIEVEMENT_TOAST_MS);
    return () => window.clearTimeout(handle);
  }, [fresh]);
  const top = fresh?.reduce<EarnedTier | null>((best, e) => (best && best.tier >= e.tier ? best : e), null);
  if (!fresh || !top || dismissed === fresh) return null;
  const sameAchievement = fresh.every((e) => e.id === top.id);
  const tierName = ACHIEVEMENTS[top.id].kind === 'single' ? null : t.tiers[top.tier];
  return (
    <div className="toast good" data-testid="achievement-toast">
      <Medal tier={top.tier} earned />
      <span className="toast-text">{sameAchievement ? <><strong>{t.toastTitle}</strong> {t.toastOne(t.names[top.id], tierName)}</> : <strong>{t.toastMany(fresh.length)}</strong>}</span>
      <span className="toast-actions">
        <button
          type="button"
          onClick={() => {
            setDismissed(fresh);
            navigate('achievements');
          }}
        >
          {t.toastOpen}
        </button>
        <button type="button" className="icon" aria-label={m.notify.dismiss} title={m.notify.dismiss} onClick={() => setDismissed(fresh)}>
          ✕
        </button>
      </span>
    </div>
  );
}
