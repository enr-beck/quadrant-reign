/**
 * Punkte im Reiter „Neuigkeiten“ mit ihrer Art, wie die Abschnitte im CHANGELOG (Added, Changed, Fixed).
 * Die Bezeichnungen der Arten stehen in `news.kinds` der Sprachdateien.
 */
export const NEWS_KINDS = ['added', 'changed', 'fixed'] as const;
export type NewsKind = (typeof NEWS_KINDS)[number];

/**
 * Geänderter Spielwert, in den Neuigkeiten als „Bezeichnung · vorher → jetzt“ gezeigt. Lohnt sich ab zwei Werten
 * in einem Punkt; ein einzelner Wert steht besser im Satz. Alter und neuer Wert sind fertiger Anzeigetext (z. B. `15 %`).
 */
export interface NewsValue {
  label: string;
  before: string;
  after: string;
}

export interface NewsItem {
  kind: NewsKind;
  text: string;
  /** Gegenüberstellung alter und neuer Werte unter dem Text. */
  values?: readonly NewsValue[];
}

const item = (kind: NewsKind, text: string, values?: readonly NewsValue[]): NewsItem =>
  values ? { kind, text, values } : { kind, text };

export const added = (text: string, values?: readonly NewsValue[]): NewsItem => item('added', text, values);
export const changed = (text: string, values?: readonly NewsValue[]): NewsItem => item('changed', text, values);
export const fixed = (text: string, values?: readonly NewsValue[]): NewsItem => item('fixed', text, values);

/** Kurzform für einen geänderten Wert: `value('Bergungsträger', '15 %', '30 %')`. */
export const value = (label: string, before: string, after: string): NewsValue => ({ label, before, after });
