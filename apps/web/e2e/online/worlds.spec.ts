import { E2E_PASSWORD, inDays, registerOnline, routeWorlds, uniqueUsername } from '../online-helpers';
import { openMenu, openTab, resetStorage, startLocalGame } from '../nav';
import { OVERVIEW_PATH, SOLO_PATH, WORLD_NAME, WORLD_PATH } from '../paths';
import { expect, test } from '../test';
import { OPENING_TO_BE_ANNOUNCED } from '@quadrant-reign/game-core';

// Phase 165: Übersicht unter /, Welten unter /w/<id>/, Einzelspiel unter /solo/; Wechsel als Seitenwechsel mit derselben Anmeldung.

test('Online: Eine noch nicht eröffnete Welt zeigt ihren Termin (Phase 153)', async ({ page }) => {
  const opening = inDays(10);
  await routeWorlds(page, { vegaOpensAt: opening.at });
  await page.goto('/');
  const vega = page.getByTestId('world-card').nth(0);
  await expect(vega).toContainText(`öffnet am ${opening.text}`);
  await expect(vega).not.toContainText('Spieler');
  // Vorgewählt ist die erste geöffnete Welt (0.110.1), Vega lässt sich trotzdem wählen
  await expect(page.getByTestId('world-card').nth(1)).toHaveClass(/selected/);
  await expect(page.getByRole('heading', { name: 'Season-Übersicht: Prisma' })).toBeVisible();
  await expect(page.getByTestId('world-not-open')).toHaveCount(0);
  await vega.click();
  await expect(page.getByTestId('world-not-open')).toHaveText(`Vega öffnet am ${opening.text}. Bis dahin kannst du dort noch kein Imperium gründen.`);
  await page.getByTestId('world-card').nth(1).click();
  await expect(page.getByTestId('world-not-open')).toHaveCount(0);
});

test('Online: Eine Welt ohne Eröffnungstermin zeigt „Termin folgt“ (Phase 175)', async ({ page }) => {
  await routeWorlds(page, { vegaOpensAt: OPENING_TO_BE_ANNOUNCED });
  await page.goto('/');
  const vega = page.getByTestId('world-card').nth(0);
  await expect(vega).toContainText('Termin folgt');
  await expect(vega).not.toContainText('öffnet am');
  await expect(page.getByTestId('world-card').nth(1)).toHaveClass(/selected/);
  await vega.click();
  await expect(page.getByTestId('world-not-open')).toHaveText('Vega ist noch nicht eröffnet, der Termin folgt. Bis dahin kannst du dort noch kein Imperium gründen.');
  await page.screenshot({ path: 'e2e-screenshots/world-opening-unannounced.png', fullPage: true });
});

