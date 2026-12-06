import { expect, test, type Page } from '@playwright/test';
import { AWAY_KEY } from '../src/game/away';
import { attackedSession, loadSession } from './fixtures';
import { registerOnline } from './online-helpers';

const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Ansichten' }).getByRole('button', { name, exact: true });

/** Lesemarke auf den Anfang der Partie zurücksetzen: beim Neuladen gilt alles als verpasst. */
async function rewindSeenMarker(page: Page) {
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ local: { tick: 0, eventId: -1 } })), AWAY_KEY);
  await page.reload();
}

test('Während du weg warst: Zusammenfassung nach dem Zurückkehren, Bericht öffnen, schließen', async ({ page }) => {
  const { session, enemyName } = attackedSession();
  await loadSession(page, session);
  // Erster Besuch dieser Partie: noch keine Marke, also keine Zusammenfassung
  await expect(tab(page, 'Berichte')).toBeVisible();
  await expect(page.locator('.away')).toHaveCount(0);

  await rewindSeenMarker(page);
  const away = page.getByRole('region', { name: 'Während du weg warst' });
  await expect(away).toBeVisible();
  await expect(away).toContainText('1× angegriffen');
  await expect(away).toContainText(`Racherecht gegen ${enemyName}`);
  await page.screenshot({ path: 'e2e-screenshots/70-waehrend-du-weg-warst.png', fullPage: true });

  // Bericht aus der Zusammenfassung öffnen: die Zusammenfassung bleibt über den Reitern stehen
  await away.getByRole('link').first().click();
  await expect(page).toHaveURL(/#reports\/\d+$/);
  await expect(away).toBeVisible();
  await away.getByRole('button', { name: 'Verstanden' }).click();
  await expect(away).toHaveCount(0);

  // Die Marke ist fortgeschrieben: Neuladen zeigt nichts mehr
  await page.reload();
  await expect(tab(page, 'Berichte')).toBeVisible();
  await expect(page.locator('.away')).toHaveCount(0);
});

test('Feedback aus dem Einzelspiel und vom Startbildschirm', async ({ page }) => {
  await loadSession(page, attackedSession().session);
  await tab(page, 'Markt').click();
  await page.getByRole('button', { name: 'Feedback', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Feedback an die Entwickler' });
  await expect(dialog).toBeVisible();
  // Kontext: Modus, Reiter, Server
  await expect(dialog).toContainText('Einzelspiel');
  await expect(dialog).toContainText('Reiter Markt');
  await expect(dialog).toContainText('Server: ws://localhost:8788');
  const send = dialog.getByRole('button', { name: 'Senden' });
  await expect(send).toBeDisabled();
  await dialog.getByLabel('Art').selectOption('balance');
  await dialog.getByLabel('Deine Nachricht').fill('Der Markt schwankt zu stark.');
  await expect(dialog).toContainText('28 / 2.000 Zeichen');
  await page.screenshot({ path: 'e2e-screenshots/71-feedback-dialog.png' });
  await send.click();
  await expect(dialog.getByRole('status')).toHaveText('Danke! Dein Feedback ist angekommen.');
  await dialog.getByRole('button', { name: 'Schließen' }).click();
  await expect(dialog).toBeHidden();

  // Startbildschirm: ebenfalls erreichbar
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole('button', { name: 'Spiel starten' })).toBeVisible();
  await page.getByRole('button', { name: 'Feedback', exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog).not.toContainText('Tick');
  await dialog.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(dialog).toBeHidden();
});

test('Feedback-Server nicht erreichbar: Hinweis statt Absturz', async ({ page }) => {
  await loadSession(page, attackedSession().session);
  await page.routeWebSocket(/:8788/, (ws) => ws.close());
  await page.getByRole('button', { name: 'Feedback', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Feedback an die Entwickler' });
  await dialog.getByLabel('Deine Nachricht').fill('Test ohne Server');
  await dialog.getByRole('button', { name: 'Senden' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Der Spielserver ist gerade nicht erreichbar. Versuch es später noch einmal.');
});

test('Admin: Feedback aus der Online-Partie erscheint sofort, als gelesen markieren', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await registerOnline(page, { empire: 'Feedbackleitung', server: 'ws://localhost:8789' });
  await page.getByRole('button', { name: 'Feedback', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Feedback an die Entwickler' });
  await expect(dialog).toContainText('Online');
  await expect(dialog).toContainText('Benutzernamen');
  await dialog.getByLabel('Art').selectOption('bug');
  await dialog.getByLabel('Deine Nachricht').fill('Admin-Test: Knopf verschwindet');
  await dialog.getByRole('button', { name: 'Senden' }).click();
  await expect(dialog.getByRole('status')).toBeVisible();
  await dialog.getByRole('button', { name: 'Schließen' }).click();

  // Ungelesen-Zähler am Admin-Reiter
  await expect(tab(page, 'Admin').locator('.badge')).toBeVisible();
  await tab(page, 'Admin').click();
  const panel = page.locator('.admin-feedback');
  const item = panel.locator('li').filter({ hasText: 'Admin-Test: Knopf verschwindet' });
  await expect(item).toBeVisible();
  await expect(item).toContainText('Feedbackleitung');
  await expect(item).toHaveClass(/unread/);
  await page.screenshot({ path: 'e2e-screenshots/72-admin-feedback.png', fullPage: true });
  await page.getByRole('button', { name: 'Alle als gelesen markieren' }).click();
  await expect(item).not.toHaveClass(/unread/);
  await expect(tab(page, 'Admin').locator('.badge')).toHaveCount(0);
});
