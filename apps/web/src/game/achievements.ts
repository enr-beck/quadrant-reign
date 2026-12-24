/** Achievements im Einzelspiel (Phase 170): gesammelt in diesem Browser über alle Partien. Online führt der Server sie am Konto. */
import {
  ACHIEVEMENT_IDS,
  ACHIEVEMENTS,
  getAchievementValues,
  isAchievementId,
  newAchievementTiers,
  type AchievementId,
  type AchievementTier,
  type AchievementValues,
  type EarnedAchievement,
  type EmpireId,
  type GameState,
} from '@quadrant-reign/game-core';
import { trySetItem, type StorageLike } from './persistence';

const ACHIEVEMENTS_KEY = 'quadrant-reign.achievements';

/** Neu erreichte Stufe für den Hinweis. */
export interface EarnedTier {
  id: AchievementId;
  tier: AchievementTier;
}

export interface AchievementProgress {
  earned: EarnedAchievement[];
  best: AchievementValues;
}

/** Achievements für die Ansichten, gleich für beide Modi. */
export interface AchievementsApi {
  /** Konto (alle Welten) oder dieser Browser (Einzelspiel) */
  scope: 'account' | 'browser';
  /** null, bis der Server geantwortet hat */
  progress: AchievementProgress | null;
  /** false: Imperium ohne Konto oder Server ohne Achievements */
  available: boolean;
  /** neu erreicht, für den Hinweis; jede Meldung ist ein neues Objekt */
  fresh: readonly EarnedTier[] | null;
  /** aktuellen Stand holen (online) */
  query: () => void;
}

/** Achievements, die es im Einzelspiel gibt. */
export const LOCAL_ACHIEVEMENT_IDS: readonly AchievementId[] = ACHIEVEMENT_IDS.filter((id) => !ACHIEVEMENTS[id].onlineOnly);

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

export function loadAchievements(storage: StorageLike | null): AchievementProgress {
  try {
    const stored: unknown = JSON.parse(storage?.getItem(ACHIEVEMENTS_KEY) ?? '{}');
    if (!isRecord(stored)) return { earned: [], best: {} };
    const earned = (Array.isArray(stored.earned) ? stored.earned : []).filter(
      (e): e is EarnedAchievement => isRecord(e) && isAchievementId(e.id) && Number.isInteger(e.tier) && typeof e.at === 'number',
    );
    const best = Object.entries(isRecord(stored.best) ? stored.best : {}).filter(([id, value]) => isAchievementId(id) && typeof value === 'number');
    return { earned: earned.map(({ id, tier, at }) => ({ id, tier, at, world: null })), best: Object.fromEntries(best) };
  } catch {
    return { earned: [], best: {} };
  }
}

export function saveAchievements(storage: StorageLike | null, { earned, best }: AchievementProgress): void {
  if (storage) trySetItem(storage, ACHIEVEMENTS_KEY, JSON.stringify({ earned: earned.map(({ id, tier, at }) => ({ id, tier, at })), best }));
}

/** Verrechnet den Spielstand mit dem bisher Erreichten; ohne Verbesserung bleibt `progress` dasselbe Objekt. */
export function collectAchievements(progress: AchievementProgress, state: GameState, playerId: EmpireId, now: number): { progress: AchievementProgress; fresh: EarnedTier[] } {
  const values = getAchievementValues(state, [playerId]).get(playerId) ?? {};
  const improved = LOCAL_ACHIEVEMENT_IDS.filter((id) => (values[id] ?? 0) > (progress.best[id] ?? 0));
  if (improved.length === 0) return { progress, fresh: [] };
  const best = { ...progress.best };
  const fresh: EarnedTier[] = [];
  for (const id of improved) {
    const value = values[id]!;
    for (const tier of newAchievementTiers(id, best[id] ?? 0, value)) fresh.push({ id, tier });
    best[id] = value;
  }
  return { progress: { earned: [...progress.earned, ...fresh.map((e) => ({ ...e, at: now, world: null }))], best }, fresh };
}