test('Übersicht: Welt wählen, Konto anlegen, in der Welt gründen und direkt wechseln (Phase 153, 165)', async ({ page }) => {
  await routeWorlds(page);
  await page.goto('/');
  // Welten in der Reihenfolge des Servers, dahinter das Einzelspiel; die erste ist vorgewählt
  const cards = page.getByTestId('world-card');
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText('Vega');
  await expect(cards.nth(0)).toContainText('Tick alle 60 min');
  await expect(cards.nth(1)).toContainText('Prisma');
  await expect(cards.nth(1)).toContainText('2 Spieler');
  // Version des Servers je Welt (Phase 157)
  await expect(cards.nth(0)).toContainText('Version 0.111.0');
  await expect(cards.nth(1)).toContainText('Version 0.112.0');
  // Prisma ist als Dev-Welt gekennzeichnet, die anderen nicht (0.110.1)
  await expect(cards.nth(1)).toContainText('Dev-Welt (Test): Die Tickzeit ist variabel');
  await expect(cards.nth(0)).not.toContainText('Dev-Welt');
  // Eigenes Motiv je Welt, ohne Grafiken nur die Farbe (0.110.1)
  const graphics = page.getByRole('combobox', { name: 'Zusatzgrafiken für Gebäude und Schiffe' });
  await expect(page.getByTestId('world-art')).toHaveCount(2);
  await graphics.selectOption('off');
  await expect(page.getByTestId('world-art')).toHaveCount(0);
  await graphics.selectOption('auto');
  // Angemeldet wird beim gemeinsamen Spielserver; die Sitzung gilt in allen Welten
  await expect(page.getByLabel('Server')).toHaveValue('ws://localhost:8788');
  await expect(page.getByRole('heading', { name: 'Season-Übersicht: Vega' })).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/43-online-welten.png', fullPage: true });
  await expect(page.getByTestId('solo-card')).toContainText('Einzelspieler');

  // Konto auf der Übersicht anlegen: Danach öffnet sich die gewählte Welt, schon angemeldet
  const username = uniqueUsername('Bummler');
  await page.getByRole('button', { name: 'Registrieren', exact: true }).click();
  await page.getByLabel('Benutzername').fill(username);
  await page.getByLabel('Passwort').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Konto anlegen', exact: true }).click();
  await expect(page).toHaveURL(/\/w\/vega\/$/);
  await expect(page.getByText(`Angemeldet als ${username}`)).toBeVisible();
  await expect(page.getByText('In Vega hast du noch kein Imperium.')).toBeVisible();
  await page.getByLabel('Name deines Imperiums').fill('Weltenbummler');
  await page.getByRole('button', { name: 'Imperium gründen' }).click();
  await expect(page.getByText('● online')).toBeVisible();

  // Neben der Tick-Anzeige: alle Welten, das Einzelspiel und die Übersicht
  const worldSelect = page.getByRole('combobox', { name: 'Welt', exact: true });
  await expect(worldSelect).toHaveValue('/w/vega/');
  await expect(worldSelect.locator('option')).toHaveText(['Welt: Vega', 'Welt: Prisma', 'Einzelspieler', 'Zur Weltauswahl']);
  await page.screenshot({ path: 'e2e-screenshots/43-online-welt-auswahl.png' });

  // Ein Entwurf im Chat übersteht den Wechsel und zurück; die andere Welt zeigt ihn nicht
  await openTab(page, 'Chat');
  await page.getByLabel('Nachricht', { exact: true }).fill('Noch nicht abgeschickt');
  await worldSelect.selectOption({ label: 'Welt: Prisma' });
  await expect(page).toHaveURL(/\/w\/prisma\/$/);
  await expect(page.getByText('● online')).toBeVisible();
  await openTab(page, 'Chat');
  await expect(page.getByLabel('Nachricht', { exact: true })).toHaveValue('');
  await worldSelect.selectOption({ label: 'Welt: Vega' });
  await expect(page).toHaveURL(/\/w\/vega\/$/);
  await openTab(page, 'Chat');
  await expect(page.getByLabel('Nachricht', { exact: true })).toHaveValue('Noch nicht abgeschickt');

});

