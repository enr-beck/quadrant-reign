/** Frame of the news tab. Turkish texts, assembled in ../tr.ts; the entries themselves stay German/English. */
import type { Messages } from '../de.ts';

export const news: Messages['news'] = {
  intro: 'Oyunda neler değişti, en yeni sürüm en üstte.',
  newBadge: 'yeni',
  newHint: 'Okunmamış haberler var',
  version: (version: string) => `Sürüm ${version}`,
  latest: 'güncel',
  loading: 'Haberler yükleniyor …',
  loadFailed: 'Haberler yüklenemedi. Lütfen bağlantını kontrol et.',
  retry: 'Tekrar dene',
  expandAll: 'Tümünü aç',
  collapseAll: 'Tümünü kapat',
  pager: {
    label: 'Haber sayfaları',
    previous: '‹ Önceki',
    next: 'Sonraki ›',
    page: (page: string, total: string) => `Sayfa ${page} / ${total}`,
    range: (from: string, to: string) => (from === to ? `v${from}` : `v${from} – v${to}`),
  },
  values: {
    label: 'Değişen değerler',
    before: 'önce',
    after: 'şimdi',
  },
  kinds: { added: 'Eklendi', changed: 'Değişti', fixed: 'Düzeltildi' },
};
