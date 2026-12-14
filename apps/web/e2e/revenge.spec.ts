import { expect, test } from './test';

import { REVENGE_TICKS } from '@quadrant-reign/game-core';
import { attackedSession, loadSession } from './fixtures';
import { openTab } from './nav';

// Kleine Datei, bisher nacheinander geprüft: bleibt in einem Worker (fullyParallel gilt sonst überall).
test.describe.configure({ mode: 'default' });

test('Racherecht: Bericht, Markierung in der Galaxie, Gegenangriff verbraucht es', async ({ page }) => {
  const { session, enemyName, combatTick } = attackedSession();
  await loadSession(page, session);

  // Kampfbericht des Verteidigers nennt das Racherecht
  await openTab(page, 'Berichte');
  await expect(page.getByText(`· Racherecht bis Tick ${combatTick + REVENGE_TICKS}`)).toBeVisible();

  // Galaxie: der Angreifer ist erreichbar, obwohl er zu klein ist, und markiert
  await openTab(page, 'Galaxie');
  const row = page.locator('table.targets').getByRole('row').filter({ hasText: enemyName });
  await expect(row).toBeVisible();
  await expect(row.locator('.tag.revenge')).toHaveText(`Racherecht · noch ${REVENGE_TICKS} T`);
  // 0.97.1: Einschränkungen als Etikett am Namen, keine Spalte „Status“ mehr
  await expect(row.getByRole('cell').first().locator('.tag.revenge')).toBeVisible();
  await expect(page.locator('table.targets').getByRole('columnheader', { name: 'Status' })).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/14-racherecht.png', fullPage: true });

  // Gegenangriff verbraucht das Recht; danach landet der Angreifer bei den nicht erreichbaren Imperien
  await row.getByRole('button', { name: 'Angriff' }).click();
  await page.getByRole('row', { name: /Geleitfregatte/ }).getByRole('button', { name: 'Alle' }).click();
  await page.getByRole('button', { name: 'Flotte entsenden' }).click();
  const blocked = page.locator('table.blocked');
  await expect(blocked.getByRole('row').filter({ hasText: enemyName })).toContainText('zu klein');
  await expect(page.locator('.tag.revenge')).toHaveCount(0);
});
