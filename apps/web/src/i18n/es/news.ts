/** Marco de la pestaña Novedades. Parte de los textos en español, reunidos en ../es.ts; las entradas están en newsEntries.ts (solo alemán/inglés). */
import type { Messages } from '../de.ts';

export const news: Messages['news'] = {
  intro: 'Qué ha cambiado en el juego, empezando por la versión más reciente.',
  newBadge: 'nuevo',
  newHint: 'Hay novedades sin leer',
  version: (version: string) => `Versión ${version}`,
  latest: 'actual',
  loading: 'Cargando novedades …',
  loadFailed: 'No se pudieron cargar las novedades. Comprueba tu conexión.',
  retry: 'Reintentar',
  expandAll: 'Expandir todo',
  collapseAll: 'Contraer todo',
  pager: {
    label: 'Páginas de novedades',
    previous: '‹ Anterior',
    next: 'Siguiente ›',
    page: (page: string, total: string) => `Página ${page} de ${total}`,
    range: (from: string, to: string) => (from === to ? `v${from}` : `v${from} a v${to}`),
  },
  values: {
    label: 'Valores modificados',
    before: 'antes',
    after: 'ahora',
  },
  kinds: { added: 'Nuevo', changed: 'Cambiado', fixed: 'Corregido' },
};
