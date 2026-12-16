/** Frame of the news tab. Part of the Polish texts, assembled in ../pl.ts; the entries stay German/English (newsEntries.ts). */
import type { Messages } from '../de.ts';

export const news: Messages['news'] = {
  intro: 'Co zmieniło się w grze, od najnowszej wersji.',
  newBadge: 'nowe',
  newHint: 'Są nieprzeczytane nowości',
  version: (version: string) => `Wersja ${version}`,
  latest: 'aktualna',
  loading: 'Wczytywanie nowości …',
  loadFailed: 'Nie udało się wczytać nowości. Sprawdź połączenie.',
  retry: 'Spróbuj ponownie',
  expandAll: 'Rozwiń wszystko',
  collapseAll: 'Zwiń wszystko',
  pager: {
    label: 'Strony nowości',
    previous: '‹ Wstecz',
    next: 'Dalej ›',
    page: (page: string, total: string) => `Strona ${page} z ${total}`,
    range: (from: string, to: string) => (from === to ? `v${from}` : `v${from} do v${to}`),
  },
  values: {
    label: 'Zmienione wartości',
    before: 'przedtem',
    after: 'teraz',
  },
  kinds: { added: 'Nowe', changed: 'Zmienione', fixed: 'Naprawione' },
};
