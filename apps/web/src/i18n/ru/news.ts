/** Frame of the news tab. Part of the Russian texts, assembled in ../ru.ts; the entries stay English (newsEntries.ts). */
import type { Messages } from '../de.ts';

export const news: Messages['news'] = {
  intro: 'Что изменилось в игре, новые версии сверху.',
  newBadge: 'new',
  newHint: 'Есть непрочитанные новости',
  version: (version: string) => `Версия ${version}`,
  latest: 'текущая',
  loading: 'Загрузка новостей …',
  loadFailed: 'Не удалось загрузить новости. Проверьте подключение.',
  retry: 'Повторить',
  expandAll: 'Развернуть все',
  collapseAll: 'Свернуть все',
  pager: {
    label: 'Страницы новостей',
    previous: '‹ Назад',
    next: 'Далее ›',
    page: (page: string, total: string) => `Страница ${page} из ${total}`,
    range: (from: string, to: string) => (from === to ? `v${from}` : `v${from}–v${to}`),
  },
  values: {
    label: 'Изменённые значения',
    before: 'было',
    after: 'стало',
  },
  kinds: { added: 'Новое', changed: 'Изменено', fixed: 'Исправлено' },
};
