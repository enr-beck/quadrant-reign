import type { Locator, Page } from '@playwright/test';
import { SOLO_PATH } from './paths';
import { expect } from './test';

/** Leert den `localStorage` und öffnet `path` (Standard: Einzelspiel): Startbildschirm ohne gespeicherte Partie. */
export async function resetStorage(page: Page, path = SOLO_PATH): Promise<void> {
  await page.goto(SOLO_PATH);
  // Eine geladene Partie speichert sich beim Einhängen erneut; läuft das erst nach dem Leeren
  // (langsame CI-Runner), ist sie nach dem Neuladen wieder da. Dann noch einmal leeren.
  await expect(async () => {
    await page.evaluate(() => window.localStorage.clear());
    if (path === SOLO_PATH) await page.reload();
    else await page.goto(path);
    expect(await page.evaluate(() => window.localStorage.getItem('quadrant-reign.save'))).toBeNull();
  }).toPass({ timeout: 10_000 });
}

export interface LocalGameOptions {
  /** Name des Imperiums; ohne Angabe bleibt der vorbelegte Name. */
  name?: string;
  /** Rasse, wie sie im Startbildschirm steht (z. B. „Drakoniden“). */
  race?: string;
  seed?: string;
  how?: 'click' | 'tap';
  /** Vorher `resetStorage` aufrufen (Standard); `false`, wenn der Startbildschirm schon offen ist. */
  reset?: boolean;
}

/** Startet eine lokale Partie vom Startbildschirm aus und wartet auf die Spielansicht. */
export async function startLocalGame(page: Page, { name, race, seed = '7', how = 'click', reset = true }: LocalGameOptions = {}): Promise<void> {
  if (reset) await resetStorage(page);
  if (name !== undefined) await page.getByLabel('Name deines Imperiums').fill(name);
  if (race !== undefined) await page.getByText(race, { exact: true })[how]();
  await page.getByPlaceholder('zufällig').fill(seed);
  await page.getByRole('button', { name: 'Spiel starten' })[how]();
  await expect(page.getByRole('button', { name: /Nächster Tick/ })).toBeVisible();
}

/** Löst in einer lokalen Partie den nächsten Tick aus. */
export const nextTick = (page: Page, how: 'click' | 'tap' = 'click'): Promise<void> =>
  page.getByRole('button', { name: /Nächster Tick/ })[how]();

/**
 * Navigation in zwei Ebenen: Gruppen (erste Zeile) und die Reiter der offenen Gruppe (zweite Zeile);
 * Konto und Admin stehen im Menü rechts. `tab` findet einen Reiter, `openTab` öffnet vorher Gruppe bzw. Menü.
 */
const GROUP_OF: Record<string, string> = {
  Kommandozentrale: 'Imperium',
  Quadranten: 'Imperium',
  'Werft & Flotte': 'Imperium',
  Forschung: 'Imperium',
  Warteschlange: 'Imperium',
  Galaxie: 'Militär',
  Kampfrechner: 'Militär',
  Berichte: 'Militär',
  Markt: 'Handel',
  Rangliste: 'Gemeinschaft',
  Erfolge: 'Gemeinschaft',
  Allianz: 'Gemeinschaft',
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
  // Reiter laden als eigene Chunks nach (0.90.0): warten, bis die Ansicht gerendert ist
  await expect(page.locator(`main .view[data-view="${name}"]`)).toBeAttached();
}

/** Öffnet das Menü rechts (Sprache, Theme, Konto, Admin, Zur Weltauswahl …), falls es noch zu ist. */
export async function openMenu(page: Page, how: 'click' | 'tap' = 'click'): Promise<void> {
  const button = nav(page).getByRole('button', { name: /^(Menü|Menu)$/ });
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button[how]();
}

/** Unterseite der Einstellungen (Phase 163: Darstellung, Benachrichtigungen, Spiel, App) */
export const settingsTab = (page: Page, name: string): Locator =>
  page.getByRole('navigation', { name: 'Bereiche der Einstellungen' }).getByRole('button', { name, exact: true });

/** Untertab der Admin-Ansicht (Imperien, Angriffe & Spionage, Chat-Meldungen, Feedback, Änderungsprotokoll) */
export const adminSection = (page: Page, name: string): Locator =>
  page.getByRole('navigation', { name: 'Admin-Bereiche' }).getByRole('button', { name, exact: true });

/**
 * Untertab eines Imperiums in der Admin-Ansicht (0.69.1). Der Name beginnt mit `name`; „Bearbeiten“ trägt bei einem
 * Entwurf zusätzlich einen Hinweis. Die Namen enthalten keine Sonderzeichen für reguläre Ausdrücke.
 */
export const empireTab = (page: Page, name: string): Locator =>
  page.getByRole('navigation', { name: 'Bereiche des Imperiums' }).getByRole('button', { name: new RegExp('^' + name) });
