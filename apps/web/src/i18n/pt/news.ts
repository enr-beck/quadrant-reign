/** Moldura da aba de novidades. Parte dos textos em português, reunidos em ../pt.ts; as entradas ficam em alemão/inglês (newsEntries.ts). */
import type { Messages } from '../de.ts';

export const news: Messages['news'] = {
  intro: 'O que mudou no jogo, da versão mais nova para a mais antiga.',
  newBadge: 'novo',
  newHint: 'Há novidades não lidas',
  version: (version: string) => `Versão ${version}`,
  latest: 'atual',
  loading: 'Carregando novidades …',
  loadFailed: 'Não foi possível carregar as novidades. Verifique sua conexão.',
  retry: 'Tentar de novo',
  expandAll: 'Expandir tudo',
  collapseAll: 'Recolher tudo',
  pager: {
    label: 'Páginas de novidades',
    previous: '‹ Anterior',
    next: 'Próxima ›',
    page: (page: string, total: string) => `Página ${page} de ${total}`,
    range: (from: string, to: string) => (from === to ? `v${from}` : `v${from} a v${to}`),
  },
  values: {
    label: 'Valores alterados',
    before: 'antes',
    after: 'agora',
  },
  kinds: { added: 'Novo', changed: 'Alterado', fixed: 'Corrigido' },
};
