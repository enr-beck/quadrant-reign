import { expect, test } from './test';
import type { Page } from '@playwright/test';
import { SETTINGS_KEY } from '../src/settings';
import { openTab, resetStorage } from './nav';

// Kleine Datei, bisher nacheinander geprüft: bleibt in einem Worker (fullyParallel gilt sonst überall).
test.describe.configure({ mode: 'default' });

const guide = (page: Page) => page.locator('article.gameplay-doc');
const tickText = (page: Page) => page.locator('.statusbar .stat').first().locator('.value');

/** Alle Bilder der Anleitung sind geladen (verzögertes Laden: vorher ins Bild scrollen). */
async function expectImagesLoaded(page: Page) {
  const images = guide(page).locator('img');
  expect(await images.count()).toBe(13);
  for (let i = 0; i < (await images.count()); i++) {
    const img = images.nth(i);
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  }
}

test('Spielanleitung vom Startbildschirm, auf Englisch, und zurück', async ({ page }) => {
  await resetStorage(page);
  await page.getByRole('link', { name: 'Spielanleitung' }).click();
  await expect(page).toHaveURL(/#gameplay$/);
  await expect(guide(page).getByRole('heading', { level: 1 })).toHaveText('So spielt sich Quadrant Reign');
  await expect(guide(page)).not.toContainText('npm run screenshots');
  await expectImagesLoaded(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'e2e-screenshots/16-spielanleitung.png' });

  // Sprache wechseln: Anleitung und Bilder auf Englisch
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ language: 'en', theme: 'blue' })), SETTINGS_KEY);
  await page.reload();
  await expect(guide(page).getByRole('heading', { level: 1 })).toHaveText('How Quadrant Reign plays');
  await expect(guide(page).locator('img').first()).toHaveAttribute('src', './gameplay/screenshots/en/01-start.webp');

  await page.getByRole('link', { name: 'Back to the start' }).first().click();
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
});

test('Spielanleitung aus der Hilfe: das Spiel läuft danach weiter, Zurück-Taste des Browsers', async ({ page }) => {
  await resetStorage(page);
  await page.getByPlaceholder('zufällig').fill('7');
  await page.getByRole('button', { name: 'Spiel starten' }).click();
  const next = page.getByRole('button', { name: /Nächster Tick/ });
  await next.click();
  await next.click();
  await openTab(page, 'Hilfe');
  const before = await tickText(page).textContent();
  expect(before).toBe('2');

  await page.getByRole('link', { name: 'Spielanleitung mit Bildern' }).click();
  await expect(guide(page)).toBeVisible();
  await page.getByRole('link', { name: 'Zurück zum Spiel' }).first().click();
  // Gleicher Spielstand, gleicher Reiter
  await expect(page.getByRole('searchbox')).toBeVisible();
  await expect(tickText(page)).toHaveText(before!);

  await page.getByRole('link', { name: 'Spielanleitung mit Bildern' }).click();
  await expect(guide(page)).toBeVisible();
  await page.goBack();
  await expect(guide(page)).toHaveCount(0);
  await expect(page.getByRole('searchbox')).toBeVisible();
});
