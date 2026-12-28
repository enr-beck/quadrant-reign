/** Reiter des Spiels in der angezeigten Reihenfolge. */
export const TAB_IDS = ['overview', 'quadrants', 'shipyard', 'research', 'queue', 'market', 'galaxy', 'calculator', 'ranking', 'achievements', 'alliance', 'reports', 'chat', 'help', 'news', 'settings', 'account', 'admin'] as const;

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
  { id: 'community', tabs: ['ranking', 'achievements', 'alliance', 'chat'] },
  { id: 'info', tabs: ['help', 'news'] },
];

/** Reiter ohne Gruppe: sie stehen im Menü rechts (bei Sprache, Theme und Zur Weltauswahl). */
export const MENU_TABS: readonly TabId[] = ['settings', 'account', 'admin'];

/** Reiter für die Zifferntasten 1–9 und 0 (Phase 164): die ersten zehn im Menü, es gibt sie im Einzelspiel und online. */
export const KEY_TABS: readonly TabId[] = TAB_GROUPS.flatMap((g) => g.tabs)
  .filter((id) => !ONLINE_ONLY_TABS.includes(id))
  .slice(0, 10);

/** Taste eines Reiters (`1` bis `9`, dann `0`) oder null */
export function keyOfTab(id: TabId): string | null {
  const index = KEY_TABS.indexOf(id);
  return index < 0 ? null : String((index + 1) % 10);
}

/** Was `tabForKey` von einem Tastendruck braucht (Teil von `KeyboardEvent`) */
export interface KeyPress {
  key: string;
  code: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
}

/**
 * Reiter zur gedrückten Zifferntaste; null, wenn die Taste nicht gemeint ist. Die obere Reihe zählt nach ihrer Lage
 * (auf französischen Tastaturen stehen dort ohne Umschalt keine Ziffern), der Ziffernblock nur mit Num-Lock.
 */
export function tabForKey(press: KeyPress): TabId | null {
  if (press.altKey || press.ctrlKey || press.metaKey || press.shiftKey || press.repeat) return null;
  const digit = /^Digit(\d)$/.exec(press.code)?.[1] ?? (/^\d$/.test(press.key) ? press.key : undefined);
  if (digit === undefined) return null;
  return KEY_TABS[(Number(digit) + 9) % 10] ?? null;
}

/** Gruppe eines Reiters; null für Reiter im Menü. */
export function tabGroupOf(tab: TabId): TabGroupId | null {
  return TAB_GROUPS.find((g) => g.tabs.includes(tab))?.id ?? null;
}

/** Wechselt den Reiter (z. B. „Hingehen“ beim Auftrag), optional mit Unterziel (Bericht, Version, Hilfe-Thema). */
export type Navigate = (tab: TabId, sub?: string) => void;
