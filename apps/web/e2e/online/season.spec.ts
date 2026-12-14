import { expect, test } from '../test';
import { joinOnline, registerOnline, rememberOlderSeason, routeHallOfFame, routeSeason } from '../online-helpers';
import { openTab } from '../nav';

// Online-Spiel: Season-Übersicht und Hall of Fame auf der Startseite und in der Rangliste.
// Jeder Test legt eigene Konten und Imperien an und läuft parallel (fullyParallel).

test('Online: Season-Übersicht auf der Startseite, ohne Anmeldung (Phase 88)', async ({ page }) => {
  await page.goto('/');
  // Einzelspiel: keine Abfrage, kein Abschnitt
  await expect(page.getByRole('region', { name: 'Season-Übersicht' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Online' }).click();
  const overview = page.getByRole('region', { name: 'Season-Übersicht' });
  await expect(overview.getByRole('heading', { name: 'Laufende Season' })).toBeVisible();
  const row = overview.locator('table.seasons-current tbody tr');
  await expect(row.locator('td[data-label="Tickdauer"]')).toHaveText('2 s');
  await expect(row.locator('td[data-label="Geplantes Ende"]')).toContainText('2030');
  await expect(row.locator('td[data-label="Gestartet"]')).toContainText(/\d{4}/);
  expect(Number(await row.locator('td[data-label="Imperien (mit KI)"]').textContent())).toBeGreaterThanOrEqual(3);
  await page.screenshot({ path: 'e2e-screenshots/05-start-season-uebersicht.png', fullPage: true });
});

test('Online: Hall of Fame mit kompletter Endrangliste auf der Startseite (Phase 104)', async ({ page }) => {
  await routeHallOfFame(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Online' }).click();
  const hof = page.getByRole('region', { name: 'Hall of Fame' });
  await expect(hof.getByRole('heading', { name: /^Season .* bis / })).toBeVisible();
  // Sieger ist Platz 1, auch als KI
  await expect(hof.getByRole('list', { name: 'Sieger' })).toContainText('Schwarm Omega');
  await expect(hof.getByRole('list', { name: 'Sieger' })).toContainText('KI');
  // Endrangliste eingeklappt, aufgeklappt mit allen 12 Imperien
  const table = hof.locator('table.hof-standings');
  await expect(table).toBeHidden();
  await hof.getByText('Endrangliste (12 Imperien)').click();
  await expect(table.locator('tbody tr')).toHaveCount(12);
  await expect(table.locator('tbody tr').nth(1).locator('td[data-label="Imperium"]')).toHaveText('Ruhmreich');
  await page.screenshot({ path: 'e2e-screenshots/104-start-hall-of-fame.png', fullPage: true });
});

test('Online: Rangliste zeigt die Hall of Fame, ohne beendete Season mit Hinweis (Phase 104)', async ({ browser }) => {
  const page = await joinOnline(browser, 'Ruhmsucher', 'Terraner');
  await openTab(page, 'Rangliste');
  const panel = page.locator('.panel', { hasText: 'Hall of Fame' });
  await expect(panel.getByText('Noch keine beendete Season.')).toBeVisible();
  await expect(page.getByText('Endstand der Season')).toHaveCount(0);
  await page.context().close();
});

test('Online: Season-Hinweis nennt den Start der nächsten Season, auch während der Pause (Phase 125)', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const season = await routeSeason(page, { nextStartsAt: Date.UTC(2030, 0, 3, 11) });
  await page.goto('/');
  await registerOnline(page, { empire: 'Pausenplaner', race: 'Terraner' });
  const notice = page.getByTestId('season-end-notice');
  await expect(notice).toContainText('Die Season endet am');
  await expect(notice).toContainText('Die nächste Season startet am');
  await expect(notice).toContainText('2030');
  await page.screenshot({ path: 'e2e-screenshots/125-season-naechster-start.png' });
  // Pause nach dem Ende: eingefroren, mit Restzeit bis zur nächsten Season
  season.push({ endsAt: Date.UTC(2030, 0, 1, 11), endedAt: Date.now(), nextStartsAt: Date.now() + 3 * 86_400_000 + 60_000 });
  await expect(notice).toContainText('Season beendet – die nächste Season startet am');
  await expect(notice).toContainText('in 3 Tagen');
  await page.screenshot({ path: 'e2e-screenshots/125-season-pause.png' });
  await context.close();
});

test('Online: Hinweis „Neue Season gestartet“ nach einem Wechsel, auch ohne Verbindung beim Wechsel (Phase 125)', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/');
  await rememberOlderSeason(page);
  await registerOnline(page, {
    empire: 'Neuanfang',
    race: 'Terraner',
    beforeFound: async (p) => {
      // Beitrittsbildschirm: Hinweis ohne Verweise
      await expect(p.getByTestId('new-season-notice')).toContainText('Gründe ein neues Imperium');
      await p.screenshot({ path: 'e2e-screenshots/125-neue-season-beitritt.png', fullPage: true });
    },
  });
  // im Spiel: mit Verweisen auf Hall of Fame und „Meine Seasons“
  const notice = page.getByTestId('new-season-notice');
  await expect(notice.getByRole('heading', { name: 'Neue Season gestartet' })).toBeVisible();
  await expect(notice.getByRole('button', { name: 'Meine Seasons' })).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/125-neue-season-spiel.png' });
  await notice.getByRole('button', { name: 'Abschlussrangliste (Hall of Fame)' }).click();
  await expect(page.locator('.panel', { hasText: 'Hall of Fame' })).toBeVisible();
  await expect(notice).toHaveCount(0);
  // einmalig: nach dem Neuladen nicht mehr
  await page.reload();
  await expect(page.getByText('● online')).toBeVisible();
  await expect(page.getByTestId('new-season-notice')).toHaveCount(0);
  await context.close();
});
