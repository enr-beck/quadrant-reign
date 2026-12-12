import { expect, test } from '../test';
import { loadSession, marketSession, refinerySession } from '../fixtures';
import { openTab } from '../nav';
import { startGame, stat, expectFitsDigits, ticks, panel } from './helpers';

// Einzelspiel: Markt und Nexium
// Rein lokale Tests (eigene Seite, eigener localStorage, kein Server): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker und bestimmte die Dauer des Chromium-Jobs in CI.
test.describe.configure({ mode: 'parallel' });

test('Markt: Angebot einstellen, Preisgrenzen, zurückziehen, Kursgraph und Berichte', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Markt');
  await expect(page.getByTestId('market-price')).toHaveText('4,00 Cr');
  await expect(page.getByText('Erlaubte Preise: 2,00 bis 6,00 Credits')).toBeVisible();
  const num = async (label: string) => Number((await stat(page, label).innerText()).replace(/\D/g, ''));
  const form = panel(page, 'Handeln');
  const preview = page.getByTestId('market-preview');

  // Ohne fremde Angebote: Kaufen ohne Rest geht nicht
  await expect(form.getByRole('button', { name: 'Kaufen', exact: true }).first()).toHaveAttribute('aria-pressed', 'true');
  await form.getByRole('button', { name: /Rest als Angebot einstellen/ }).click();
  await expect(preview).toContainText('Kein passendes Angebot zum sofortigen Handel');
  await expect(preview).toContainText('Ohne Angebot: 1.000 Titanium werden nicht gehandelt');
  await expect(form.locator('.reason')).toHaveText('Kein passendes Angebot');
  await form.getByRole('button', { name: /Rest als Angebot einstellen/ }).click();

  // Verkaufsangebot: Titanium wird reserviert
  await form.getByRole('button', { name: 'Verkaufen', exact: true }).first().click();
  await form.getByLabel('Mindestpreis je Titanium').fill('7');
  await expect(form.locator('.reason')).toHaveText('Preis außerhalb des erlaubten Bereichs');
  await form.getByLabel('Mindestpreis je Titanium').fill('5,25');
  await expect(preview).toContainText('Als Angebot: 1.000 Titanium zu 5,25 (reserviert 1.000 Ti)');
  const titanium = await num('Titanium');
  await form.locator('.action').getByRole('button', { name: 'Verkaufen', exact: true }).click();
  await expect.poll(() => num('Titanium')).toBe(titanium - 1000);
  const own = page.getByTestId('own-orders');
  await expect(own.getByRole('row').nth(1)).toContainText('Verkauf');
  await expect(own.getByRole('row').nth(1)).toContainText('5,25');
  await expect(own.getByRole('row').nth(1)).toContainText('1.000 Ti');

  // Zurückziehen: Titanium zurück
  await own.getByRole('button', { name: 'Verkaufsangebot zu 5,25 zurückziehen' }).click();
  await expect(page.getByText('Du hast keine offenen Angebote.')).toBeVisible();
  await expect.poll(() => num('Titanium')).toBe(titanium);

  // Kursgraph: ohne Handel flach beim Durchschnittspreis, Tooltip und Tabelle
  const chart = page.locator('.price-chart');
  await expect(chart).toContainText('Der Verlauf füllt sich ab dem nächsten Tick.');
  await ticks(page, 3);
  await expect(chart.locator('path.series')).toHaveCount(1);
  await expect(chart.getByRole('img')).toHaveAttribute('aria-label', /^Kursverlauf von Tick 0 bis 3: zwischen [\d,]+ und [\d,]+ Credits, zuletzt [\d,]+$/);
  const svg = chart.locator('svg');
  const box = (await svg.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height / 2);
  await expect(chart.locator('.chart-tooltip')).toHaveText(/^Tick \d \d,\d\d Cr$/);
  await page.screenshot({ path: 'e2e-screenshots/11-kursgraph.png' });
  await page.mouse.move(0, 0);
  await chart.getByText('Werte als Tabelle').click();
  await expect(chart.locator('table tbody tr')).toHaveCount(4);

  // Berichte
  await openTab(page, 'Berichte');
  await expect(page.getByText('Verkaufsangebot über 1.000 Titanium zu 5,25 eingestellt')).toBeVisible();
  await expect(page.getByText('Verkaufsangebot über 1.000 Titanium zu 5,25 zurückgezogen – 1.000 Ti zurück')).toBeVisible();
});

