import { readFileSync } from 'node:fs';
import { expect, test } from '../test';
import { E2E_PASSWORD, registerOnline, uniqueUsername } from '../online-helpers';
import { openMenu, openTab, settingsTab } from '../nav';

// Konten im Online-Spiel: Anmelden, Abmelden, Passwort, Datenexport, Konto löschen.
// Jeder Test legt eigene Konten und Imperien an und läuft parallel (fullyParallel).

test('Konten: Anmelden auf einem zweiten Gerät, Abmelden, falsches Passwort', async ({ browser }) => {
  const first = await (await browser.newContext()).newPage();
  await first.goto('/');
  const username = await registerOnline(first, { empire: 'Wanderer', race: 'Nyxari' });
  await first.screenshot({ path: 'e2e-screenshots/45-konto-registriert.png', fullPage: true });

  // Anderes Gerät (eigener localStorage): falsches Passwort, dann richtig – gleiches Imperium
  const second = await (await browser.newContext()).newPage();
  await second.goto('/');
  await second.getByRole('button', { name: 'Online' }).click();
  await second.getByLabel('Benutzername').fill(username.toUpperCase());
  await second.getByLabel('Passwort').fill('falsches-passwort');
  await second.locator('button[type="submit"]', { hasText: 'Anmelden' }).click();
  await expect(second.getByRole('alert')).toHaveText('Benutzername oder Passwort falsch');
  await expect(second.getByLabel('Passwort')).toHaveValue('');
  await second.screenshot({ path: 'e2e-screenshots/46-konto-anmelden-fehler.png', fullPage: true });
  await second.getByLabel('Passwort').fill(E2E_PASSWORD);
  await second.locator('button[type="submit"]', { hasText: 'Anmelden' }).click();
  await expect(second.getByText('● online')).toBeVisible();
  await expect(second.getByRole('heading', { name: /Wanderer · Nyxari/ })).toBeVisible();
  // Das erste Gerät wird abgemeldet (anderes Fenster)
  await expect(first.getByRole('alert')).toHaveText('Dein Imperium wurde in einem anderen Fenster geöffnet');

  // Neuladen setzt mit der Sitzung fort, ohne Passwort
  await second.reload();
  await expect(second.getByRole('heading', { name: /Wanderer · Nyxari/ })).toBeVisible();

  // Abmelden: zurück zum Anmeldeformular, kein automatisches Fortsetzen mehr
  await openMenu(second);
  await second.getByRole('button', { name: 'Abmelden' }).click();
  await expect(second.locator('button[type="submit"]', { hasText: 'Anmelden' })).toBeVisible();
  await expect(second.getByText('Gespeicherte Anmeldung')).toHaveCount(0);
  await second.reload();
  await expect(second.getByRole('button', { name: 'Spiel starten' })).toBeVisible();
  await expect(second.getByText('● online')).toHaveCount(0);
  await second.getByRole('button', { name: 'Online', exact: true }).click();
  await expect(second.getByText('Gespeicherte Anmeldung')).toHaveCount(0);
});

test('Konten: vergebener Name und zu kurzes Passwort', async ({ page }) => {
  await page.goto('/');
  const username = await registerOnline(page, { empire: 'Erstbesitz' });
  const other = await (await page.context().browser()!.newContext()).newPage();
  await other.goto('/');
  await other.getByRole('button', { name: 'Online' }).click();
  await other.getByRole('button', { name: 'Registrieren', exact: true }).click();
  await other.getByLabel('Benutzername').fill(username.toLowerCase());
  await other.getByLabel('Passwort').fill('kurz');
  await other.getByRole('button', { name: 'Konto anlegen' }).click();
  await expect(other.getByRole('alert')).toContainText('Passwort');
  await other.getByLabel('Passwort').fill(E2E_PASSWORD);
  await other.getByRole('button', { name: 'Konto anlegen' }).click();
  await expect(other.getByRole('alert')).toContainText('vergeben');
});

