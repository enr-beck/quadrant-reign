/**
 * Versionen für den Reiter „Neuigkeiten“ (neueste zuerst). Die Texte stehen in den Sprachdateien
 * (`newsEntries` in i18n/<sprache>/newsEntries.ts), die ausführliche Fassung in CHANGELOG.md.
 */
import type { StorageLike } from './game/persistence';
import type { NewsEntries } from './i18n/de/newsEntries';

export type NewsVersion = keyof NewsEntries;

export interface NewsRelease {
  version: NewsVersion;
  /**
   * Zeitpunkt des Commits, mit dem die Version fertig wurde (`git log --format=%cI`), als ISO-Zeit mit
   * Zeitzone. Daraus kommen Datum (CHANGELOG) und Uhrzeit (Anzeige in der Zeitzone des Spielers).
   */
  published: string;
  /**
   * Größere Neuerung (neue Inhalte oder Spielweisen, keine Korrekturen, kein Balancing). softcapgames.com zeigt die
   * neuesten drei mit Titel und erstem Punkt, der also für sich verständlich sein muss.
   */
  highlight?: true;
}

export const NEWS: readonly NewsRelease[] = [
  { version: '0.116.1', published: '2027-01-01T02:56:18+01:00' },
  { version: '0.116.0', published: '2027-01-01T02:16:43+01:00' },
  { version: '0.115.0', published: '2026-12-31T19:56:39+01:00' },
  { version: '0.114.2', published: '2026-12-31T03:30:05+01:00' },
  { version: '0.114.1', published: '2026-12-29T21:19:31+01:00' },
  { version: '0.114.0', published: '2026-12-28T21:20:48+01:00', highlight: true },
  { version: '0.113.1', published: '2026-12-24T02:19:30+01:00' },
  { version: '0.113.0', published: '2026-12-24T01:27:29+01:00', highlight: true },
  { version: '0.112.5', published: '2026-12-23T20:00:25+01:00' },
  { version: '0.112.4', published: '2026-12-23T17:21:05+01:00' },
  { version: '0.112.3', published: '2026-12-23T15:54:58+01:00' },
  { version: '0.112.2', published: '2026-12-23T13:45:34+01:00' },
  { version: '0.112.1', published: '2026-12-23T12:50:00+01:00' },
  { version: '0.112.0', published: '2026-12-21T23:37:35+01:00' },
  { version: '0.111.0', published: '2026-12-20T18:51:46+01:00' },
  { version: '0.110.2', published: '2026-12-20T18:12:03+01:00' },
  { version: '0.110.1', published: '2026-12-20T16:50:53+01:00' },
  { version: '0.110.0', published: '2026-12-20T16:20:45+01:00' },
  { version: '0.109.1', published: '2026-12-20T15:48:11+01:00' },
  { version: '0.109.0', published: '2026-12-20T13:37:24+01:00' },
  { version: '0.108.1', published: '2026-12-20T12:53:20+01:00' },
  { version: '0.108.0', published: '2026-12-20T12:41:18+01:00' },
  { version: '0.107.0', published: '2026-12-19T03:20:00+01:00' },
  { version: '0.106.1', published: '2026-12-17T01:07:00+01:00' },
  { version: '0.106.0', published: '2026-12-17T00:15:00+01:00' },
  { version: '0.105.0', published: '2026-12-16T23:16:00+01:00' },
  { version: '0.104.0', published: '2026-12-16T21:36:04+01:00' },
  { version: '0.103.0', published: '2026-12-16T19:26:39+01:00', highlight: true },
  { version: '0.102.1', published: '2026-12-16T18:40:21+01:00' },
  { version: '0.102.0', published: '2026-12-16T02:09:02+01:00' },
  { version: '0.101.0', published: '2026-12-16T00:33:02+01:00' },
  { version: '0.100.0', published: '2026-12-15T23:08:47+01:00' },
  { version: '0.99.0', published: '2026-12-15T21:53:52+01:00' },
  { version: '0.98.0', published: '2026-12-15T20:43:06+01:00' },
  { version: '0.97.1', published: '2026-12-14T21:55:45+01:00' },
  { version: '0.97.0', published: '2026-12-14T20:37:47+01:00' },
  { version: '0.96.0', published: '2026-12-14T18:36:53+01:00' },
  { version: '0.95.0', published: '2026-12-14T03:45:13+01:00' },
  { version: '0.94.0', published: '2026-12-14T03:21:41+01:00' },
  { version: '0.93.0', published: '2026-12-14T01:52:00+01:00' },
  { version: '0.92.2', published: '2026-12-14T01:35:00+01:00' },
  { version: '0.92.1', published: '2026-12-14T01:22:00+01:00' },
  { version: '0.92.0', published: '2026-12-14T00:45:00+01:00' },
  { version: '0.91.6', published: '2026-12-14T00:21:00+01:00' },
  { version: '0.91.5', published: '2026-12-13T23:57:00+01:00' },
  { version: '0.91.4', published: '2026-12-13T23:43:00+01:00' },
  { version: '0.91.3', published: '2026-12-13T23:32:00+01:00' },
  { version: '0.91.2', published: '2026-12-13T23:17:00+01:00' },
  { version: '0.91.1', published: '2026-12-13T22:50:00+01:00' },
  { version: '0.91.0', published: '2026-12-13T22:34:00+01:00' },
  { version: '0.90.5', published: '2026-12-13T22:25:00+01:00' },
  { version: '0.90.4', published: '2026-12-13T20:53:00+01:00' },
  { version: '0.90.3', published: '2026-12-13T20:17:00+01:00' },
  { version: '0.90.2', published: '2026-12-13T19:56:00+01:00' },
  { version: '0.90.1', published: '2026-12-13T19:17:00+01:00' },
  { version: '0.90.0', published: '2026-12-13T14:05:00+01:00' },
  { version: '0.89.0', published: '2026-12-12T21:25:00+01:00' },
  { version: '0.88.1', published: '2026-12-12T20:10:00+01:00' },
  { version: '0.88.0', published: '2026-12-12T19:20:00+01:00' },
  { version: '0.87.0', published: '2026-12-12T06:10:00+01:00' },
  { version: '0.86.0', published: '2026-12-12T05:46:00+01:00' },
  { version: '0.85.0', published: '2026-12-12T05:04:00+01:00' },
  { version: '0.84.1', published: '2026-12-12T04:19:10+01:00' },
  { version: '0.84.0', published: '2026-12-12T04:08:32+01:00' },
  { version: '0.83.0', published: '2026-12-12T03:40:00+01:00' },
  { version: '0.82.0', published: '2026-12-12T03:22:44+01:00' },
  { version: '0.81.1', published: '2026-12-12T03:11:11+01:00' },
  { version: '0.81.0', published: '2026-12-12T02:57:07+01:00' },
  { version: '0.80.2', published: '2026-12-12T02:20:00+01:00' },
  { version: '0.80.1', published: '2026-12-12T02:05:00+01:00' },
  { version: '0.80.0', published: '2026-12-12T01:45:00+01:00' },
  { version: '0.79.0', published: '2026-12-12T01:35:00+01:00' },
  { version: '0.78.1', published: '2026-12-12T01:05:00+01:00' },
  { version: '0.78.0', published: '2026-12-12T01:00:00+01:00' },
  { version: '0.77.0', published: '2026-12-12T00:40:00+01:00' },
  { version: '0.76.1', published: '2026-12-12T00:10:00+01:00' },
  { version: '0.76.0', published: '2026-12-11T23:40:00+01:00' },
  { version: '0.75.0', published: '2026-12-11T23:00:00+01:00' },
  { version: '0.74.3', published: '2026-12-11T22:05:00+01:00' },
  { version: '0.74.2', published: '2026-12-11T21:50:00+01:00' },
  { version: '0.74.1', published: '2026-12-11T21:30:00+01:00' },
  { version: '0.74.0', published: '2026-12-11T21:20:00+01:00' },
  { version: '0.73.0', published: '2026-12-11T20:35:00+01:00' },
  { version: '0.72.0', published: '2026-12-11T19:37:00+01:00' },
  { version: '0.71.1', published: '2026-12-11T14:35:00+01:00' },
  { version: '0.71.0', published: '2026-12-11T14:30:00+01:00' },
  { version: '0.70.0', published: '2026-12-11T14:10:00+01:00' },
  { version: '0.69.1', published: '2026-12-11T13:50:00+01:00' },
  { version: '0.69.0', published: '2026-12-11T13:40:00+01:00' },
  { version: '0.68.0', published: '2026-12-11T13:15:00+01:00' },
  { version: '0.67.1', published: '2026-12-11T12:30:00+01:00' },
  { version: '0.67.0', published: '2026-12-11T12:15:00+01:00' },
  { version: '0.66.0', published: '2026-12-10T22:30:00+01:00' },
  { version: '0.65.0', published: '2026-12-10T21:30:00+01:00' },
  { version: '0.64.0', published: '2026-12-10T19:30:00+01:00' },
  { version: '0.63.5', published: '2026-12-10T16:30:00+01:00' },
  { version: '0.63.4', published: '2026-12-10T16:00:00+01:00' },
  { version: '0.63.3', published: '2026-12-10T13:30:00+01:00' },
  { version: '0.63.2', published: '2026-12-09T23:00:00+01:00' },
  { version: '0.63.1', published: '2026-12-09T09:55:00+01:00' },
  { version: '0.63.0', published: '2026-12-09T09:35:00+01:00' },
  { version: '0.62.0', published: '2026-12-09T08:55:00+01:00' },
  { version: '0.61.2', published: '2026-12-09T08:40:00+01:00' },
  { version: '0.61.1', published: '2026-12-09T08:21:00+01:00' },
  { version: '0.61.0', published: '2026-12-09T08:10:00+01:00' },
  { version: '0.60.4', published: '2026-12-09T07:45:00+01:00' },
  { version: '0.60.3', published: '2026-12-09T07:29:00+01:00' },
  { version: '0.60.2', published: '2026-12-09T07:21:00+01:00' },
  { version: '0.60.1', published: '2026-12-09T07:15:00+01:00' },
  { version: '0.60.0', published: '2026-12-09T06:37:23+01:00' },
  { version: '0.59.0', published: '2026-12-09T06:05:57+01:00' },
  { version: '0.58.0', published: '2026-12-09T05:56:25+01:00' },
  { version: '0.57.2', published: '2026-12-09T05:45:31+01:00' },
  { version: '0.57.1', published: '2026-12-09T05:41:28+01:00' },
  { version: '0.57.0', published: '2026-12-09T05:35:00+01:00' },
  { version: '0.56.1', published: '2026-12-09T05:22:00+01:00' },
  { version: '0.56.0', published: '2026-12-09T05:00:00+01:00' },
  { version: '0.55.0', published: '2026-12-09T04:37:00+01:00' },
  { version: '0.54.1', published: '2026-12-09T04:23:00+01:00' },
  { version: '0.54.0', published: '2026-12-09T04:16:00+01:00' },
  { version: '0.53.1', published: '2026-12-09T04:10:00+01:00' },
  { version: '0.53.0', published: '2026-12-09T03:40:00+01:00' },
  { version: '0.52.0', published: '2026-12-09T03:30:00+01:00' },
  { version: '0.51.0', published: '2026-12-09T03:20:00+01:00' },
  { version: '0.50.0', published: '2026-12-09T02:55:00+01:00' },
  { version: '0.49.0', published: '2026-12-09T01:30:00+01:00' },
  { version: '0.48.1', published: '2026-12-09T01:15:00+01:00' },
  { version: '0.48.0', published: '2026-12-09T01:00:00+01:00' },
  { version: '0.47.1', published: '2026-12-09T00:45:00+01:00' },
  { version: '0.47.0', published: '2026-12-08T23:45:00+01:00' },
  { version: '0.46.0', published: '2026-12-08T23:30:00+01:00' },
  { version: '0.45.2', published: '2026-12-08T23:10:00+01:00' },
  { version: '0.45.1', published: '2026-12-08T23:00:00+01:00' },
  { version: '0.45.0', published: '2026-12-08T22:30:00+01:00' },
  { version: '0.44.4', published: '2026-12-08T22:00:00+01:00' },
  { version: '0.44.3', published: '2026-12-08T21:30:00+01:00' },
  { version: '0.44.2', published: '2026-12-08T21:00:00+01:00' },
  { version: '0.44.1', published: '2026-12-08T20:30:00+01:00' },
  { version: '0.44.0', published: '2026-12-08T20:00:00+01:00' },
  { version: '0.43.0', published: '2026-12-08T19:00:00+01:00' },
  { version: '0.42.0', published: '2026-12-08T18:00:00+01:00' },
  { version: '0.41.3', published: '2026-12-08T17:30:00+01:00' },
  { version: '0.41.2', published: '2026-12-08T16:30:00+01:00' },
  { version: '0.41.1', published: '2026-12-08T15:30:00+01:00' },
  { version: '0.41.0', published: '2026-12-08T14:40:00+01:00' },
  { version: '0.40.1', published: '2026-12-08T02:18:00+01:00' },
  { version: '0.40.0', published: '2026-12-08T01:15:00+01:00' },
  { version: '0.39.0', published: '2026-12-08T00:31:00+01:00' },
  { version: '0.38.2', published: '2026-12-07T22:08:00+01:00' },
  { version: '0.38.1', published: '2026-12-07T21:30:00+01:00' },
  { version: '0.38.0', published: '2026-12-07T20:09:00+01:00' },
  { version: '0.37.0', published: '2026-12-07T17:47:00+01:00' },
  { version: '0.36.0', published: '2026-12-07T16:35:00+01:00' },
  { version: '0.35.0', published: '2026-12-07T15:50:00+01:00' },
  { version: '0.34.0', published: '2026-12-07T15:45:00+01:00' },
  { version: '0.33.0', published: '2026-12-06T23:15:00+01:00' },
  { version: '0.32.0', published: '2026-12-06T22:07:00+01:00' },
  { version: '0.31.0', published: '2026-12-06T20:45:00+01:00' },
  { version: '0.30.0', published: '2026-12-06T19:45:00+01:00' },
  { version: '0.29.0', published: '2026-12-06T05:46:03+01:00' },
  { version: '0.28.0', published: '2026-12-06T05:02:44+01:00' },
  { version: '0.27.0', published: '2026-12-06T03:44:16+01:00' },
  { version: '0.26.0', published: '2026-12-06T02:50:00+01:00' },
  { version: '0.25.0', published: '2026-12-06T02:13:13+01:00' },
  { version: '0.24.0', published: '2026-12-06T01:35:23+01:00' },
  { version: '0.23.0', published: '2026-12-06T01:00:35+01:00' },
  { version: '0.22.0', published: '2026-12-06T00:27:06+01:00' },
  { version: '0.21.0', published: '2026-12-06T00:00:55+01:00' },
  { version: '0.20.0', published: '2026-12-05T23:11:29+01:00' },
  { version: '0.19.0', published: '2026-12-05T22:21:37+01:00' },
  { version: '0.18.0', published: '2026-12-05T21:53:15+01:00' },
  { version: '0.17.0', published: '2026-12-05T21:21:49+01:00' },
  { version: '0.16.0', published: '2026-12-05T21:04:59+01:00' },
  { version: '0.15.0', published: '2026-12-05T20:46:24+01:00' },
  { version: '0.14.0', published: '2026-12-05T20:24:19+01:00' },
  { version: '0.13.0', published: '2026-12-05T18:24:52+01:00' },
  { version: '0.12.0', published: '2026-12-05T18:05:49+01:00' },
  { version: '0.11.0', published: '2026-12-05T17:57:06+01:00' },
  { version: '0.10.0', published: '2026-12-05T17:46:27+01:00' },
  { version: '0.9.0', published: '2026-12-05T17:34:52+01:00' },
  { version: '0.8.0', published: '2026-12-05T17:19:26+01:00' },
  { version: '0.7.0', published: '2026-12-05T17:06:45+01:00' },
  { version: '0.6.0', published: '2026-12-05T16:52:29+01:00' },
  { version: '0.5.0', published: '2026-12-05T14:43:35+01:00' },
  { version: '0.4.0', published: '2026-12-05T14:26:32+01:00' },
  { version: '0.3.0', published: '2026-12-05T13:44:51+01:00' },
  { version: '0.2.0', published: '2026-12-05T13:22:38+01:00' },
  { version: '0.1.0', published: '2026-12-05T12:48:24+01:00' },
];

/** Datum der Veröffentlichung (JJJJ-MM-TT) in der Zeitzone des Commits, wie im CHANGELOG */
export function releaseDate(release: NewsRelease): string {
  return release.published.slice(0, 10);
}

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

/** -1, 0 oder 1 nach den Zahlen der Version */
function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return Math.sign(diff);
  }
  return 0;
}

/** Eine ältere Oberfläche (Phase 165: je Welt eine eigene Version) setzt den Merker nicht zurück. */
export function markNewsSeen(storage: StorageLike | null): void {
  try {
    if (!hasUnseenNews(loadSeenVersion(storage))) return;
    storage?.setItem(NEWS_SEEN_KEY, LATEST_VERSION);
  } catch {
    // Speicher voll oder gesperrt: Hinweis erscheint beim nächsten Start erneut
  }
}

/** Gibt es Einträge, die noch nicht gesehen wurden? (auch beim allerersten Start) */
export function hasUnseenNews(seen: string | null): boolean {
  return seen === null || compareVersions(seen, LATEST_VERSION) < 0;
}
