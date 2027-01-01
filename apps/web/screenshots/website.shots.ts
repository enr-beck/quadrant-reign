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
  await expect(page.locator('.race-fleet')).toHaveCount(RACE_IDS.length);
  // Ohne Rahmen und runde Ecken: Die Website rundet ihre Bilder selbst. Jede Flotte als Kopie in fester Größe auf ganzen
  // Pixeln oben links, sonst scheinen Rahmen und Ecken der Rassenkarte (Phase 176) am Bildrand durch.
  await page.addStyleTag({ content: '.website-shot { position: fixed; z-index: 99; top: 0; left: 0; width: 360px; height: 108px; max-width: none; margin: 0; border: 0; border-radius: 0; }' });
  for (const id of RACE_IDS) {
    await page.evaluate((race) => {
      document.querySelector('.website-shot')?.remove();
      const copy = document.querySelector(`.race-fleet.race-${race}`)!.cloneNode(true) as SVGElement;
      copy.classList.add('website-shot');
      document.body.append(copy);
    }, id);
    await shoot(page, racePicture(id), page.locator('.website-shot'));
  }
});
