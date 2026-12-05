/**
 * Versionen für den Reiter „Neuigkeiten“ (neueste zuerst). Die Texte stehen in den Sprachdateien
 * (`news.entries`), die ausführliche Fassung in CHANGELOG.md.
 */
import type { StorageLike } from './game/persistence';
import type { Messages } from './i18n/de';

export type NewsVersion = keyof Messages['news']['entries'];

export interface NewsRelease {
  version: NewsVersion;
  /** ISO-Datum (JJJJ-MM-TT) */
  date: string;
}

export const NEWS: readonly NewsRelease[] = [
  { version: '0.17.0', date: '2026-12-05' },
  { version: '0.16.0', date: '2026-12-05' },
  { version: '0.15.0', date: '2026-12-05' },
  { version: '0.14.0', date: '2026-12-05' },
  { version: '0.13.0', date: '2026-12-05' },
  { version: '0.12.0', date: '2026-12-05' },
  { version: '0.11.0', date: '2026-12-05' },
  { version: '0.10.0', date: '2026-12-05' },
  { version: '0.9.0', date: '2026-12-05' },
  { version: '0.8.0', date: '2026-12-05' },
  { version: '0.7.0', date: '2026-12-05' },
  { version: '0.6.0', date: '2026-12-05' },
  { version: '0.5.0', date: '2026-12-05' },
  { version: '0.4.0', date: '2026-12-05' },
  { version: '0.3.0', date: '2026-12-05' },
  { version: '0.2.0', date: '2026-12-05' },
  { version: '0.1.0', date: '2026-12-05' },
];

export const LATEST_VERSION: NewsVersion = NEWS[0]!.version;

/** Zuletzt im Reiter „Neuigkeiten“ gesehene Version. */
export const NEWS_SEEN_KEY = 'quadrant-reign.news-seen';

export function loadSeenVersion(storage: StorageLike | null): string | null {
  try {
    return storage?.getItem(NEWS_SEEN_KEY) ?? null;
  } catch {
    return null;
  }
}

export function markNewsSeen(storage: StorageLike | null): void {
  try {
    storage?.setItem(NEWS_SEEN_KEY, LATEST_VERSION);
  } catch {
    // Speicher voll oder gesperrt: Hinweis erscheint beim nächsten Start erneut
  }
}

/** Gibt es Einträge, die noch nicht gesehen wurden? (auch beim allerersten Start) */
export function hasUnseenNews(seen: string | null): boolean {
  return seen !== LATEST_VERSION;
}
