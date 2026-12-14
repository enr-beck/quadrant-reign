/** Reiter des Spiels in der angezeigten Reihenfolge. */
export const TAB_IDS = ['overview', 'quadrants', 'shipyard', 'research', 'queue', 'market', 'galaxy', 'calculator', 'ranking', 'alliance', 'reports', 'chat', 'help', 'news', 'settings', 'account', 'admin'] as const;

/** Reiter, die es nur in Online-Partien gibt */
export const ONLINE_ONLY_TABS: readonly TabId[] = ['alliance', 'chat', 'account', 'admin'];

/** Reiter nur mit Konto (nicht für Imperien ohne Konto) */
export const ACCOUNT_ONLY_TABS: readonly TabId[] = ['account'];

/** Reiter nur für Admins (Recht vom Server) */
export const ADMIN_ONLY_TABS: readonly TabId[] = ['admin'];

export type TabId = (typeof TAB_IDS)[number];

/** Oberkategorien des Menüs; die Reiter einer Gruppe stehen in der zweiten Zeile. */
export type TabGroupId = 'empire' | 'military' | 'trade' | 'community' | 'info';

export interface TabGroup {
  id: TabGroupId;
  tabs: readonly TabId[];
}

export const TAB_GROUPS: readonly TabGroup[] = [
  { id: 'empire', tabs: ['overview', 'quadrants', 'shipyard', 'research', 'queue'] },
  { id: 'military', tabs: ['galaxy', 'calculator', 'reports'] },
  { id: 'trade', tabs: ['market'] },
  { id: 'community', tabs: ['ranking', 'alliance', 'chat'] },
  { id: 'info', tabs: ['help', 'news'] },
];

/** Reiter ohne Gruppe: sie stehen im Menü rechts (bei Sprache, Theme und Partie verlassen). */
export const MENU_TABS: readonly TabId[] = ['settings', 'account', 'admin'];

/** Gruppe eines Reiters; null für Reiter im Menü. */
export function tabGroupOf(tab: TabId): TabGroupId | null {
  return TAB_GROUPS.find((g) => g.tabs.includes(tab))?.id ?? null;
}

/** Wechselt den Reiter (z. B. „Hingehen“ beim Auftrag), optional mit Unterziel (Bericht, Version, Hilfe-Thema). */
export type Navigate = (tab: TabId, sub?: string) => void;
