import { mkdirSync } from 'node:fs';
import { expect } from '@playwright/test';
import { RACE_IDS } from '@quadrant-reign/game-core';
import { RACE_PICTURES_DIR, racePicture } from '../build/website';
import { SETTINGS_KEY } from '../src/settings';
import { shoot, test } from './load';

/** Bilder für die Galerie auf softcapgames.com: ohne Text, deshalb eines für alle Sprachen, und dreifach scharf */
test.use({ deviceScaleFactor: 3 });

test('Website: Flotten aller Rassen', async ({ page }) => {
  mkdirSync(RACE_PICTURES_DIR, { recursive: true });
  await page.goto('/solo/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', /./);
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ language: 'en', theme: 'blue' })), SETTINGS_KEY);
  await page.reload();
  // Ohne Rahmen und runde Ecken: Die Website rundet ihre Bilder selbst. Der Schatten verdeckt das Muster der Karte, das
  // sonst bei halben Pixeln am Bildrand durchscheint.
  await page.addStyleTag({ content: '.race-fleet { border: 0 !important; border-radius: 0 !important; box-shadow: 0 0 0 2px var(--bg); }' });
  for (const id of RACE_IDS) await shoot(page, racePicture(id), page.locator(`.race-fleet.race-${id}`));
});
