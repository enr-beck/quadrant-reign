import { expect, test } from './test';
import type { Page } from '@playwright/test';
import { THEME_IDS } from '../src/theme/themes';
import { axeViolations, expectAccessibleView } from './axe';
import { researchRow } from './game/helpers';
import { nextTick, openTab, resetStorage, startLocalGame } from './nav';
import { registerOnline } from './online-helpers';

/** Barrierefreiheit mit axe (Phase 168): Überschriften, Kontrast und Namen der Knöpfe; Smartphone in mobile/accessibility.spec.ts. */

const LOCAL_TABS = ['Kommandozentrale', 'Quadranten', 'Werft & Flotte', 'Forschung', 'Warteschlange', 'Markt', 'Galaxie', 'Kampfrechner', 'Rangliste', 'Erfolge', 'Berichte', 'Hilfe', 'Neuigkeiten', 'Einstellungen'];

/** Startet eine Forschung (nach fünf Ticks reichen die Credits), damit auch die hervorgehobene Zeile geprüft wird. */
async function startResearch(page: Page): Promise<void> {
  for (let i = 0; i < 5; i++) await nextTick(page);
  await openTab(page, 'Forschung');
  await researchRow(page, 'Tiefenbohrer').getByRole('button', { name: 'Erforschen' }).click();
  await expect(page.locator('tr.highlight')).toHaveCount(1);
}

test('Jede Ansicht hat eine h1, lesbaren Text und passende Namen der Kennzahlen (Phase 168)', async ({ page }) => {
  await startLocalGame(page);
  await startResearch(page);
  for (const tab of LOCAL_TABS) {
    await openTab(page, tab);
    await expectAccessibleView(page, tab);
  }
});

test('Online-Ansichten haben eine h1, lesbaren Text und passende Namen der Kennzahlen (Phase 168)', async ({ page }) => {
  await resetStorage(page);
  await registerOnline(page, { empire: 'Lesbar' });
  for (const tab of ['Allianz', 'Chat', 'Konto']) {
    await openTab(page, tab);
    await expectAccessibleView(page, tab);
  }
});

test('Hilfe und Neuigkeiten ohne Spiel haben eine h1 (Phase 168)', async ({ page }) => {
  for (const [hash, title] of [['help', 'Hilfe'], ['news', 'Neuigkeiten']] as const) {
    await resetStorage(page, `/#${hash}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText([title]);
  }
});

test('Forschung: gesperrte Zeilen sind in jedem Theme lesbar (Kontrast ≥ 4,5, Phase 168)', async ({ page }) => {
  test.slow(); // lädt je Theme neu: unter Last über 30 s
  await startLocalGame(page);
  await startResearch(page);
  await expect(page.locator('tr.locked').first()).toBeVisible();
  for (const theme of THEME_IDS) {
    // Theme umstellen wie die Einstellungen es tun, ohne die Ansicht zu verlassen
    await page.evaluate((id) => {
      const key = 'quadrant-reign.settings';
      localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key) ?? '{}'), theme: id }));
    }, theme);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.locator('tr.locked').first()).toBeVisible();
    expect(await axeViolations(page, ['color-contrast']), theme).toEqual([]);
  }
});
