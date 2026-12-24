import type { Locator, Page } from '@playwright/test';
import { loadSession, unprotectedSession } from './fixtures';
import { openTab, settingsTab } from './nav';
import { expect, test } from './test';

/** Klickt `times`-mal und sammelt, was dabei passiert ist (`data-trick`) */
async function tricks(target: Locator, times: number): Promise<Set<string>> {
  const seen = new Set<string>();
  for (let i = 0; i < times; i++) {
    // dispatchEvent: Die Mütze hüpft oder fliegt gerade noch vom letzten Klick
    await target.dispatchEvent('click');
    seen.add((await target.getAttribute('data-trick'))!);
  }
  return seen;
}

async function startWinter(page: Page, time: string) {
  await page.clock.install({ time: new Date(time) });
  await loadSession(page, unprotectedSession());
  await openTab(page, 'Einstellungen');
  await page.getByTestId('seasonal-effects-setting').getByRole('button', { name: 'An' }).click();
  await openTab(page, 'Kommandozentrale');
}

test('Wappen in der Kommandozentrale: bei jedem Klick etwas anderes, auch ohne saisonale Effekte (Phase 169)', async ({ page }) => {
  await loadSession(page, unprotectedSession());
  const crest = page.getByTestId('own-crest');
  await crest.click();
  await expect(page.getByTestId('egg-find')).toHaveText('Neues Fundstück: Lebendiges Wappen (1 von 13)');
  expect(await tricks(crest, 5)).toEqual(new Set(['spin', 'sparks', 'shield', 'fleet', 'line']));
  await expect(page.getByTestId('egg-line')).not.toBeEmpty();
  await expect(page.getByTestId('egg-fleet')).toBeAttached();
  await tricks(crest, 6);
  await expect(page.getByTestId('egg-line')).toHaveText('Danke, das Wappen ist jetzt sauber poliert.');
});

test('Mütze: bei jedem Klick etwas anderes, ohne die Ansicht zu wechseln (Phase 169)', async ({ page }) => {
  await startWinter(page, '2026-12-10T12:00:00');
  await openTab(page, 'Galaxie');
  const hat = page.getByTestId('race-mark').getByTestId('santa-hat');
  await hat.click();
  expect(await tricks(hat, 7)).toEqual(new Set(['hop', 'color', 'gift', 'launch', 'line', 'sleigh', 'snow']));
  await expect(page.getByTestId('winter-sleigh')).toBeAttached();
  await expect(page.getByRole('button', { name: 'Paket auspacken' })).not.toHaveCount(0);
  await expect(page.locator('.view[data-view="Galaxie"]')).toBeVisible();
});

test('Weihnachtsgrafik: Kugeln, Stern, Pakete, Kuppel, Rakete und Mond reagieren (Phase 169)', async ({ page }) => {
  await startWinter(page, '2026-12-24T12:00:00');
  const bauble = page.locator('.winter-bauble').first();
  const before = await bauble.getAttribute('class');
  await page.getByTestId('hit-bauble').first().click();
  await expect(bauble).not.toHaveAttribute('class', before!);
  await page.getByTestId('hit-star').click();
  await expect(page.getByTestId('winter-tree')).toHaveClass('winter-lit');
  await page.getByTestId('hit-dome').click({ position: { x: 14, y: 80 } });
  await expect(page.getByTestId('winter-dome')).toHaveClass('winter-shaken');
  await page.getByTestId('hit-rocket').click();
  await expect(page.getByTestId('winter-rocket')).toHaveClass('winter-launched');
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'e2e-screenshots/169-weihnachten.png' });
  await page.getByTestId('hit-gift').first().click();
  await expect(page.getByTestId('hit-gift')).toHaveCount(2);
  await expect(page.getByTestId('egg-line')).not.toBeEmpty();
  await page.getByTestId('hit-moon').click();
  await expect(page.getByTestId('winter-sleigh')).toBeAttached();
  await page.clock.fastForward(6_000);
  await expect(page.getByTestId('winter-tree')).not.toHaveClass('winter-lit');
  await openTab(page, 'Einstellungen');
  await settingsTab(page, 'Spiel').click();
  await expect(page.getByTestId('finds-count')).toHaveText('5 von 13 Verstecken gefunden');
  await expect(page.getByTestId('finds').getByRole('listitem')).toHaveText(['Ausgepacktes Paket', 'Geschmückter Baum', 'Schneekuppel', 'Festrakete', 'Mond']);
});

