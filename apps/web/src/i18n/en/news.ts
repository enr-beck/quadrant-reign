/** Frame of the news tab. Part of the English texts, assembled in ../en.ts; the entries are in newsEntries.ts. */
import type { Messages } from '../de.ts';

export const news: Messages['news'] = {
  intro: 'What has changed in the game, newest version first.',
  newBadge: 'new',
  newHint: 'There is unread news',
  version: (version: string) => `Version ${version}`,
  latest: 'current',
  loading: 'Loading news …',
  loadFailed: 'The news could not be loaded. Please check your connection.',
  retry: 'Try again',
  expandAll: 'Expand all',
  collapseAll: 'Collapse all',
  pager: {
    label: 'News pages',
    previous: '‹ Previous',
    next: 'Next ›',
    page: (page: string, total: string) => `Page ${page} of ${total}`,
    range: (from: string, to: string) => (from === to ? `v${from}` : `v${from} to v${to}`),
  },
  values: {
    label: 'Changed values',
    before: 'before',
    after: 'now',
  },
  kinds: { added: 'Added', changed: 'Changed', fixed: 'Fixed' },
};