test('Übersicht: Weiterleitung in die zuletzt gespielte Welt, „Zur Weltauswahl“ und Fortsetzen (Phase 165)', async ({ page }) => {
  await routeWorlds(page);
  await page.goto('/w/vega/');
  await registerOnline(page, { empire: 'Heimkehrer' });
  const worldSelect = page.getByRole('combobox', { name: 'Welt', exact: true });
  const cards = page.getByTestId('world-card');
  // / leitet in die zuletzt gespielte Welt und nimmt den Reiter mit
  await page.goto('/#market');
  await expect(page).toHaveURL(/\/w\/vega\/#market$/);
  await expect(page.locator('main .view[data-view="Markt"]')).toBeAttached();

  // Letzte Option: Übersicht ohne Weiterleitung, die Anmeldung bleibt
  await worldSelect.selectOption({ label: 'Zur Weltauswahl' });
  await expect(page).toHaveURL(/\/#worlds$/);
  await expect(cards.nth(0)).toContainText('deine Welt');
  await cards.nth(1).click();
  await page.getByRole('button', { name: 'In Prisma fortsetzen' }).click();
  await expect(page).toHaveURL(/\/w\/prisma\/$/);
  await expect(page.getByRole('heading', { name: /Heimkehrer/ })).toBeVisible();
});

test('Übersicht: Einzelspiel öffnen, Weiterleitung mit Spielstand und Wechsel in eine Welt (Phase 165)', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('solo-card').click();
  await expect(page.getByLabel('Benutzername')).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/165-uebersicht-einzelspiel.png', fullPage: true });
  await page.getByRole('link', { name: 'Zum Einzelspieler' }).click();
  await expect(page).toHaveURL(/\/solo\/$/);
  await startLocalGame(page, { reset: false });
  await page.goto('/');
  await expect(page).toHaveURL(/\/solo\/$/);
  await expect(page.getByRole('button', { name: /Nächster Tick/ })).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/165-einzelspiel-kopf.png' });

  // Auch aus dem Einzelspiel direkt in eine Welt; ohne Anmeldung steht dort das Formular
  await page.getByRole('combobox', { name: 'Welt', exact: true }).selectOption({ label: `Welt: ${WORLD_NAME}` });
  await expect(page).toHaveURL(new RegExp(`${WORLD_PATH}$`));
  await expect(page.getByLabel('Benutzername')).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/165-welt-anmelden.png', fullPage: true });
  await page.getByRole('link', { name: 'Zur Weltauswahl' }).click();
  await expect(page.getByTestId('world-card')).toHaveCount(1);
});

test('Übersicht: Konto verwalten ohne Spiel (Phase 165)', async ({ page }) => {
  await page.goto(WORLD_PATH);
  const username = await registerOnline(page, { empire: 'Aktenreich' });
  await openMenu(page);
  await page.getByRole('button', { name: 'Zur Weltauswahl' }).click();
  await page.getByRole('link', { name: 'Konto', exact: true }).click();
  await expect(page.getByText(`Angemeldet als ${username}.`)).toBeVisible();
  // Seasons führt jede Welt selbst
  await expect(page.getByRole('heading', { name: 'Meine Seasons' })).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/165-uebersicht-konto.png', fullPage: true });
  const form = page.getByRole('form', { name: 'Konto löschen' });
  await form.getByLabel('Aktuelles Passwort').fill(E2E_PASSWORD);
  await form.getByRole('button', { name: 'Konto löschen …' }).click();
  await form.getByRole('button', { name: 'Endgültig löschen' }).click();
  await expect(page.getByRole('alert')).toContainText('Das Konto wurde gelöscht.');
  await expect(page.getByTestId('world-card')).toBeVisible();
  // Ohne Anmeldung leitet / nicht mehr weiter
  await page.goto('/');
  await expect(page.getByTestId('world-card')).toBeVisible();
});

test('Übersicht: Spricht der Anmeldeserver ein anderes Protokoll, meldet man sich in der Welt an (Phase 165)', async ({ page }) => {
  await page.routeWebSocket(/:8788/, (ws) => {
    const server = ws.connectToServer();
    server.onMessage((data) => ws.send(typeof data === 'string' && data.startsWith('{"type":"SEASONS_INFO"') ? JSON.stringify({ ...(JSON.parse(data) as object), protocol: 1 }) : data));
  });
  await resetStorage(page, OVERVIEW_PATH);
  await expect(page.getByTestId('login-elsewhere')).toBeVisible();
  await expect(page.getByLabel('Benutzername')).toHaveCount(0);
  await page.getByRole('link', { name: `In ${WORLD_NAME} anmelden` }).click();
  await expect(page).toHaveURL(new RegExp(`${WORLD_PATH}$`));
  await expect(page.getByLabel('Benutzername')).toBeVisible();
});

test('Ohne /worlds.json zeigt eine Seite nur ihren Bereich, ohne Fehler (Phase 165)', async ({ page }) => {
  await page.route('**/worlds.json*', (route) => route.fulfill({ status: 404 }));
  await page.goto('/w/vega/');
  await expect(page.getByRole('heading', { name: 'Welt: Vega', exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.goto(SOLO_PATH);
  await startLocalGame(page, { reset: false });
  await expect(page.getByRole('combobox', { name: 'Welt', exact: true }).locator('option')).toHaveText(['Einzelspieler', 'Zur Weltauswahl']);
});
