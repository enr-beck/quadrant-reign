import { SOLO_PATH } from './paths';
import { expect, test } from './test';
import type { Page } from '@playwright/test';
import { resetStorage } from './nav';

// Kleine Datei, bisher nacheinander geprüft: bleibt in einem Worker (fullyParallel gilt sonst überall).
test.describe.configure({ mode: 'default' });

const NEW_BUILD = { version: '9.9.9', build: 'e2e-new-build' };

/** Der Server meldet ab jetzt eine neue Version. */
async function publishNewVersion(page: Page) {
  await page.route('**/version.json*', (route) => route.fulfill({ json: NEW_BUILD, headers: { 'Cache-Control': 'no-store' } }));
}

const banner = (page: Page) => page.getByRole('status', { name: 'Neue Version' });

test('ohne neue Version kein Hinweis', async ({ page }) => {
  const checked = page.waitForResponse((r) => r.url().includes('version.json'));
  await page.goto(SOLO_PATH);
  expect((await checked).ok()).toBe(true);
  await expect(banner(page)).toHaveCount(0);
});

test('neue Version: Hinweis mit Link, „Später“ blendet aus, Neuladen holt die neue Fassung', async ({ page }) => {
  await publishNewVersion(page);
  await page.goto(SOLO_PATH);
  await expect(banner(page)).toContainText('Version 9.9.9 ist verfügbar.');
  await expect(banner(page)).toContainText('Dein Spielstand bleibt erhalten.');
  const reload = banner(page).getByRole('link', { name: 'Jetzt neu laden' });
  await expect(reload).toHaveAttribute('href', '?v=e2e-new-build#news/9.9.9');
  await page.screenshot({ path: 'e2e-screenshots/15-update-hinweis.png' });

  await banner(page).getByRole('button', { name: 'Später' }).click();
  await expect(banner(page)).toHaveCount(0);

  // Neu laden: danach liefert der Server wieder denselben Build wie der Client → kein Hinweis
  await page.unroute('**/version.json*');
  await page.goto(`${SOLO_PATH}?v=e2e-new-build`);
  await expect(page.getByRole('button', { name: 'Spiel starten' })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
});

test('Prüfung beim Zurückkehren in den Tab, Hinweis auch im laufenden Spiel', async ({ page }) => {
  await resetStorage(page);
  await page.getByPlaceholder('zufällig').fill('7');
  await page.getByRole('button', { name: 'Spiel starten' }).click();
  await expect(page.getByRole('button', { name: /Nächster Tick/ })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);

  await publishNewVersion(page);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(banner(page)).toBeVisible();
  // Sticky: bleibt oben sichtbar, auch nach dem Scrollen
  await page.mouse.wheel(0, 2000);
  await expect(banner(page)).toBeInViewport();
});

test('„Jetzt neu laden“ lädt auch ohne Service Worker die neue Fassung', async ({ page }) => {
  await publishNewVersion(page);
  await page.goto(SOLO_PATH);
  const reload = banner(page).getByRole('link', { name: 'Jetzt neu laden' });
  await expect(reload).toBeVisible();
  await page.unroute('**/version.json*');
  await reload.click();
  await page.waitForURL(/\?v=e2e-new-build#news\/9\.9\.9$/);
  await expect(banner(page)).toHaveCount(0);
});
