import { expect, test } from '@playwright/test';
import { REVENGE_TICKS } from '@quadrant-reign/game-core';
import { attackedSession, loadSession } from './fixtures';

test('Racherecht: Bericht, Markierung in der Galaxie, Gegenangriff verbraucht es', async ({ page }) => {
  const { session, enemyName, combatTick } = attackedSession();
  await loadSession(page, session);
  const tab = (name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true });

  // Kampfbericht des Verteidigers nennt das Racherecht
  await tab('Berichte').click();
  await expect(page.getByText(`· Racherecht bis Tick ${combatTick + REVENGE_TICKS}`)).toBeVisible();

  // Galaxie: der Angreifer ist trotz Größe erreichbar und markiert
  await tab('Galaxie').click();
  const row = page.locator('table.targets').getByRole('row').filter({ hasText: enemyName });
  await expect(row).toBeVisible();
  await expect(row.locator('.tag.revenge')).toHaveText(`Racherecht · noch ${REVENGE_TICKS} T`);
  await expect(row.locator('td[data-label="Status"]')).toContainText('angreifbar');
  await page.screenshot({ path: 'e2e-screenshots/14-racherecht.png', fullPage: true });

  // Gegenangriff verbraucht das Recht; danach landet der Angreifer bei den nicht erreichbaren Imperien
  await row.getByRole('button', { name: 'Angriff' }).click();
  await page.getByRole('row', { name: /Geleitfregatte/ }).getByRole('button', { name: 'Alle' }).click();
  await page.getByRole('button', { name: 'Flotte entsenden' }).click();
  const blocked = page.locator('table.blocked');
  await expect(blocked.getByRole('row').filter({ hasText: enemyName })).toContainText('zu groß');
  await expect(page.locator('.tag.revenge')).toHaveCount(0);
});
