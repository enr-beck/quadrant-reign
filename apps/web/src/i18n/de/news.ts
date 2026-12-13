/**
 * Rahmen des Reiters „Neuigkeiten“. Teil der deutschen Texte, zusammengesetzt in ../de.ts.
 * Die Einträge je Version stehen in newsEntries.ts und werden erst beim Öffnen des Reiters geladen.
 */
import type { NewsKind } from '../newsItems.ts';

export const news = {
  intro: 'Was sich im Spiel geändert hat, neueste Version zuerst.',
  newBadge: 'neu',
  newHint: 'Es gibt ungelesene Neuigkeiten',
  version: (version: string) => `Version ${version}`,
  latest: 'aktuell',
  loading: 'Neuigkeiten werden geladen …',
  loadFailed: 'Die Neuigkeiten konnten nicht geladen werden. Bitte prüfe deine Verbindung.',
  retry: 'Erneut versuchen',
  /** Ältere Versionen sind eingeklappt (0.90.1) */
  expandAll: 'Alle aufklappen',
  collapseAll: 'Alle einklappen',
  pager: {
    label: 'Seiten der Neuigkeiten',
    previous: '‹ Vorherige',
    next: 'Nächste ›',
    page: (page: string, total: string) => `Seite ${page} von ${total}`,
    range: (from: string, to: string) => (from === to ? `v${from}` : `v${from} bis v${to}`),
  },
  values: {
    label: 'Geänderte Werte',
    before: 'vorher',
    after: 'jetzt',
  },
  kinds: { added: 'Neu', changed: 'Geändert', fixed: 'Behoben' } satisfies Record<NewsKind, string>,
};
