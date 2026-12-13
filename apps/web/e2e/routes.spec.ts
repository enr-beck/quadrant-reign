import { expect, test } from './test';
import type { Page } from '@playwright/test';
import { attackedSession, loadSession } from './fixtures';
import { group, openMenu, openTab, resetStorage, startLocalGame, tab } from './nav';

// Jeder Test nutzt nur die eigene Seite. Sonst liefe die ganze Datei in einem Worker und bestimmte die Dauer des Chromium-Jobs in CI.
test.describe.configure({ mode: 'parallel' });

/** Ansichten über die Adresse: Reiter-Hash, Zurück-Taste, Neuladen, Direktaufruf. */

const startButton = (page: Page) => page.getByRole('button', { name: 'Spiel starten' });

async function freshStart(page: Page, hash = '') {
  await resetStorage(page, `/${hash}`);
  await expect(startButton(page)).toBeVisible();
}

const startGame = (page: Page) => startLocalGame(page, { reset: false });

test('Reiter haben eine eigene Adresse: Zurück-Taste und Neuladen', async ({ page }) => {
  await freshStart(page);
  await startGame(page);
  await expect(tab(page, 'Kommandozentrale')).toHaveAttribute('aria-current', 'page');

  await openTab(page, 'Markt');
  await expect(page).toHaveURL(/#market$/);
  await openTab(page, 'Galaxie');
  await expect(page).toHaveURL(/#galaxy$/);

  // Zurück-Taste wechselt den Reiter, Vorwärts wieder hin
  await page.goBack();
  await expect(page).toHaveURL(/#market$/);
  await expect(tab(page, 'Markt')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText('Durchschnittspreis je Titanium:')).toBeVisible();
  await page.goForward();
  await expect(tab(page, 'Galaxie')).toHaveAttribute('aria-current', 'page');

  // Neuladen bleibt im selben Reiter
  await page.reload();
  await expect(tab(page, 'Galaxie')).toHaveAttribute('aria-current', 'page');

  // „Hingehen“ beim Auftrag setzt ebenfalls die Adresse
  await openTab(page, 'Kommandozentrale');
  await page.locator('.panel', { hasText: /Aufträge · \d+ von \d+ erledigt/ }).getByRole('button').first().click();
  await expect(page).toHaveURL(/#quadrants$/);
  await expect(tab(page, 'Quadranten')).toHaveAttribute('aria-current', 'page');
});

test('Direktaufruf ohne Spiel: erst der Start, danach der verlinkte Reiter', async ({ page }) => {
  await freshStart(page, '#research');
  await startGame(page);
  await expect(page).toHaveURL(/#research$/);
  await expect(tab(page, 'Forschung')).toHaveAttribute('aria-current', 'page');

  // Neues Spiel beginnt wieder in der Kommandozentrale, die Adresse verliert den Reiter
  page.once('dialog', (d) => d.accept());
  await openMenu(page);
  await page.getByRole('button', { name: 'Neues Spiel' }).click();
  await expect(startButton(page)).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
  await startGame(page);
  await expect(tab(page, 'Kommandozentrale')).toHaveAttribute('aria-current', 'page');
});

test('unbekannter Hash und Chat im Einzelspiel zeigen die Kommandozentrale', async ({ page }) => {
  await freshStart(page);
  await startGame(page);
  for (const hash of ['#gibtsnicht', '#chat']) {
    await page.goto(`/${hash}`);
    await expect(tab(page, 'Kommandozentrale')).toHaveAttribute('aria-current', 'page');
  }
  await expect(tab(page, 'Chat')).toHaveCount(0);
});

test('Hilfe-Thema über die Adresse, auch über die alte Sprungmarke', async ({ page }) => {
  await freshStart(page);
  await startGame(page);
  await page.goto('/#help/protection');
  await expect(tab(page, 'Hilfe')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#help-protection')).toBeInViewport();

  // Inhaltsverzeichnis setzt die Adresse des Themas
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('navigation', { name: 'Themen' }).getByRole('link').last().click();
  await expect(page).toHaveURL(/#help\/[a-z]+$/);
  const topic = new URL(page.url()).hash.split('/')[1];
  await expect(page.locator(`#help-${topic}`)).toBeInViewport();

  await page.goto('/#help-combat');
  await expect(tab(page, 'Hilfe')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#help-combat')).toBeInViewport();
});

test('Startbildschirm: Kurzerklärung mit Ziel und Link zu den Grundlagen', async ({ page }) => {
  await freshStart(page);
  const intro = page.getByRole('region', { name: 'So funktioniert’s' });
  await expect(intro.locator('li')).toHaveCount(4);
  await expect(intro).toContainText('Ziel: Wachse schneller als die Konkurrenz');
  await page.screenshot({ path: 'e2e-screenshots/start-kurzerklaerung.png' });
  await intro.getByRole('link', { name: /Mehr zu den Grundlagen/ }).click();
  await expect(page).toHaveURL(/#help\/basics$/);
  await expect(page.locator('#help-basics')).toBeInViewport();
});

test('Ohne Spiel: Hilfe und Neuigkeiten als eigene Seiten vom Startbildschirm', async ({ page }) => {
  await freshStart(page);
  const newsLink = page.getByRole('link', { name: /^Neuigkeiten/ });
  await expect(newsLink.locator('.badge')).toHaveText(/^neu$/i);
  await newsLink.click();
  await expect(page).toHaveURL(/#news$/);
  await expect(page.locator('.news-entry').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Nächster Tick/ })).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/631-neuigkeiten-ohne-spiel.png' });
  // Geöffnet heißt gelesen: zurück auf dem Startbildschirm ohne „Neu“
  await page.getByRole('link', { name: 'Zurück zum Start' }).first().click();
  await expect(startButton(page)).toBeVisible();
  await expect(page.getByRole('link', { name: /^Neuigkeiten/ }).locator('.badge')).toHaveCount(0);

  await page.getByRole('link', { name: 'Hilfe', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Themen' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Formeln & Zeiten', exact: true }).click();
  // Ohne Spielstand keine eigenen Dauern, die Formeln stehen trotzdem da
  await expect(page.locator('#help-formulas')).toContainText('Punkte: Quadranten');
  await expect(page.locator('#help-formulas')).not.toContainText('Deine Dauern jetzt');
  await page.screenshot({ path: 'e2e-screenshots/631-hilfe-ohne-spiel.png' });

  // Direkt aufgerufenes Thema, danach Spiel starten: Hilfe ist wieder ein Reiter mit eigenen Dauern
  await page.goto('/#help/combat');
  await expect(page.locator('#help-combat')).toBeInViewport();
  await page.getByRole('link', { name: 'Zurück zum Start' }).first().click();
  await startGame(page);
  await page.goto('/#help/formulas');
  await expect(tab(page, 'Hilfe')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#help-formulas')).toContainText('Deine Dauern jetzt');
});

test('Desktop: Statuszeile und Menü bleiben beim Scrollen oben, Sprungziele liegen darunter', async ({ page }) => {
  await freshStart(page);
  await startGame(page);
  await openTab(page, 'Hilfe');
  // Viele Treffer, damit die Seite lang genug zum Scrollen ist
  await page.getByLabel('Hilfe durchsuchen').fill('Tick');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
  const head = page.locator('.app-head');
  await expect(page.locator('.statusbar')).toBeInViewport();
  await expect(group(page, 'Handel')).toBeInViewport();
  await expect(tab(page, 'Hilfe')).toBeInViewport();
  expect((await head.boundingBox())!.y).toBeLessThanOrEqual(1);

  // Sprungziel nicht unter der fixierten Leiste
  await page.goto('/#help/combat');
  await expect(page.locator('#help-combat')).toBeInViewport();
  const headBottom = await head.evaluate((el) => el.getBoundingClientRect().bottom);
  const topicTop = await page.locator('#help-combat').evaluate((el) => el.getBoundingClientRect().top);
  expect(topicTop).toBeGreaterThanOrEqual(headBottom - 1);

  // Menü bleibt bedienbar
  await openTab(page, 'Markt');
  await expect(tab(page, 'Markt')).toHaveAttribute('aria-current', 'page');
  await page.screenshot({ path: 'e2e-screenshots/52-fixierte-kopfzeile.png' });
});

test('Anleitung: „Zurück zum Spiel“ führt in den zuletzt offenen Reiter', async ({ page }) => {
  await freshStart(page);
  await startGame(page);
  await openTab(page, 'Rangliste');
  await expect(tab(page, 'Rangliste')).toHaveAttribute('aria-current', 'page');
  // Link innerhalb der offenen Seite (ohne Neuladen), z. B. aus dem Chat
  await page.evaluate(() => {
    location.hash = '#gameplay';
  });
  await expect(page.locator('article.gameplay-doc')).toBeVisible();
  await page.getByRole('link', { name: 'Zurück zum Spiel' }).first().click();
  await expect(page).toHaveURL(/#ranking$/);
  await expect(tab(page, 'Rangliste')).toHaveAttribute('aria-current', 'page');
});

test('Bericht über die Adresse: aus der Kommandozentrale, Zurück-Taste, Filter, fehlender Bericht', async ({ page }) => {
  await loadSession(page, attackedSession().session);
  // Ereignis mit Bericht in der Kommandozentrale führt zum aufgeklappten Bericht
  await page.locator('.panel', { hasText: 'Letzte Ereignisse' }).getByRole('link').first().click();
  await expect(page).toHaveURL(/#reports\/\d+$/);
  await expect(tab(page, 'Berichte')).toHaveAttribute('aria-current', 'page');
  const open = page.locator('.events li[aria-current="true"]');
  // Auf-/Zuklappen; der offene Bericht hat weitere Knöpfe (Kopieren, Teilen)
  const toggle = open.locator('button[aria-expanded]');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(open).toContainText('Verluste Angreifer');
  const url = page.url();

  // Zuklappen ändert die Adresse, die Zurück-Taste klappt wieder auf
  await toggle.click();
  await expect(page).toHaveURL(/#reports$/);
  await expect(page.locator('.events [aria-expanded="true"]')).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(url);
  await expect(page.locator('.events [aria-expanded="true"]')).toHaveCount(1);

  // Neuladen behält den offenen Bericht
  await page.reload();
  await expect(page.locator('.events [aria-expanded="true"]')).toHaveCount(1);
  await page.screenshot({ path: 'e2e-screenshots/37-bericht-adresse.png', fullPage: true });

  // Filter ohne den Bericht klappt ihn zu
  await page.getByRole('button', { name: 'Wirtschaft', exact: true }).click();
  await expect(page).toHaveURL(/#reports$/);

  // Nicht (mehr) vorhandener Bericht
  await page.goto('/#reports/999999');
  await expect(page.getByRole('status').filter({ hasText: 'Dieser Bericht ist nicht mehr vorhanden.' })).toBeVisible();
});

test('Neuigkeiten: Sprung zu einer Version, Link je Version', async ({ page }) => {
  await freshStart(page);
  await startGame(page);
  await page.goto('/#news/0.1.0');
  await expect(tab(page, 'Neuigkeiten')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('[id="news-0.1.0"]')).toBeInViewport();
  await expect(page.getByRole('link', { name: 'Version 0.1.0', exact: true })).toHaveAttribute('href', '#news/0.1.0');
});
