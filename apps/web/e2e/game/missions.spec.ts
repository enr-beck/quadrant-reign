import { expect, test } from '../test';
import { loadSession, missionSession } from '../fixtures';
import { nextTick, openTab, tab } from '../nav';
import { startGame, ticks } from './helpers';

// Einzelspiel: Aufträge
// Rein lokale Tests (eigene Seite, eigener localStorage, kein Server): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker und bestimmte die Dauer des Chromium-Jobs in CI.
test.describe.configure({ mode: 'parallel' });

test('Aufträge: Tutorial-Auftrag erfüllen, Belohnung und nächster Auftrag', async ({ page }) => {
  await startGame(page);
  const quest = page.locator('.panel', { hasText: /Aufträge · \d+ von \d+ erledigt/ });
  await expect(quest.getByRole('heading')).toHaveText(/Aufträge · 0 von \d+ erledigt/);
  await expect(quest).toContainText('Tutorial');
  await expect(quest).toContainText('Baue 5 weitere Weltraumhäfen');
  await expect(quest).toContainText('0 / 5');
  await page.screenshot({ path: 'e2e-screenshots/07-auftrag.png', fullPage: true });

  // „Hingehen“ öffnet die passende Ansicht
  await quest.getByRole('button', { name: 'Hingehen' }).click();
  await expect(tab(page, 'Quadranten')).toHaveAttribute('aria-current', 'page');
  const row = page.getByRole('row', { name: /Weltraumhafen/ });
  await row.getByLabel('Anzahl Weltraumhafen', { exact: true }).fill('5');
  await row.getByRole('button', { name: 'Bauen' }).click();

  await ticks(page, 20); // Bauzeit Weltraumhafen (STANDARD_BUILD_TICKS)
  await openTab(page, 'Kommandozentrale');
  await expect(quest.getByRole('heading')).toHaveText(/Aufträge · 1 von \d+ erledigt/);
  await expect(quest.locator('.quest')).toHaveCount(1);
  await expect(quest).toContainText('Baue 3 weitere Titanium-Minen');
  await expect(page.locator('main').getByText('Neuer Auftrag: Baue 3 weitere Titanium-Minen')).toBeVisible();
  await expect(page.locator('main').getByText(/Auftrag erfüllt: Baue 5 weitere Weltraumhäfen – Belohnung 15\.000 Cr/)).toBeVisible();
});

test('Neue Tutorial-Aufträge: Warteschlange, Markt und Verteidigung (Phase 55)', async ({ page }) => {
  await loadSession(page, missionSession('queueOrder').session);
  const quest = page.locator('.panel', { hasText: /Aufträge · \d+ von \d+ erledigt/ });
  await expect(quest.getByRole('heading')).toHaveText('Aufträge · 2 von 22 erledigt');
  await expect(quest).toContainText('Reihe einen Auftrag in eine Warteschlange ein');
  await quest.getByRole('button', { name: 'Hingehen' }).click();
  await expect(tab(page, 'Quadranten')).toHaveAttribute('aria-current', 'page');
  await page.getByRole('row', { name: /^Dock/ }).getByRole('button', { name: 'Einreihen' }).click();
  await nextTick(page);
  await openTab(page, 'Kommandozentrale');
  await expect(page.getByText(/Auftrag erfüllt: Reihe einen Auftrag in eine Warteschlange ein – Belohnung 5\.000 Cr/)).toBeVisible();
  await expect(quest).toContainText('Annektiere 10 weitere Quadranten');

  // Markt-Auftrag führt zum Markt
  await loadSession(page, missionSession('firstTrade').session);
  await expect(quest).toContainText('Handle am Markt');
  await quest.getByRole('button', { name: 'Hingehen' }).click();
  await expect(tab(page, 'Markt')).toHaveAttribute('aria-current', 'page');

  // Verteidigung: Fortschritt zeigt die aktuelle Verteidigungskraft, Hingehen führt zur Werft
  await loadSession(page, missionSession('defendEmpire').session);
  await expect(quest).toContainText('Erreiche eine Verteidigungskraft von 5.000');
  await expect(quest).toContainText(/[\d.]+ \/ 5.000/);
  await expect(quest).toContainText('170.000 Cr');
  await page.screenshot({ path: 'e2e-screenshots/62-auftrag-verteidigung.png', fullPage: true });
  await quest.getByRole('button', { name: 'Hingehen' }).click();
  await expect(tab(page, 'Werft & Flotte')).toHaveAttribute('aria-current', 'page');
});

test('Mehrere Aufträge nach dem Tutorial, neue Auftragsziele und Statistik (Phase 56)', async ({ page }) => {
  await loadSession(page, missionSession('reach100Quadrants').session);
  const quest = page.locator('.panel', { hasText: /Aufträge · \d+ von \d+ erledigt/ });
  await expect(quest.getByRole('heading')).toHaveText('Aufträge · 11 von 22 erledigt');
  await expect(quest).not.toContainText('Tutorial');
  // Fünf offen, aber nur einer sichtbar: ‹ und › blättern, am Ende geht es von vorn los (0.60.3)
  const items = quest.locator('.quest');
  const position = quest.getByRole('group', { name: 'Aufträge durchblättern' });
  const next = position.getByRole('button', { name: 'Nächster Auftrag' });
  await expect(items).toHaveCount(1);
  await expect(position).toContainText('Auftrag 1 von 5');
  await expect(items).toContainText('Erreiche 100 Quadranten');
  await next.click();
  await expect(position).toContainText('Auftrag 2 von 5');
  await expect(items).toContainText('Baue 3 Nanitenfabriken');
  await expect(items).toContainText('20.000 Cr');
  await page.screenshot({ path: 'e2e-screenshots/63-mehrere-auftraege.png', fullPage: true });
  await position.getByRole('button', { name: 'Vorheriger Auftrag' }).click();
  await position.getByRole('button', { name: 'Vorheriger Auftrag' }).click();
  await expect(position).toContainText('Auftrag 5 von 5');
  await expect(items).toContainText('Wehre einen Angriff ab');
  await next.click();
  await expect(position).toContainText('Auftrag 1 von 5');
  await position.getByRole('button', { name: 'Vorheriger Auftrag' }).click();

  // Jeder Auftrag führt in seine Ansicht: Abwehr in die Berichte mit der Statistik
  await items.getByRole('button', { name: 'Hingehen' }).click();
  await expect(tab(page, 'Berichte')).toHaveAttribute('aria-current', 'page');
  const stats = page.locator('.panel', { hasText: 'Statistik' });
  await expect(stats.getByRole('columnheader')).toHaveText(['Art', 'Gesamt', 'Für dich erfolgreich', 'Für dich verloren']);
  await expect(stats.getByRole('row', { name: /^Deine Angriffe 0 0 0$/ })).toBeVisible();
  await expect(stats.getByRole('row', { name: /^Spionage gegen dich \(bemerkt\) 0 0 0$/ })).toBeVisible();

  // Später: Spionageabwehr in der Werft
  await loadSession(page, missionSession('spyDefense').session);
  const spy = items.filter({ hasText: 'Erreiche eine Spionageabwehr von 2.500' });
  for (let i = 0; i < 6 && !(await spy.isVisible()); i++) await next.click();
  await expect(spy).toContainText(/[\d.]+ \/ 2.500/);
  await spy.getByRole('button', { name: 'Hingehen' }).click();
  await expect(tab(page, 'Werft & Flotte')).toHaveAttribute('aria-current', 'page');
});
