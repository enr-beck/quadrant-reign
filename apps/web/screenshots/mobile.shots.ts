import { test } from '@playwright/test';
import { LANGS, MESSAGES, openDemo, shotsDir, tab } from './load';

for (const lang of LANGS) {
  test(`Smartphone: Kommandozentrale und Markt (${lang})`, async ({ page }) => {
    await openDemo(page, lang);
    await page.screenshot({ path: `${shotsDir(lang)}/12-mobile-command-center.png` });
    await tab(page, MESSAGES[lang].app.tabs.market).click();
    await page.screenshot({ path: `${shotsDir(lang)}/13-mobile-market.png` });
  });
}