test('Markt: sofort mit dem System handeln, zählt nicht zum Kurs', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Markt');
  const system = panel(page, 'Sofort mit dem System handeln');
  await expect(system).toContainText('Das System kauft dir Titanium zu 2,00 ab und verkauft es zu 6,00 Credits');
  const preview = page.getByTestId('system-preview');

  // Verkaufen (Vorauswahl): 1.000 Titanium für 2.000 Credits
  await expect(system.getByRole('button', { name: 'Verkaufen', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(preview).toHaveText('1.000 Titanium für 2.000 Cr verkaufen');
  // Start: 50.000 Credits, 10.000 Titanium
  await expect(stat(page, 'Credits')).toHaveText('50.000');
  await expect(stat(page, 'Titanium')).toHaveText('10.000');
  await system.getByRole('button', { name: 'An das System verkaufen' }).click();
  await expect(stat(page, 'Titanium')).toHaveText('9.000');
  await expect(stat(page, 'Credits')).toHaveText('52.000');

  // Kaufen: 500 Titanium für 3.000 Credits; zu viel geht nicht
  await system.getByRole('button', { name: 'Kaufen', exact: true }).click();
  const amount = system.getByRole('spinbutton', { name: 'Sofort mit dem System handeln: Menge Titanium' });
  await amount.fill('500');
  await expect(preview).toHaveText('500 Titanium für 3.000 Cr kaufen');
  await system.getByRole('button', { name: 'Vom System kaufen' }).click();
  await expect(stat(page, 'Titanium')).toHaveText('9.500');
  await expect(stat(page, 'Credits')).toHaveText('49.000');
  await amount.fill('100000000');
  await expect(system.locator('.reason')).toHaveText('Nicht genug Credits');
  await page.screenshot({ path: 'e2e-screenshots/12-markt-system.png', fullPage: true });

  // Kurs bleibt, Berichte unter „Wirtschaft“
  await ticks(page, 1);
  await expect(page.getByTestId('market-price')).toHaveText('4,00 Cr');
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Wirtschaft', exact: true }).click();
  await expect(page.getByText('1.000 Titanium an das System verkauft für 2.000 Credits (2,00 je Titanium)')).toBeVisible();
  await expect(page.getByText('500 Titanium vom System gekauft für 3.000 Credits (6,00 je Titanium)')).toBeVisible();
});

test('Markt: Angebotsliste zusammengefasst, Übernehmen und Teilkauf', async ({ page }) => {
  await loadSession(page, marketSession());
  await openTab(page, 'Markt');
  const num = async (label: string) => Number((await stat(page, label).innerText()).replace(/\D/g, ''));

  // Gleiche Preise zusammengefasst, günstigste Verkäufer und höchste Käufer zuerst, ohne Namen
  const sells = page.getByTestId('book-sell');
  await expect(sells.getByRole('row').nth(1)).toHaveText(/4,20\s*2\.500\s*2/);
  await expect(sells.getByRole('row').nth(2)).toHaveText(/4,50\s*800\s*1/);
  const buys = page.getByTestId('book-buy');
  await expect(buys.getByRole('row').nth(1)).toHaveText(/3,80\s*1\.200\s*1/);
  await expect(buys.getByRole('row').nth(2)).toHaveText(/3,60\s*500\s*1/);
  await expect(page.getByTestId('own-orders')).toContainText('5,00');
  await page.screenshot({ path: 'e2e-screenshots/09-markt.png', fullPage: true });

  // Übernehmen füllt das Formular: kaufen, ganze Menge der Zeile, ihr Preis
  await sells.getByRole('button', { name: 'Verkaufsangebote zu 4,20 übernehmen' }).click();
  const form = panel(page, 'Handeln');
  await expect(form.getByRole('button', { name: 'Kaufen', exact: true }).first()).toHaveAttribute('aria-pressed', 'true');
  await expect(form.getByLabel('Menge Titanium', { exact: true })).toHaveValue('2500');
  await expectFitsDigits(form.getByLabel('Menge Titanium', { exact: true }), 9);
  await expect(form.getByLabel('Höchstpreis je Titanium')).toHaveValue('4,20');
  await expect(page.getByTestId('market-preview')).toHaveText('Sofort: 2.500 Titanium für 10.500 Cr zzgl. 210 Cr Gebühr');

  // Teilkauf: 1.000 zu 4,20 plus 2 % Gebühr
  await form.getByLabel('Menge Titanium', { exact: true }).fill('1000');
  const credits = await num('Credits');
  const titanium = await num('Titanium');
  await form.locator('.action').getByRole('button', { name: 'Kaufen', exact: true }).click();
  await expect.poll(() => num('Credits')).toBe(credits - 4284);
  await expect.poll(() => num('Titanium')).toBe(titanium + 1000);
  await expect(sells.getByRole('row').nth(1)).toHaveText(/4,20\s*1\.500\s*2/);

  // Verkaufen an den Meistbietenden über Übernehmen
  await buys.getByRole('button', { name: 'Kaufgesuche zu 3,80 übernehmen' }).click();
  await expect(form.getByRole('button', { name: 'Verkaufen', exact: true }).first()).toHaveAttribute('aria-pressed', 'true');
  await expect(form.getByLabel('Mindestpreis je Titanium')).toHaveValue('3,80');
  await expect(page.getByTestId('market-preview')).toHaveText('Sofort: 1.200 Titanium für 4.560 Cr abzgl. 92 Cr Gebühr');

  await openTab(page, 'Berichte');
  await expect(page.getByText('1.000 Titanium für 4.200 Credits gekauft (zzgl. 84 Gebühr)')).toBeVisible();
});

test('Nexium: Raffinerien umwandeln und pausieren, eigener Markt mit Systemhandel (Phase 89)', async ({ page }) => {
  await loadSession(page, refinerySession());
  // Zwei Raffinerien mit Nexium-Synthese 1: 2 × 6 × 1,05 = 12 Nexium aus 100 Ti und 400 Cr je Tick
  await expect(stat(page, 'Nexium')).toHaveText('50');
  await openTab(page, 'Quadranten');
  const refineries = panel(page, 'Raffinerien');
  await expect(page.getByTestId('refinery-status')).toHaveText('Nächster Tick: −100 Ti und −400 Cr → +12 Nexium');
  await page.screenshot({ path: 'e2e-screenshots/40-raffinerien.png', fullPage: true });
  await ticks(page, 1);
  await expect(stat(page, 'Nexium')).toHaveText('62');

  // Pausiert: nichts wird umgewandelt
  await refineries.getByRole('button', { name: 'Raffinerien pausieren' }).click();
  await expect(page.getByTestId('refinery-status')).toHaveText('Pausiert: Titanium und Credits bleiben im Vorrat, es entsteht kein Nexium.');
  await ticks(page, 1);
  await expect(stat(page, 'Nexium')).toHaveText('62');
  await refineries.getByRole('button', { name: 'Raffinerien fortsetzen' }).click();
  await expect(refineries.getByRole('button', { name: 'Raffinerien pausieren' })).toBeVisible();

  // Eigener Markt: Startpreis 100, das System kauft zu 50 und verkauft zu 150
  await openTab(page, 'Markt');
  await panel(page, 'Markt').getByRole('button', { name: 'Nexium', exact: true }).click();
  await expect(page.getByText('Durchschnittspreis je Nexium:')).toBeVisible();
  await expect(page.getByTestId('market-price')).toHaveText('100,00 Cr');
  await expect(panel(page, 'Handeln').getByLabel('Höchstpreis je Nexium')).toHaveValue('100,00');
  const system = panel(page, 'Sofort mit dem System handeln');
  await expect(system).toContainText('Das System kauft dir Nexium zu 50,00 ab und verkauft es zu 150,00 Credits');
  await expect(page.getByTestId('system-preview')).toHaveText('40 Nexium für 2.000 Cr verkaufen');
  await page.screenshot({ path: 'e2e-screenshots/41-markt-nexium.png', fullPage: true });
  await system.getByRole('button', { name: 'An das System verkaufen' }).click();
  await expect(stat(page, 'Nexium')).toHaveText('22');

  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Wirtschaft', exact: true }).click();
  await expect(page.getByText('40 Nexium an das System verkauft für 2.000 Credits (50,00 je Nexium)')).toBeVisible();
});
