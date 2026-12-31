import { expect, test } from '../test';
import { SETTINGS_KEY } from '../../src/settings';
import { openMenu, openTab, resetStorage } from '../nav';
import { startGame, stat, ticks } from './helpers';

// Einzelspiel: Startbildschirm, Rassenwahl, Speichern, Auto-Tick, neues Spiel
// Rein lokale Tests (eigene Seite, eigener localStorage, kein Server): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker und bestimmte die Dauer des Chromium-Jobs in CI.
test.describe.configure({ mode: 'parallel' });

test('Startbildschirm: bis zu 15 KI-Gegner, Rassen je Gegner selbst wählen', async ({ page }) => {
  await resetStorage(page);
  await page.getByLabel('Name deines Imperiums').fill('E2E-Imperium');
  const opponents = page.getByLabel('Gegner (KI)');
  await expect(opponents.locator('option')).toHaveCount(13);
  await opponents.selectOption('8');
  // Reihum ist Standard; die Auswahl je Gegner erscheint erst bei „Selbst wählen“
  await expect(page.getByLabel('Rassen der Gegner')).toHaveValue('cycle');
  await expect(page.getByRole('group', { name: 'Rasse je Gegner' })).toHaveCount(0);
  await page.getByLabel('Rassen der Gegner').selectOption('custom');
  const perOpponent = page.getByRole('group', { name: 'Rasse je Gegner' }).getByRole('combobox');
  await expect(perOpponent).toHaveCount(8);
  await perOpponent.nth(0).selectOption({ label: 'Sylphen' });
  await perOpponent.nth(1).selectOption({ label: 'Sylphen' });
  await expect(perOpponent.nth(1)).toHaveValue('sylph');
  await page.screenshot({ path: 'e2e-screenshots/64-gegnerrassen.png', fullPage: true });
  await page.getByRole('button', { name: 'Spiel starten' }).click();
  await expect(page.getByRole('button', { name: /Nächster Tick/ })).toBeVisible();

  await openTab(page, 'Rangliste');
  const rows = page.locator('table.ranking tbody tr');
  await expect(rows).toHaveCount(9);
  // zwei gewählte Sylphen plus eine reihum, alle mit verschiedenen Zufallsnamen (Phase 76, eindeutig per Unit-Test)
  const sylphs = rows.filter({ has: page.locator('td[data-label="Rasse"]', { hasText: 'Sylphen' }) });
  await expect(sylphs).toHaveCount(3);
});

