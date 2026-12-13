import { LANGS, openDemo, openTab, shoot, shotsDir, test } from './load';

for (const lang of LANGS) {
  test(`Smartphone: Kommandozentrale und Markt (${lang})`, async ({ page }) => {
    await openDemo(page, lang);
    await shoot(page, `${shotsDir(lang)}/12-mobile-command-center.webp`);
    await openTab(page, lang, 'market');
    await shoot(page, `${shotsDir(lang)}/13-mobile-market.webp`);
  });
}
