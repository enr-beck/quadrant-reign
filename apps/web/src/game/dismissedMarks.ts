/**
 * Ausgeblendete Hinweise je Partie im localStorage (Racherecht Phase 105, Flotte im Anflug Phase 128):
 * unter `storageKey` ein Objekt Partie-Schlüssel → Liste von Markierungen.
 */
import type { StorageLike } from './persistence';

function loadAll(storage: StorageLike, storageKey: string): Record<string, string[]> {
  try {
    const raw = storage.getItem(storageKey);
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    const result: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(value) && value.every((v) => typeof v === 'string')) {
        Object.defineProperty(result, key, { value, enumerable: true, writable: true, configurable: true });
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function loadDismissedMarks(storage: StorageLike, storageKey: string, key: string): string[] {
  const all = loadAll(storage, storageKey);
  return Object.prototype.hasOwnProperty.call(all, key) ? all[key]! : [];
}

export function saveDismissedMarks(storage: StorageLike, storageKey: string, key: string, marks: string[]): void {
  const all = loadAll(storage, storageKey);
  Object.defineProperty(all, key, { value: marks, enumerable: true, writable: true, configurable: true });
  try {
    storage.setItem(storageKey, JSON.stringify(all));
  } catch {
    // Speicher voll oder gesperrt: der Hinweis erscheint dann nach dem Neuladen erneut
  }
}