test('Neujahrsgrafik: Klicks in den Himmel starten eigene Raketen, die zehnte das Finale (Phase 169)', async ({ page }) => {
  await startWinter(page, '2026-12-31T22:00:00');
  const sky = page.locator('.winter-sky');
  const own = page.getByTestId('own-firework');
  await sky.click({ position: { x: 200, y: 60 } });
  await expect(own).toHaveCount(1);
  await expect(own).toHaveCount(0);
  for (let i = 0; i < 9; i++) await sky.click({ position: { x: 120 + i * 30, y: 50 + (i % 3) * 20 } });
  await expect(page.getByTestId('egg-line')).toHaveText(/^Großes Finale!/);
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'e2e-screenshots/169-neujahr.png' });
});

test('Heimatwelt, Komet, Abspann und Tastenfolge landen im Sammelalbum (Phase 169)', async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => 0.05;
  });
  await page.clock.install({ time: new Date('2026-07-01T12:00:00') });
  await loadSession(page, unprotectedSession());
  await openTab(page, 'Werft & Flotte');
  const line = page.getByTestId('egg-line');
  const planet = page.getByRole('button', { name: 'Heimatwelt' });
  await planet.click();
  await planet.click();
  await expect(line).toBeEmpty();
  await planet.click();
  await expect(line).not.toBeEmpty();
  await page.screenshot({ path: 'e2e-screenshots/169-werft.png' });

  await openTab(page, 'Galaxie');
  const comet = page.getByTestId('egg-comet');
  await expect(comet).toHaveCount(0);
  await page.clock.fastForward(41_000);
  await expect(comet).toBeVisible();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'e2e-screenshots/169-komet.png' });
  const box = (await comet.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(comet).toHaveCount(0);
  await expect(line).toContainText('Komet');

  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) await page.keyboard.press(key);
  await expect(page.getByTestId('egg-fleet')).toHaveCount(10);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'e2e-screenshots/169-parade.png' });

  const version = page.locator('.legal-version');
  for (let i = 0; i < 6; i++) await version.click();
  const credits = page.getByTestId('credits');
  await expect(credits).toHaveCount(0);
  await version.click();
  await expect(credits).toBeVisible();
  await page.waitForTimeout(8000);
  await page.screenshot({ path: 'e2e-screenshots/169-abspann.png' });
  await credits.getByRole('button', { name: 'Schließen' }).click();
  await expect(credits).toHaveCount(0);

  await page.reload();
  await openTab(page, 'Einstellungen');
  await settingsTab(page, 'Spiel').click();
  await expect(page.getByTestId('finds').getByRole('listitem')).toHaveText(['Funkspruch der Heimatwelt', 'Komet', 'Abspann', 'Flottenparade']);
  await page.screenshot({ path: 'e2e-screenshots/169-album.png' });
});

test('Verstecke bei reduzierter Bewegung: Sprüche statt Bewegung (Phase 169)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startWinter(page, '2026-12-24T12:00:00');
  expect(await tricks(page.getByTestId('own-crest'), 5)).toEqual(new Set(['line']));
  expect(await tricks(page.getByTestId('race-mark').getByTestId('santa-hat'), 4)).toEqual(new Set(['color', 'line']));
  await page.getByTestId('hit-moon').click();
  await expect(page.getByTestId('winter-sleigh')).toHaveCount(0);
  await expect(page.getByTestId('egg-line')).not.toBeEmpty();
});
