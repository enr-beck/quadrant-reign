import { test } from '@playwright/test';
import { LANGS, openDemo, openTab, shoot, shotsDir } from './load';

for (const lang of LANGS) {
  test(`Smartphone: Kommandozentrale und Markt (${lang})`, async ({ page }) => {
    await openDemo(page, lang);
    await shoot(page, `${shotsDir(lang)}/12-mobile-command-center.webp`);
    await openTab(page, lang, 'market');
    await shoot(page, `${shotsDir(lang)}/13-mobile-market.webp`);
  });
}