test('Konten: Passwort ändern, Daten herunterladen, Konto löschen', async ({ browser }) => {
  const first = await (await browser.newContext()).newPage();
  await first.goto('/');
  const username = await registerOnline(first, { empire: 'Kontoreich', race: 'Terraner' });

  // Zweites Gerät meldet sich an; das erste behält seine (alte) Sitzung im Browser
  const second = await (await browser.newContext({ acceptDownloads: true })).newPage();
  await second.goto('/');
  await second.getByRole('button', { name: 'Online' }).click();
  await second.getByLabel('Benutzername').fill(username);
  await second.getByLabel('Passwort').fill(E2E_PASSWORD);
  await second.locator('button[type="submit"]', { hasText: 'Anmelden' }).click();
  await expect(second.getByText('● online')).toBeVisible();

  await openTab(second, 'Konto');
  await expect(second).toHaveURL(/#account$/);
  await expect(second.getByText(`Angemeldet als ${username}.`)).toBeVisible();
  // Meine Seasons (Phase 125): Antwort des Servers ist da (neues Konto: noch keine beendete Season)
  await expect(second.getByRole('heading', { name: 'Meine Seasons' })).toBeVisible();
  await expect(second.getByText(/Noch keine beendete Season mit diesem Konto|Das Season-Archiv ist gerade nicht erreichbar/)).toBeVisible();
  await second.screenshot({ path: 'e2e-screenshots/48-konto.png', fullPage: true });

  // Passwort ändern: erst falsch, dann richtig
  const passwordForm = second.getByRole('form', { name: 'Passwort ändern' });
  const change = async (current: string, next: string) => {
    await passwordForm.getByLabel('Aktuelles Passwort').fill(current);
    await passwordForm.getByLabel('Neues Passwort', { exact: true }).fill(next);
    await passwordForm.getByLabel('Neues Passwort wiederholen').fill(next);
    await passwordForm.getByRole('button', { name: 'Passwort ändern' }).click();
  };
  await change('falsch-123', 'neues-pw-1');
  await expect(passwordForm.getByRole('alert')).toHaveText('Benutzername oder Passwort falsch');
  await change(E2E_PASSWORD, 'neues-pw-1');
  await expect(passwordForm.getByRole('status')).toHaveText('Passwort geändert. Andere Geräte sind abgemeldet.');
  await expect(passwordForm.getByLabel('Aktuelles Passwort')).toHaveValue('');

  // Die Sitzung des ersten Geräts gilt nicht mehr
  await first.reload();
  await expect(first.getByRole('alert')).toHaveText('Deine Anmeldung ist abgelaufen – bitte melde dich neu an');

  // Datenexport als JSON-Datei
  const downloading = second.waitForEvent('download');
  await second.getByRole('button', { name: 'Daten herunterladen' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(new RegExp(`^quadrant-reign-${username}-\\d{4}-\\d{2}-\\d{2}\\.json$`));
  const data = JSON.parse(readFileSync((await download.path())!, 'utf8')) as { format: number; account: { username: string }; empire: { self: { name: string } }; reports: unknown[] };
  expect(data.format).toBe(6);
  expect(Array.isArray(data.reports)).toBe(true);
  expect(data.account.username).toBe(username);
  expect(data.empire.self.name).toBe('Kontoreich');

  // Konto löschen mit Rückfrage
  const deleteForm = second.getByRole('form', { name: 'Konto löschen' });
  await deleteForm.getByLabel('Aktuelles Passwort').fill('neues-pw-1');
  await deleteForm.getByRole('button', { name: 'Konto löschen …' }).click();
  await expect(deleteForm.getByRole('alert')).toContainText('Wirklich löschen?');
  await second.screenshot({ path: 'e2e-screenshots/49-konto-loeschen.png', fullPage: true });
  await deleteForm.getByRole('button', { name: 'Endgültig löschen' }).click();
  await expect(second.getByRole('alert')).toHaveText('Das Konto wurde gelöscht. Hatte es ein Imperium, spielt es jetzt die KI weiter.');
  await expect(second).not.toHaveURL(/#account/);
  await expect(second.getByText('Gespeicherte Anmeldung')).toHaveCount(0);

  // Anmelden geht nicht mehr
  await second.getByLabel('Benutzername').fill(username);
  await second.getByLabel('Passwort').fill('neues-pw-1');
  await second.locator('button[type="submit"]', { hasText: 'Anmelden' }).click();
  await expect(second.getByRole('alert')).toHaveText('Benutzername oder Passwort falsch');
});

test('Konto ohne Imperium löschen: auf dem Bildschirm „Imperium gründen“ (Phase 112)', async ({ page }) => {
  await page.goto('/');
  const username = uniqueUsername('Ohnereich');
  await page.getByRole('button', { name: 'Online', exact: true }).click();
  await page.getByRole('button', { name: 'Registrieren', exact: true }).click();
  await page.getByLabel('Benutzername').fill(username);
  await page.getByLabel('Passwort').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Konto anlegen', exact: true }).click();
  await expect(page.getByText(`Angemeldet als ${username}`)).toBeVisible();

  await page.getByText('Konto löschen', { exact: true }).click();
  const deleteForm = page.getByRole('form', { name: 'Konto löschen' });
  await expect(deleteForm).toContainText('Löscht dein Konto und alle Anmeldungen. Das lässt sich nicht rückgängig machen.');
  await deleteForm.getByLabel('Aktuelles Passwort').fill(E2E_PASSWORD);
  await deleteForm.getByRole('button', { name: 'Konto löschen …' }).click();
  await expect(deleteForm.getByRole('alert')).toHaveText('Wirklich löschen? Das Konto ist dann endgültig weg.');
  await page.screenshot({ path: 'e2e-screenshots/112-konto-ohne-imperium-loeschen.png', fullPage: true });
  await deleteForm.getByRole('button', { name: 'Endgültig löschen' }).click();
  await expect(page.getByRole('alert')).toHaveText('Das Konto wurde gelöscht. Hatte es ein Imperium, spielt es jetzt die KI weiter.');

  await expect(page.getByText(`Angemeldet als ${username}`)).toHaveCount(0);
});

test('Push-Meldungen: Einstellungen im Onlinespiel mit Konto (Phase 158)', async ({ page }) => {
  await page.goto('/');
  await registerOnline(page, { empire: 'Pushreich', race: 'Terraner' });
  await openMenu(page);
  await openTab(page, 'Einstellungen');
  await settingsTab(page, 'Benachrichtigungen').click();
  const push = page.getByTestId('push-setting');
  await expect(push.getByRole('heading', { name: 'Push-Meldungen' })).toBeVisible();
  // Der Server schickt seinen Schlüssel; der Dev-Server hat keinen Service Worker, also kein Push in diesem Browser
  await expect(push).toContainText('Dieser Browser kann keine Push-Meldungen empfangen.');
  await expect(push).toHaveAttribute('data-push', 'unavailable');
  await expect(page.getByRole('button', { name: 'Push-Meldung bei: Angriff auf dich' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Push-Meldung bei: Markt' }).click();
  await expect(page.getByRole('button', { name: 'Push-Meldung bei: Markt' })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'e2e-screenshots/158-push-online.png', fullPage: true });
});
