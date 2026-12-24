import { useEffect, useMemo, useRef, useState } from 'react';
import { collectAchievements, loadAchievements, saveAchievements, type AchievementsApi, type EarnedTier } from './achievements';
import type { Session, StorageLike } from './persistence';

const nothing = () => {};

/** Sammelt die Achievements des Einzelspiels nach jeder Änderung am Spielstand (Phase 170). */
export function useLocalAchievements(session: Session | null, storage: () => StorageLike | null): AchievementsApi {
  const [progress, setProgress] = useState(() => loadAchievements(storage()));
  const [fresh, setFresh] = useState<readonly EarnedTier[] | null>(null);
  const progressRef = useRef(progress);
  useEffect(() => {
    if (!session) return;
    const next = collectAchievements(progressRef.current, session.state, session.playerId, Date.now());
    if (next.progress === progressRef.current) return;
    progressRef.current = next.progress;
    setProgress(next.progress);
    saveAchievements(storage(), next.progress);
    if (next.fresh.length > 0) setFresh(next.fresh);
  }, [session, storage]);
  return useMemo(() => ({ scope: 'browser', progress, available: true, fresh, query: nothing }), [progress, fresh]);
}
