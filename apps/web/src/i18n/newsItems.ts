/**
 * Punkte im Reiter „Neuigkeiten“ mit ihrer Art, wie die Abschnitte im CHANGELOG (Added, Changed, Fixed).
 * Die Bezeichnungen der Arten stehen in `news.kinds` der Sprachdateien.
 */
export const NEWS_KINDS = ['added', 'changed', 'fixed'] as const;
export type NewsKind = (typeof NEWS_KINDS)[number];

export interface NewsItem {
  kind: NewsKind;
  text: string;
}

export const added = (text: string): NewsItem => ({ kind: 'added', text });
export const changed = (text: string): NewsItem => ({ kind: 'changed', text });
export const fixed = (text: string): NewsItem => ({ kind: 'fixed', text });
