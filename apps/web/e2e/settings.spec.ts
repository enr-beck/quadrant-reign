import { expect, test, type Page } from '@playwright/test';
import { NEWBIE_PROTECTION_TICKS } from '@quadrant-reign/game-core';
import { openMenu, openTab } from './nav';

const stat = (page: Page, label: string) =>
  page.locator('.stat').filter({ has: page.locator('.label', { hasText: new RegExp('^' + label + '$') }) }).locator('.value');

async function fresh(page: Page) {
  await page.goto('/');
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
}

async function startLocal(page: Page, start = 'Spiel starten') {
  await page.getByPlaceholder(/zufällig|random/).fill('7');
  await page.getByRole('button', { name: start }).click();
}

test.describe('Browsersprache beim ersten Start', () => {
  test.use({ locale: 'en-US' });

  test('englischer Browser startet auf Englisch', async ({ page }) => {
    await fresh(page);
    await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
    await expect(page.getByLabel('Language')).toHaveValue('en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});

test('Sprache umschalten: Texte und Zahlenformat wechseln sofort und bleiben nach Reload', async ({ page }) => {
  await fresh(page);
  await expect(page.getByLabel('Sprache')).toHaveValue('de');
  await startLocal(page);
  await expect(stat(page, 'Credits')).toHaveText('50.000');
  await expect(page.getByRole('button', { name: 'Kommandozentrale' })).toBeVisible();

  await openMenu(page);
  await page.getByLabel('Sprache').selectOption('en');
  await expect(page.getByRole('button', { name: 'Command Center' })).toBeVisible();
  await expect(stat(page, 'Credits')).toHaveText('50,000');
  await expect(page.getByRole('button', { name: /Next tick/ })).toBeVisible();

  // Ansichten mit Kerndaten: Namen kommen jetzt aus dem englischen Wörterbuch
  await page.getByRole('button', { name: 'Shipyard & Fleet', exact: true }).click();
  await expect(page.getByRole('row', { name: /Patrol Fighter/ })).toBeVisible();
  await page.getByRole('button', { name: 'Research', exact: true }).click();
  await expect(page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Weapons Technology', exact: true }) })).toContainText('+4% attack per level');
  await page.screenshot({ path: 'e2e-screenshots/50-englisch-forschung.png', fullPage: true });

  await page.reload();
  await expect(page.getByRole('button', { name: 'Command Center' })).toBeVisible();
  await openMenu(page);
  await expect(page.getByLabel('Language')).toHaveValue('en');

  await page.getByLabel('Language').selectOption('de');
  await expect(page.getByRole('button', { name: 'Kommandozentrale' })).toBeVisible();
});

test('Theme umschalten: Farben wechseln sofort und bleiben nach Reload', async ({ page }) => {
  await fresh(page);
  const background = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'blue');
  expect(await background()).toBe('#070b14');

  await page.getByLabel('Theme').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await background()).toBe('#eef2f8');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByLabel('Theme')).toHaveValue('light');
});

test('Sichtprüfung: alle Themes auf Startbildschirm, Kommandozentrale und Galaxie', async ({ page }) => {
  await fresh(page);
  await startLocal(page);
  // etwas Spielgeschehen für Ereignisse und Aufträge
  await openTab(page, 'Quadranten');
  await page.getByRole('row', { name: /Weltraumhafen/ }).getByRole('button', { name: 'Bauen' }).click();
  await page.getByRole('button', { name: /Nächster Tick/ }).click();
  // Anfängerschutz ablaufen lassen, damit die Galaxie erreichbare Ziele mit Angriffsformular zeigt
  for (let i = 0; i < NEWBIE_PROTECTION_TICKS; i++) await page.getByRole('button', { name: /Nächster Tick/ }).click();

  for (const theme of ['blue', 'terminal', 'imperial', 'light']) {
    await openMenu(page);
    await page.getByLabel('Theme').selectOption(theme);
    await openTab(page, 'Kommandozentrale');
    await page.screenshot({ path: `e2e-screenshots/60-${theme}-uebersicht.png`, fullPage: true });
    await openTab(page, 'Galaxie');
    await page.getByRole('button', { name: 'Angriff' }).first().click();
    await page.screenshot({ path: `e2e-screenshots/61-${theme}-galaxie.png`, fullPage: true });
  }
  page.once('dialog', (d) => void d.accept());
  await openMenu(page);
  await page.getByRole('button', { name: 'Neues Spiel' }).click();
  for (const theme of ['blue', 'terminal', 'imperial', 'light']) {
    await page.getByLabel('Theme').selectOption(theme);
    await page.screenshot({ path: `e2e-screenshots/62-${theme}-start.png`, fullPage: true });
  }
});
