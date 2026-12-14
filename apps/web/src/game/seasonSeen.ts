/**
 * Zuletzt gesehene Season je Server (Phase 125): Der Client merkt sich den Start der Season, die er zuletzt gesehen
 * hat. Kommt ein anderer Start an, hat seit dem letzten Besuch eine neue Season begonnen – auch wenn der Browser beim
 * Wechsel nicht verbunden war. Der erste Besuch auf einem Server zählt nicht als Wechsel.
 */
import type { StorageLike } from './persistence';

export const SEASON_SEEN_KEY = 'quadrant-reign.seasonSeen';

function readAll(storage: StorageLike): Record<string, unknown> {
  try {
    const raw = storage.getItem(SEASON_SEEN_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/**
 * Start der aktuellen Season für diesen Server merken. Gibt true zurück, wenn vorher eine andere Season gemerkt war
 * (Hinweis „Neue Season gestartet“).
 */
export function noteSeason(storage: StorageLike, serverUrl: string, startedAt: number): boolean {
  const all = readAll(storage);
  const previous = Object.prototype.hasOwnProperty.call(all, serverUrl) ? all[serverUrl] : undefined;
  if (previous === startedAt) return false;
  Object.defineProperty(all, serverUrl, { value: startedAt, enumerable: true, writable: true, configurable: true });
  try {
    storage.setItem(SEASON_SEEN_KEY, JSON.stringify(all));
  } catch {
    // Speicher voll oder gesperrt: dann erscheint der Hinweis beim nächsten Mal erneut bzw. gar nicht
  }
  return typeof previous === 'number' && Number.isFinite(previous);
}
