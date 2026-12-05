import { test } from '@playwright/test';
import { openDemo, SHOTS, tab } from './load';

test('Smartphone: Kommandozentrale und Markt', async ({ page }) => {
  await openDemo(page);
  await page.screenshot({ path: `${SHOTS}/12-mobile-command-center.png` });
  await tab(page, 'Market').click();
  await page.screenshot({ path: `${SHOTS}/13-mobile-market.png` });
});
