/** Reiter des Spiels in der angezeigten Reihenfolge. */
export const TAB_IDS = ['overview', 'quadrants', 'shipyard', 'research', 'market', 'galaxy', 'ranking', 'reports', 'chat', 'help', 'news'] as const;

/** Reiter, die es nur in Online-Partien gibt */
export const ONLINE_ONLY_TABS: readonly TabId[] = ['chat'];

export type TabId = (typeof TAB_IDS)[number];

/** Wechselt den Reiter (z. B. „Hingehen“ beim Auftrag), optional mit Unterziel (Bericht, Version, Hilfe-Thema). */
export type Navigate = (tab: TabId, sub?: string) => void;
