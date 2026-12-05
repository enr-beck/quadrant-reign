/** Reiter des Spiels in der angezeigten Reihenfolge. */
export const TAB_IDS = ['overview', 'quadrants', 'shipyard', 'research', 'market', 'galaxy', 'ranking', 'reports', 'help'] as const;

export type TabId = (typeof TAB_IDS)[number];

/** Wechselt den Reiter (z. B. „Hingehen“ beim Auftrag). */
export type Navigate = (tab: TabId) => void;
