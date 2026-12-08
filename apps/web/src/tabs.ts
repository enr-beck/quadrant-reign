/** Reiter des Spiels in der angezeigten Reihenfolge. */
export const TAB_IDS = ['overview', 'quadrants', 'shipyard', 'research', 'market', 'galaxy', 'calculator', 'ranking', 'reports', 'chat', 'help', 'news', 'account', 'admin'] as const;

/** Reiter, die es nur in Online-Partien gibt */
export const ONLINE_ONLY_TABS: readonly TabId[] = ['chat', 'account', 'admin'];

/** Reiter nur mit Konto (nicht für Imperien ohne Konto) */
export const ACCOUNT_ONLY_TABS: readonly TabId[] = ['account'];

/** Reiter nur für Admins (Recht vom Server) */
export const ADMIN_ONLY_TABS: readonly TabId[] = ['admin'];

export type TabId = (typeof TAB_IDS)[number];

/** Wechselt den Reiter (z. B. „Hingehen“ beim Auftrag), optional mit Unterziel (Bericht, Version, Hilfe-Thema). */
export type Navigate = (tab: TabId, sub?: string) => void;
