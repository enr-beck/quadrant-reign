/** Sammelalbum der Verstecke (Phase 169): welche der Spieler in diesem Browser schon gefunden hat. */
import { trySetItem, type StorageLike } from './persistence';

export const FIND_IDS = ['hat', 'crest', 'planet', 'comet', 'credits', 'parade', 'sleigh', 'gift', 'tree', 'dome', 'rocket', 'moon', 'fireworks', 'dance', 'snowball'] as const;
export type FindId = (typeof FIND_IDS)[number];

const FINDS_KEY = 'quadrant-reign.finds';

export function loadFinds(storage: StorageLike | null): FindId[] {
  try {
    const stored: unknown = JSON.parse(storage?.getItem(FINDS_KEY) ?? '[]');
    return Array.isArray(stored) ? FIND_IDS.filter((id) => stored.includes(id)) : [];
  } catch {
    return [];
  }
}

/** Trägt einen Fund ein. Liefert die Zahl aller Funde, oder null, wenn er schon im Album steht oder sich nicht merken lässt. */
export function addFind(storage: StorageLike | null, id: FindId): number | null {
  const finds = loadFinds(storage);
  if (!storage || finds.includes(id)) return null;
  return trySetItem(storage, FINDS_KEY, JSON.stringify([...finds, id])) ? finds.length + 1 : null;
}
