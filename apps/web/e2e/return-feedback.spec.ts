import { expect, test } from './test';
import type { Page } from '@playwright/test';
import { attackedSession, attackedSessionWithProgress, loadSession, REWOUND_SEEN_MARKER, UNSEEN_HOSTILE_MARKER } from './fixtures';
import { registerOnline } from './online-helpers';
import { adminSection, group, openMenu, openTab, resetStorage, tab } from './nav';

// Teilt sich Zustand des Admin-Testservers (Imperien, Ticks, Einstellungen): nacheinander in einem Worker.
test.describe.configure({ mode: 'default' });


test('Während du weg warst: Zusammenfassung nach dem Zurückkehren, Bericht öffnen, schließen', async ({ page }) => {
  const { session, enemyName } = attackedSessionWithProgress();
  await loadSession(page, session);
  // Erster Besuch dieser Partie: noch keine Marke, also keine Zusammenfassung
  await expect(group(page, 'Militär')).toBeVisible();
  await expect(page.locator('.away')).toHaveCount(0);

  // Mit Lesemarke vom Anfang der Partie neu öffnen
  await loadSession(page, session, REWOUND_SEEN_MARKER);
  const away = page.getByRole('region', { name: 'Während du weg warst' });
  await expect(away).toBeVisible();
  await expect(away).toContainText('1× angegriffen');
  await expect(away).toContainText(`Racherecht gegen ${enemyName}`);
  // Fertige Einrichtungen und Schiffe je Art, Forschung mit Stufe vorher → nachher
  await expect(away).toContainText('Neue Einrichtungen: 3× Weltraumhafen, 2× Titanium-Mine');
  await expect(away).toContainText('Neue Schiffe: 5× Geleitfregatte, 2× Linienkreuzer');
  await expect(away).toContainText('Forschung: Waffentechnologie 0 → 2');
  await page.screenshot({ path: 'e2e-screenshots/70-waehrend-du-weg-warst.png', fullPage: true });

  // Bericht aus der Zusammenfassung öffnen: die Zusammenfassung bleibt über den Reitern stehen
  await away.getByRole('link').first().click();
  await expect(page).toHaveURL(/#reports\/\d+$/);
  await expect(away).toBeVisible();
  await away.getByRole('button', { name: 'Verstanden' }).click();
  await expect(away).toHaveCount(0);

  // Die Marke ist fortgeschrieben: Neuladen zeigt nichts mehr
  await page.reload();
  await expect(group(page, 'Militär')).toBeVisible();
  await expect(page.locator('.away')).toHaveCount(0);
});

test('Feedback aus dem Einzelspiel und vom Startbildschirm', async ({ page }) => {
  await loadSession(page, attackedSession().session);
  await openTab(page, 'Markt');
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
  await resetStorage(page);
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

  // Ungelesen-Zähler am Menü und am Admin-Reiter darin
  await expect(group(page, 'Menü').locator('.badge')).toBeVisible();
  await openMenu(page);
  await expect(tab(page, 'Admin').locator('.badge')).toBeVisible();
  await openTab(page, 'Admin');
  await expect(adminSection(page, 'Feedback').locator('.badge')).toBeVisible();
  await adminSection(page, 'Feedback').click();
  await expect(page).toHaveURL(/#admin\/feedback$/);
  const panel = page.locator('.admin-feedback');
  const item = panel.locator('li').filter({ hasText: 'Admin-Test: Knopf verschwindet' });
  await expect(item).toBeVisible();
  await expect(item).toContainText('Feedbackleitung');
  await expect(item).toHaveClass(/unread/);
  await page.screenshot({ path: 'e2e-screenshots/72-admin-feedback.png', fullPage: true });
  await page.getByRole('button', { name: 'Alle als gelesen markieren' }).click();
  await expect(item).not.toHaveClass(/unread/);
  await openMenu(page);
  await expect(tab(page, 'Admin').locator('.badge')).toHaveCount(0);
});

test('Hinweis auf feindliche Aktionen: Zähler an „Militär“ und „Berichte“, Sprung in die Berichte, bleibt gesehen', async ({ page }) => {
  const { session, enemyName } = attackedSession();
  await loadSession(page, session, UNSEEN_HOSTILE_MARKER);
  const notice = page.getByRole('alert', { name: 'Feindliche Aktionen gegen dein Imperium' });
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('1 seit deinem letzten Blick');
  await expect(notice).toContainText(enemyName);
  await expect(group(page, 'Militär').locator('.badge')).toHaveText('1');
  await page.screenshot({ path: 'e2e-screenshots/74-angriffshinweis.png', fullPage: true });

  // Andere Reiter: der Hinweis bleibt stehen
  await openTab(page, 'Quadranten');
  await expect(notice).toBeVisible();

  // Zu den Berichten: Hinweis und Zähler verschwinden
  await notice.getByRole('button', { name: 'Zu den Berichten' }).click();
  await expect(page).toHaveURL(/#reports$/);
  await expect(notice).toHaveCount(0);
  await expect(group(page, 'Militär').locator('.badge')).toHaveCount(0);
  await expect(tab(page, 'Berichte').locator('.badge')).toHaveCount(0);

  // Gesehen bleibt gesehen
  await page.reload();
  await openTab(page, 'Kommandozentrale');
  await expect(group(page, 'Militär')).toBeVisible();
  await expect(notice).toHaveCount(0);
});

test('Hinweis auf feindliche Aktionen lässt sich mit „Gesehen“ schließen; ohne Lesemarke gilt Bisheriges als gesehen', async ({ page }) => {
  const { session } = attackedSession();
  // Erster Start dieser Partie im Browser: kein Hinweis auf den Kampf von früher
  await loadSession(page, session);
  await expect(group(page, 'Militär')).toBeVisible();
  await expect(page.locator('.hostile-notice')).toHaveCount(0);

  await loadSession(page, session, UNSEEN_HOSTILE_MARKER);
  const notice = page.getByRole('alert', { name: 'Feindliche Aktionen gegen dein Imperium' });
  await notice.getByRole('button', { name: 'Gesehen' }).click();
  await expect(notice).toHaveCount(0);
  await expect(group(page, 'Militär').locator('.badge')).toHaveCount(0);
  await page.reload();
  await expect(group(page, 'Militär')).toBeVisible();
  await expect(notice).toHaveCount(0);
});
