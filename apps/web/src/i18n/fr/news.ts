/** Cadre de l’onglet Nouveautés. Partie des textes français, assemblés dans ../fr.ts ; les entrées restent en anglais (newsEntries.ts). */
import type { Messages } from '../de.ts';

export const news: Messages['news'] = {
  intro: 'Ce qui a changé dans le jeu, la version la plus récente en premier.',
  newBadge: 'nouveau',
  newHint: 'Il y a des nouveautés non lues',
  version: (version: string) => `Version ${version}`,
  latest: 'actuelle',
  loading: 'Chargement des nouveautés …',
  loadFailed: 'Impossible de charger les nouveautés. Vérifiez votre connexion.',
  retry: 'Réessayer',
  expandAll: 'Tout déplier',
  collapseAll: 'Tout replier',
  pager: {
    label: 'Pages des nouveautés',
    previous: '‹ Précédent',
    next: 'Suivant ›',
    page: (page: string, total: string) => `Page ${page} sur ${total}`,
    range: (from: string, to: string) => (from === to ? `v${from}` : `v${from} à v${to}`),
  },
  values: {
    label: 'Valeurs modifiées',
    before: 'avant',
    after: 'maintenant',
  },
  kinds: { added: 'Ajouté', changed: 'Modifié', fixed: 'Corrigé' },
};
