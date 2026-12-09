/**
 * `test` und `expect` für alle Browser-Tests. Auf GitHub (CI) entfallen die Screenshots: Niemand sieht sie dort an
 * (sie werden nicht hochgeladen), und ganzseitige Aufnahmen kosten vor allem auf dem iPhone (dreifache Pixeldichte)
 * Sekunden je Test. Lokal entstehen sie wie bisher in `e2e-screenshots/` für die Sichtprüfung.
 * `E2E_SCREENSHOTS=1` erzwingt sie auch in CI.
 */
import { test as base } from '@playwright/test';

export { expect } from '@playwright/test';

const skipScreenshots = !!process.env.CI && process.env.E2E_SCREENSHOTS !== '1';
let patched = false;

export const test = base.extend<object, { noScreenshotsInCi: void }>({
  noScreenshotsInCi: [
    async ({ browser }, use) => {
      if (skipScreenshots && !patched) {
        // Page und Locator teilen sich ihre Klassen über alle Browser; einmal je Worker ersetzen genügt
        const page = await browser.newPage();
        const empty = async () => Buffer.alloc(0);
        Object.getPrototypeOf(page).screenshot = empty;
        Object.getPrototypeOf(page.locator('body')).screenshot = empty;
        await page.close();
        patched = true;
      }
      await use();
    },
    { scope: 'worker', auto: true },
  ],
});