test('Rassenwahl: zehn Rassen, Nachteile nur bei der Nexium-Ausbeute; Lumen baut günstiger und forscht schneller, Sylphen bauen schneller', async ({ page }) => {
  await resetStorage(page);
  const races = page.locator('fieldset.races label.race');
  await expect(races).toHaveCount(10);
  // Phase 89: Drakoniden und Pyrarchen gewinnen weniger Nexium – die einzigen Nachteile
  await expect(page.locator('fieldset.races li.drawback')).toHaveCount(2);
  await expect(races.filter({ hasText: 'Drakoniden' }).locator('li.drawback')).toHaveCount(1);
  await expect(races.filter({ hasText: 'Sylphen' })).toContainText('−10 Ticks Bauzeit Einrichtungen und Quadranten');
  await expect(races.filter({ hasText: 'Terraner' })).toContainText('+15 % Recycling zerstörter Schiffe');
  // Boni der Vorlage ohne Mechanik: seit Phase 89 keine mehr
  await expect(page.locator('fieldset.races li.planned')).toHaveCount(0);
  await expect(races.filter({ hasText: 'Umbriten' })).toContainText(/80\s%\sgetarnte Angriffe/);
  await expect(races.filter({ hasText: 'Tech-Kollektiv' })).toContainText('Schiffsbrut: jeden Tick kostenlose Schiffe');
  // Phase 102: jede Rasse nennt ihr Spezialschiff mit Fähigkeit
  await expect(page.locator('fieldset.races li.special-ship')).toHaveCount(10);
  await expect(races.filter({ hasText: 'Lumen' }).locator('li.special-ship')).toContainText('Spezialschiff Leitstern: ');
  // 0.90.0: Flotte jeder Rasse als Grafik (Zusatzgrafiken, automatisch an auf großen Bildschirmen)
  await expect(page.getByTestId('race-fleet')).toHaveCount(10);
  // 0.90.6: jede Flotte startet vor ihrer Heimatwelt
  await expect(page.locator('fieldset.races [data-testid="homeworld"]')).toHaveCount(10);
  await expect(races.filter({ hasText: 'Pyrarchen' }).getByTestId('homeworld')).toHaveAttribute('data-race', 'pyrarch');
  // 0.91.1: Muster der Rasse im Hintergrund jeder Karte (CSS-Maske über der Rassenfarbe), nur mit Zusatzgrafiken
  await expect(page.locator('fieldset.races')).toHaveClass(/with-patterns/);
  const chitariPattern = await races.filter({ hasText: 'Chitari' }).evaluate((el) => getComputedStyle(el, '::before').getPropertyValue('--race-pattern'));
  expect(chitariPattern).toContain('data:image/svg+xml');
  await page.locator('fieldset.races').screenshot({ path: 'e2e-screenshots/90-rassenwahl-flotten.png' });
  // Schalter auch im Einstellungsmenü der Startseite
  const graphics = page.getByLabel('Zusatzgrafiken für Gebäude und Schiffe');
  await expect(graphics).toHaveValue('auto');
  await graphics.selectOption('off');
  await expect(page.getByTestId('race-fleet')).toHaveCount(0);
  await expect(page.locator('fieldset.races')).not.toHaveClass(/with-patterns/);
  // Emblem je Rasse (0.90.5) bleibt auch ohne Zusatzgrafiken sichtbar
  await expect(page.locator('fieldset.races [data-testid="race-emblem"]')).toHaveCount(10);
  await expect(races.filter({ hasText: 'Umbriten' }).getByTestId('race-emblem')).toHaveAttribute('data-race', 'umbrite');
  await graphics.selectOption('auto');
  await expect(races.filter({ hasText: 'Lumen' }).locator('li.special-ship')).toContainText('Angriff und Verteidigung der Flotte');
  await page.locator('fieldset.races').screenshot({ path: 'e2e-screenshots/38-rassenwahl.png' });

  await startGame(page, 'Lumen-Orden');
  await expect(page.getByText('E2E-Imperium · Lumen-Orden')).toBeVisible();
  await openTab(page, 'Quadranten');
  const row = page.getByRole('row', { name: /Weltraumhafen/ });
  await expect(row.getByRole('cell').nth(5)).toContainText('1.200'); // 2.400 Credits − 50 %
  await row.getByRole('button', { name: 'Bauen' }).click();
  await expect(stat(page, 'Credits')).toHaveText('48.800');
  await openTab(page, 'Forschung');
  await expect(page.getByText('Dauer je Stufe: 12 Ticks')).toBeVisible(); // 16 Ticks − 25 %
  await expect(page.getByRole('row', { name: /^Waffentechnologie/ })).toContainText('45.000'); // 60.000 − 25 %

  await startGame(page, 'Sylphen');
  await openTab(page, 'Quadranten');
  await page.getByRole('row', { name: /Weltraumhafen/ }).getByRole('button', { name: 'Bauen' }).click();
  await openTab(page, 'Kommandozentrale');
  await expect(page.locator('.panel', { hasText: 'In Arbeit' }).getByRole('listitem')).toHaveText(['1× Weltraumhafen – noch 10 Tick(s)']);
  // Die Zusammenfassung des Imperiums steht vor den Aufträgen (0.74.3)
  const firstPanel = page.locator('.panel').first();
  await expect(firstPanel.getByRole('heading', { level: 2 })).toContainText('Sylphen');
  await expect(firstPanel.getByRole('heading', { level: 3 })).toHaveText(['Ressourcen', 'Gebiet', 'Einrichtungen']);
});

