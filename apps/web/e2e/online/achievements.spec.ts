import { expect, test } from '../test';
import { openTab } from '../nav';
import { registerOnline } from '../online-helpers';
import { WORLD_PATH } from '../paths';

test('Online: Allianz gründen bringt Erfolge ans Konto (Phase 170)', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(WORLD_PATH);
  await registerOnline(page, { empire: 'Erfolgreich', race: 'Terraner' });
  await openTab(page, 'Allianz');
  await page.getByLabel('Name', { exact: true }).fill('Ehrenbund');
  await page.getByLabel('Kürzel').fill('EHR');
  await page.getByRole('button', { name: 'Gründen' }).click();
  const toast = page.getByTestId('achievement-toast');
  await expect(toast).toContainText('neue Erfolge');
  await page.screenshot({ path: 'e2e-screenshots/170-erfolge-hinweis.png' });
  await toast.getByRole('button', { name: 'Ansehen' }).click();
  await expect(page.getByTestId('achievement-allianceFounded')).toContainText('Zuletzt am');
  await expect(page.getByTestId('achievements-count')).toContainText('von 53');
  await expect(page.getByTestId('achievement-seasonRank')).toContainText('Platz 1');
});
