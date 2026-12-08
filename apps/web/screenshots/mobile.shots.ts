import { test } from '@playwright/test';
import { LANGS, openDemo, openTab, shotsDir } from './load';

for (const lang of LANGS) {
  test(`Smartphone: Kommandozentrale und Markt (${lang})`, async ({ page }) => {
    await openDemo(page, lang);
    await page.screenshot({ path: `${shotsDir(lang)}/12-mobile-command-center.png` });
    await openTab(page, lang, 'market');
    await page.screenshot({ path: `${shotsDir(lang)}/13-mobile-market.png` });
  });
}
