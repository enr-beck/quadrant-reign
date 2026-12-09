/**
 * `test` und `expect` für alle Browser-Tests. Auf GitHub (CI) entfallen die Screenshots: Niemand sieht sie dort an
 * (sie werden nicht hochgeladen), und ganzseitige Aufnahmen kosten vor allem auf dem iPhone (dreifache Pixeldichte)
 * Sekunden je Test. Lokal entstehen sie wie bisher in `e2e-screenshots/` für die Sichtprüfung.
 * `E2E_SCREENSHOTS=1` erzwingt sie auch in CI.
 */
import { test as base, type Browser, type Page } from '@playwright/test';

export { expect } from '@playwright/test';

const skipScreenshots = !!process.env.CI && process.env.E2E_SCREENSHOTS !== '1';
let patched = false;

/**
 * Ersetzt `screenshot` von Page und Locator durch eine leere Funktion. Die Klassen sind für alle Seiten dieselben;
 * dafür genügt die erste Seite, die ein Test ohnehin öffnet (eine eigene Seite kostet unter WebKit in CI Sekunden).
 */
function patchScreenshots(page: Page): void {
  if (patched) return;
  const empty = async () => Buffer.alloc(0);
  Object.getPrototypeOf(page).screenshot = empty;
  Object.getPrototypeOf(page.locator('body')).screenshot = empty;
  patched = true;
}

/** Seiten aus eigenen Kontexten (Tests mit mehreren Spielern) ebenfalls erfassen. */
function watchBrowser(browser: Browser): void {
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...args) => {
    const context = await newContext(...args);
    context.on('page', patchScreenshots);
    return context;
  };
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async (...args) => {
    const page = await newPage(...args);
    patchScreenshots(page);
    return page;
  };
}

export const test = skipScreenshots
  ? base.extend({
      browser: [
        async ({ browser }, use) => {
          watchBrowser(browser);
          await use(browser);
        },
        { scope: 'worker' },
      ],
      page: async ({ page }, use) => {
        patchScreenshots(page);
        await use(page);
      },
    })
  : base;
