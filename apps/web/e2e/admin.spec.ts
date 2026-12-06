import { expect, test, type Page } from '@playwright/test';

/** Admin-Testserver (playwright.config.ts): jedes beitretende Imperium ist dort Admin. */
const ADMIN_SERVER = 'ws://localhost:8789';

const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Ansichten' }).getByRole('button', { name, exact: true });
const stat = (page: Page, label: string) =>
  page.locator('.stat').filter({ has: page.locator('.label', { hasText: new RegExp('^' + label + '$') }) }).locator('.value');
const num = (text: string | null) => Number(text!.replace(/\./g, ''));

async function joinAdminServer(page: Page, name: string) {
  await page.goto('/');
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.getByRole('button', { name: 'Online', exact: true }).click();
  await page.getByLabel('Name deines Imperiums').fill(name);
  await page.getByLabel('Server').fill(ADMIN_SERVER);
  await page.getByRole('button', { name: 'Partie beitreten' }).click();
  await expect(page.getByText('● online')).toBeVisible();
}

test('Admin: Übersicht aller Imperien, Quadranten setzen, Ereignis beim Imperium', async ({ page }) => {
  await joinAdminServer(page, 'Spielleitung');
  await tab(page, 'Admin').click();
  await expect(page).toHaveURL(/#admin$/);
  const table = page.locator('table.admin-table');
  await expect(table.getByRole('row')).toHaveCount(await table.locator('tbody tr').count() + 1);
  await expect(table.getByRole('link', { name: 'Spielleitung' })).toBeVisible();
  await expect(table.getByText('KI').first()).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/60-admin-uebersicht.png', fullPage: true });

  // Eigenes Imperium bearbeiten: +1.000 Quadranten
  await table.getByRole('link', { name: 'Spielleitung' }).click();
  await expect(page).toHaveURL(/#admin\/empire-\d+$/);
  await expect(page.getByRole('heading', { name: 'Admin: Spielleitung' })).toBeVisible();
  const quadrants = page.getByLabel('Quadranten', { exact: true });
  const before = num(await quadrants.inputValue());
  expect(num(await stat(page, 'Quadranten').textContent())).toBe(before);
  const save = page.getByRole('button', { name: 'Änderungen speichern' });
  await expect(save).toBeDisabled();
  // Zuschlag mit Vorschau; ungültige Eingabe wird angezeigt
  await page.getByLabel('Titanium', { exact: true }).fill('12x');
  await expect(page.getByText('Zahl, +Zahl oder -Zahl')).toBeVisible();
  await page.getByLabel('Titanium', { exact: true }).fill('-1000');
  await quadrants.fill('+1000');
  await expect(page.getByText(`→ ${(before + 1000).toLocaleString('de-DE')}`)).toBeVisible();
  await expect(save).toBeEnabled();
  await page.screenshot({ path: 'e2e-screenshots/61-admin-editor.png', fullPage: true });
  await save.click();
  await expect(page.getByRole('status').filter({ hasText: 'Gespeichert.' })).toBeVisible();
  await expect(stat(page, 'Quadranten')).toHaveText((before + 1000).toLocaleString('de-DE'));
  // Das Feld zeigt nun den neuen Wert als aktuellen
  await expect(quadrants).toHaveValue(String(before + 1000));
  await expect(save).toBeDisabled();
  // Protokoll dieses Imperiums mit altem und neuem Wert
  const log = page.locator('table.admin-log');
  await expect(log).toContainText(`Quadranten: ${before.toLocaleString('de-DE')} → ${(before + 1000).toLocaleString('de-DE')}`);
  await expect(log).toContainText('Titanium: 10.000 → 9.000');
  await page.screenshot({ path: 'e2e-screenshots/62-admin-protokoll.png', fullPage: true });

  // Abgelehnt vom Server: zu viele Einrichtungen für die Quadranten
  await page.getByLabel('Dock', { exact: true }).fill('999999999');
  await save.click();
  await expect(page.getByRole('status').filter({ hasText: 'Nicht genug freie Quadranten' })).toBeVisible();
  await page.getByRole('button', { name: 'Zurücksetzen' }).click();
  await expect(page.getByLabel('Dock', { exact: true })).not.toHaveValue('999999999');

  // Zurück zur Übersicht, dort der neue Wert; das Imperium hat ein Ereignis bekommen
  await page.getByRole('link', { name: 'Alle Imperien' }).click();
  await expect(page).toHaveURL(/#admin$/);
  await expect(table.getByRole('row', { name: /Spielleitung/ })).toContainText((before + 1000).toLocaleString('de-DE'));
  // Gesamtprotokoll mit Link zum Imperium
  await expect(page.getByRole('heading', { name: 'Änderungsprotokoll' })).toBeVisible();
  await expect(page.locator('table.admin-log').getByRole('link', { name: 'Spielleitung' })).toBeVisible();
  await tab(page, 'Kommandozentrale').click();
  await expect(page.getByText('Die Spielleitung hat dein Imperium angepasst').first()).toBeVisible();

  // Unbekanntes Imperium in der Adresse
  await page.evaluate(() => (location.hash = '#admin/empire-99'));
  await expect(page.getByText('Dieses Imperium gibt es nicht.')).toBeVisible();
});

test('Admin-Reiter fehlt ohne Admin-Recht und im Einzelspiel', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.getByRole('button', { name: 'Online', exact: true }).click();
  await page.getByLabel('Name deines Imperiums').fill('Ohne Recht');
  await page.getByRole('button', { name: 'Partie beitreten' }).click();
  await expect(page.getByText('● online')).toBeVisible();
  await expect(tab(page, 'Chat')).toBeVisible();
  await expect(tab(page, 'Admin')).toHaveCount(0);
  // Direkter Aufruf fällt auf die Kommandozentrale zurück
  await page.evaluate(() => (location.hash = '#admin'));
  await expect(page.getByRole('heading', { name: /Ohne Recht/ })).toBeVisible();

  await page.getByRole('button', { name: 'Partie verlassen' }).click();
  await page.getByRole('button', { name: 'Einzelspieler', exact: true }).click();
  await page.getByRole('button', { name: 'Spiel starten' }).click();
  await expect(tab(page, 'Kommandozentrale')).toBeVisible();
  await expect(tab(page, 'Admin')).toHaveCount(0);
});