test('Startseite endet mit dem Logo von Soft Cap Games, passend zum Theme', async ({ page }) => {
  await resetStorage(page);
  const logo = page.getByRole('img', { name: 'Soft Cap Games' });
  const load = async (theme: string) => {
    await page.evaluate(([key, value]) => localStorage.setItem(key!, value!), [SETTINGS_KEY, JSON.stringify({ theme })]);
    await page.reload();
    await expect(logo).toBeVisible();
    await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    return logo.getAttribute('src');
  };
  expect(await load('sand')).not.toBe(await load('blue'));
});

test('Spielstand übersteht einen Reload', async ({ page }) => {
  await startGame(page);
  await ticks(page, 4);
  await expect(stat(page, 'Tick')).toHaveText('4');
  await page.reload();
  await expect(stat(page, 'Tick')).toHaveText('4');
  await expect(page.getByText('E2E-Imperium · Drakoniden')).toBeVisible();
});

test('Auto-Tick rückt das Spiel selbstständig vor', async ({ page }) => {
  await page.clock.install();
  await startGame(page);
  await page.getByLabel('Auto').selectOption('5');
  await page.clock.runFor(10_500);
  await expect(stat(page, 'Tick')).toHaveText('2');
  await page.getByLabel('Auto').selectOption('0');
  await page.clock.runFor(10_000);
  await expect(stat(page, 'Tick')).toHaveText('2');
});

test('Neues Spiel verwirft den Stand nach Bestätigung', async ({ page }) => {
  await startGame(page);
  page.once('dialog', (d) => d.accept());
  await openMenu(page);
  await page.getByRole('button', { name: 'Neues Spiel' }).click();
  await expect(page.getByRole('button', { name: 'Spiel starten' })).toBeVisible();
});

test('Voller Browserspeicher: Das Spiel läuft weiter und zeigt einen Hinweis, bis das Speichern wieder klappt (Phase 167)', async ({ page }) => {
  await startGame(page);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new DOMException('voll', 'QuotaExceededError');
    };
    (window as unknown as { freeStorage: () => void }).freeStorage = () => void (Storage.prototype.setItem = original);
  });
  await ticks(page, 1);
  const notice = page.getByTestId('save-failed');
  await expect(notice).toContainText('Spielstand konnte nicht gespeichert werden');
  await ticks(page, 1);
  await expect(stat(page, 'Tick')).toHaveText('2');
  await openTab(page, 'Forschung');
  await expect(notice).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/167-speicher-voll.png' });
  await page.evaluate(() => (window as unknown as { freeStorage: () => void }).freeStorage());
  await ticks(page, 1);
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(stat(page, 'Tick')).toHaveText('3');
});

test('Darstellungsfehler: Seite mit „Neu laden“ statt einer leeren Seite, der Spielstand bleibt (Phase 167)', async ({ page }) => {
  await startGame(page);
  await ticks(page, 1);
  // Die nachgeladene Ansicht fehlt: React bekommt beim Darstellen einen Fehler
  await page.route(/\/src\/views\/Research\.tsx/, (route) => route.abort());
  await page.reload();
  await page.getByRole('button', { name: 'Forschung' }).first().click();
  const error = page.getByRole('alert');
  await expect(error).toContainText('Etwas ist schiefgelaufen');
  await page.screenshot({ path: 'e2e-screenshots/167-fehlerseite.png' });
  await page.unroute(/\/src\/views\/Research\.tsx/);
  await error.getByRole('button', { name: 'Neu laden' }).click();
  await expect(page.locator('.view[data-view="Forschung"]')).toBeVisible();
  await expect(stat(page, 'Tick')).toHaveText('1');
});
