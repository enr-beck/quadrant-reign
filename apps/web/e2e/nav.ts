import type { Locator, Page } from '@playwright/test';

/**
 * Navigation in zwei Ebenen: Gruppen (erste Zeile) und die Reiter der offenen Gruppe (zweite Zeile);
 * Konto und Admin stehen im Menü rechts. `tab` findet einen Reiter, `openTab` öffnet vorher Gruppe bzw. Menü.
 */
const GROUP_OF: Record<string, string> = {
  Kommandozentrale: 'Imperium',
  Quadranten: 'Imperium',
  'Werft & Flotte': 'Imperium',
  Forschung: 'Imperium',
  Galaxie: 'Militär',
  Kampfrechner: 'Militär',
  Berichte: 'Militär',
  Markt: 'Handel',
  Rangliste: 'Gemeinschaft',
  Chat: 'Gemeinschaft',
  Hilfe: 'Info',
  Neuigkeiten: 'Info',
  Konto: 'Menü',
  Einstellungen: 'Menü',
  Admin: 'Menü',
  // Englische Oberfläche
  Galaxy: 'Military',
  Reports: 'Military',
  Market: 'Trade',
  Help: 'Info',
  News: 'Info',
};

export const nav = (page: Page) => page.getByRole('navigation', { name: /^(Ansichten|Views)$/ });

/** Reiter-Knopf (nur sichtbar, wenn seine Gruppe bzw. das Menü offen ist) */
export const tab = (page: Page, name: string): Locator => nav(page).getByRole('button', { name, exact: true });

/** Gruppen-Knopf der ersten Zeile bzw. der Menü-Knopf */
export const group = (page: Page, name: string): Locator => nav(page).getByRole('button', { name, exact: true });

/** Öffnet einen Reiter: falls nötig zuerst seine Gruppe bzw. das Menü. */
export async function openTab(page: Page, name: string, how: 'click' | 'tap' = 'click'): Promise<void> {
  const target = tab(page, name);
  if (!(await target.isVisible())) {
    const parent = GROUP_OF[name];
    if (!parent) throw new Error(`Reiter ohne Gruppe: ${name}`);
    await group(page, parent)[how]();
  }
  await target[how]();
}

/** Öffnet das Menü rechts (Sprache, Theme, Konto, Admin, Partie verlassen …), falls es noch zu ist. */
export async function openMenu(page: Page, how: 'click' | 'tap' = 'click'): Promise<void> {
  const button = nav(page).getByRole('button', { name: /^(Menü|Menu)$/ });
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button[how]();
}

/** Untertab der Admin-Ansicht (Imperien, Angriffe & Spionage, Chat-Meldungen, Feedback, Änderungsprotokoll) */
export const adminSection = (page: Page, name: string): Locator =>
  page.getByRole('navigation', { name: 'Admin-Bereiche' }).getByRole('button', { name, exact: true });
