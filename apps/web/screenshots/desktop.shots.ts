import { expect, test } from '@playwright/test';
import { SETTINGS_KEY } from '../src/settings';
import { openDemo, shootPage, SHOTS, tab } from './load';

test('Startbildschirm', async ({ page }) => {
  await page.goto('/');
  await page.evaluate((key) => {
    localStorage.clear();
    localStorage.setItem(key, JSON.stringify({ language: 'en', theme: 'blue' }));
  }, SETTINGS_KEY);
  await page.reload();
  await page.getByLabel(/name/i).first().fill('Nova Dominion');
  await shootPage(page, `${SHOTS}/01-start.png`);
});

test('Ansichten einer laufenden Partie', async ({ page }) => {
  await openDemo(page);

  await shootPage(page, `${SHOTS}/02-command-center.png`);
  const history = page.locator('.panel').filter({ has: page.getByRole('heading', { name: 'History' }) });
  await history.getByRole('button', { name: 'Rank' }).click();
  await history.screenshot({ path: `${SHOTS}/03-history-rank.png` });

  const views: [string, string][] = [
    ['Quadrants', '04-quadrants'],
    ['Shipyard & Fleet', '05-shipyard'],
    ['Research', '06-research'],
    ['Market', '07-market'],
    ['Galaxy', '08-galaxy'],
    ['Ranking', '09-ranking'],
  ];
  for (const [name, file] of views) {
    await tab(page, name).click();
    // Galaxie: Angriffsformular für das erste Ziel geöffnet
    if (name === 'Galaxy') {
      await page.getByRole('button', { name: 'Attack', exact: true }).first().click();
      const all = page.getByRole('button', { name: 'All', exact: true });
      for (let i = 0; i < (await all.count()); i++) await all.nth(i).click();
    }
    await shootPage(page, `${SHOTS}/${file}.png`);
  }

  // Berichte: nur Kämpfe, mit aufgeklapptem Kampfbericht
  await tab(page, 'Reports').click();
  await page.getByRole('button', { name: 'Combat', exact: true }).click();
  await page.getByRole('button', { name: /^T\d+ Attack on / }).first().click();
  await shootPage(page, `${SHOTS}/10-reports.png`);

  await tab(page, 'Help').click();
  await expect(page.getByRole('searchbox').or(page.getByRole('textbox')).first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/11-help.png` });
});
