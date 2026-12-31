import { expect, test } from '../test';
import { SPY_TRAVEL_TICKS } from '@quadrant-reign/game-core';
import { registerOnline, routeWorldOpening } from '../online-helpers';
import { adminSection, empireTab, openMenu, openTab, resetStorage } from '../nav';
import { expectMobileLayout, forEachWidth, WIDTHS } from './helpers';

// Smartphone: Admin-Bereich (gemeinsamer Admin-Testserver auf Port 8789, siehe planning/learnings.md)

// Die Tests sind unabhängig (eigene Seite, eigene Online-Namen): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker, und die Smartphone-Jobs in CI wären die langsamsten.
test.describe.configure({ mode: 'parallel' });

forEachWidth((width) => {
  test('Admin-Übersicht und Editor passen auf den Bildschirm', async ({ page }) => {
    await resetStorage(page);
    // Admin-Testserver aus playwright.config.ts
    await registerOnline(page, { empire: `Admin ${width}`, server: 'ws://localhost:8789', touch: true });
    await openTab(page, 'Admin', 'tap');
    await expect(page.locator('table.admin-table')).toBeVisible();
    await page.getByLabel('Sortieren nach').selectOption('points');
    await expectMobileLayout(page, width, 'Admin-Übersicht');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-34-admin.png`, fullPage: true });
    await page.getByRole('link', { name: `Admin ${width}` }).tap();
    await expect(page.getByRole('heading', { name: `Übersicht: Admin ${width}` })).toBeVisible();
    await expectMobileLayout(page, width, 'Admin-Imperium mit Untertabs');
    await empireTab(page, 'Bearbeiten').tap();
    await expect(page.getByRole('button', { name: 'Änderungen speichern' })).toBeVisible();
    // Zuschlag speichern, damit das Protokoll einen Eintrag hat
    await page.getByLabel('Quadranten', { exact: true }).fill('+1000');
    await expect(page.getByText(/^→ /)).toBeVisible();
    await page.getByRole('button', { name: 'Änderungen speichern' }).tap();
    await expect(page.getByRole('status').filter({ hasText: 'Gespeichert.' })).toBeVisible();
    await expectMobileLayout(page, width, 'Admin-Editor');
    await empireTab(page, 'Änderungen').tap();
    await expect(page.locator('table.admin-log')).toContainText(/Quadranten: [\d.]+ → [\d.]+/);
    await expectMobileLayout(page, width, 'Admin-Protokoll des Imperiums');
    await empireTab(page, 'Bau & Forschung').tap();
    await expect(page.getByRole('heading', { name: 'Forschung', exact: true })).toBeVisible();
    await expectMobileLayout(page, width, 'Admin Bau & Forschung');
    await empireTab(page, 'Chat').tap();
    await expect(page.getByText('Räume und Direktnachrichten bleiben privat')).toBeVisible();
    await expectMobileLayout(page, width, 'Admin-Chat des Imperiums');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-35-admin-editor.png`, fullPage: true });
  });

  test('Admin: Server-Einstellungen passen auf den Bildschirm (Phase 100)', async ({ page }) => {
    await resetStorage(page);
    await registerOnline(page, { empire: `Server ${width}`, server: 'ws://localhost:8789', touch: true });
    await openTab(page, 'Admin', 'tap');
    await adminSection(page, 'Server').tap();
    await expect(page.locator('form[data-setting="tickSeconds"]')).toBeVisible();
    await expectMobileLayout(page, width, 'Admin-Server-Einstellungen');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-40-admin-server.png`, fullPage: true });
  });

  test('Admin: Seasons passen auf den Bildschirm', async ({ page }) => {
    await resetStorage(page);
    await registerOnline(page, { empire: `Season ${width}`, server: 'ws://localhost:8789', touch: true });
    for (let i = 0; i < 2; i++) expect((await page.request.post('http://localhost:8789/test/tick')).ok()).toBe(true);
    await openTab(page, 'Admin', 'tap');
    await adminSection(page, 'Seasons').tap();
    await expect(page.getByRole('button', { name: 'Zwischenstand archivieren' })).toBeVisible();
    await page.getByRole('button', { name: 'Zwischenstand archivieren' }).tap();
    await expect(page.locator('table.season-list tbody tr').first()).toBeVisible();
    await expectMobileLayout(page, width, 'Admin-Seasons');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-38-admin-seasons.png`, fullPage: true });
    // Phase 125: neue Season mit Rückfrage (hier nur abbrechen: der Testserver wird geteilt)
    await page.getByRole('button', { name: 'Neue Season starten' }).tap();
    await expect(page.getByRole('button', { name: 'Ja, neue Season starten' })).toBeVisible();
    await expectMobileLayout(page, width, 'Admin-Neue-Season');
    await page.getByRole('button', { name: 'Abbrechen' }).tap();
    await expect(page.getByRole('button', { name: 'Ja, neue Season starten' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Rangliste und Verlauf' }).tap();
    await expect(page.locator('table.season-standings')).toBeVisible();
    await expect(page.locator('.season-chart svg')).toBeVisible();
    await expectMobileLayout(page, width, 'Admin-Season-Details');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-39-admin-season-detail.png`, fullPage: true });
  });

  test('Admin: Angriffe & Spionage mit Einträgen passt auf den Bildschirm', async ({ page }) => {
    const suffix = `${width}${Date.now().toString(36).slice(-3)}`;
    const join = async (empire: string) => {
      await resetStorage(page);
      await registerOnline(page, { empire, server: 'ws://localhost:8789', touch: true });
    };
    const endProtection = async () => {
      await openTab(page, 'Galaxie', 'tap');
      const targets = page.locator('.panel', { hasText: 'Erreichbare Ziele' });
      await targets.getByRole('button', { name: 'Schutz jetzt beenden' }).tap();
      await targets.getByRole('button', { name: 'Ja, Schutz endgültig beenden' }).tap();
      await expect(targets.getByRole('button', { name: 'Schutz jetzt beenden' })).toHaveCount(0);
    };
    // Ziel ohne Schutz, dann ein Täter mit Spionen und Jägern (per Admin-Editor)
    await join(`Ziel ${suffix}`);
    await endProtection();
    await openMenu(page, 'tap');
    await page.getByRole('button', { name: 'Zur Weltauswahl' }).tap();
    await expect(page.getByTestId('solo-card')).toBeVisible();
    await join(`Spion ${suffix}`);
    await endProtection();
    await openTab(page, 'Admin', 'tap');
    await page.locator('table.admin-table').getByRole('link', { name: `Spion ${suffix}` }).tap();
    await empireTab(page, 'Bearbeiten').tap();
    await page.getByLabel('Nachtfalke', { exact: true }).fill('60');
    await page.getByLabel('Patrouillenjäger', { exact: true }).fill('20');
    await page.getByRole('button', { name: 'Änderungen speichern' }).tap();
    await expect(page.getByRole('status').filter({ hasText: 'Gespeichert.' })).toBeVisible();
    // Das ungeschützte Ziel vergrößern: KI-Angriffe könnten es sonst unter den Größenkorridor drücken
    await page.getByRole('link', { name: 'Alle Imperien' }).tap();
    await page.locator('table.admin-table').getByRole('link', { name: `Ziel ${suffix}` }).tap();
    await empireTab(page, 'Bearbeiten').tap();
    await page.getByLabel('Quadranten', { exact: true }).fill('+500');
    await page.getByRole('button', { name: 'Änderungen speichern' }).tap();
    await expect(page.getByRole('status').filter({ hasText: 'Gespeichert.' })).toBeVisible();
    await openTab(page, 'Galaxie', 'tap');
    const row = page.locator('table.targets').getByRole('row').filter({ hasText: `Ziel ${suffix}` });
    await row.getByRole('button', { name: 'Spionage' }).tap();
    await expect(page.getByLabel('Anzahl Nachtfalke', { exact: true })).toBeInViewport();
    await page.getByLabel('Mission').selectOption('theft');
    await page.getByLabel('Anzahl Nachtfalke', { exact: true }).fill('60');
    await page.getByRole('button', { name: 'Mission starten' }).tap();
    await row.getByRole('button', { name: 'Angriff' }).tap();
    await expect(page.getByLabel('Anzahl Patrouillenjäger')).toBeInViewport();
    await page.getByRole('row', { name: /Patrouillenjäger/ }).getByRole('button', { name: 'Alle' }).tap();
    await page.getByRole('button', { name: 'Flotte entsenden' }).tap();

    // Protokoll mit Filtern, Flotten und Einträgen als Karten
    await openTab(page, 'Admin', 'tap');
    await adminSection(page, 'Angriffe & Spionage').tap();
    await page.getByLabel('Täter').selectOption({ label: `Spion ${suffix}` });
    // Die Spione brauchen zwei Ticks (Phase 49). Auf „im Anflug“ ist kein Verlass: Der Seasons-Test der
    // anderen Breite läuft parallel und löst auf demselben Admin-Server Ticks aus (Phase 95). Daher die
    // Ankunft selbst auslösen und den Protokolleintrag prüfen; die Flotten im Anflug prüft admin.spec.ts.
    for (let i = 0; i < SPY_TRAVEL_TICKS; i++) expect((await page.request.post('http://localhost:8789/test/tick')).ok()).toBe(true);
    const theft = page.locator('table.hostile-log').getByRole('row').filter({ hasText: 'Ressourcenraub' });
    await expect(theft).toContainText(`Ziel ${suffix}`);
    await expect(theft).toContainText(/60 Spione geschickt/);
    await expectMobileLayout(page, width, 'Admin: Angriffe & Spionage');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-37-admin-angriffe.png`, fullPage: true });
  });
});

// Außerhalb von forEachWidth: Das Season-Ende gilt für den ganzen Testserver. Liefen beide Breiten parallel, höbe die eine
// das Ende der anderen auf; daher ein Test, der die Breiten der Engine nacheinander prüft.
test('Admin: Season-Ende ankündigen passt auf den Bildschirm (alle Breiten)', async ({ page, browserName }) => {
  const widths = WIDTHS[browserName as keyof typeof WIDTHS];
  await page.setViewportSize({ width: widths[0], height: 800 });
  await resetStorage(page);
  await registerOnline(page, { empire: 'Season Ende', server: 'ws://localhost:8789', touch: true });
  await openTab(page, 'Admin', 'tap');
  await adminSection(page, 'Seasons').tap();
  // Phase 90: Ende ankündigen; Hinweis und Formular passen, danach wieder aufheben
  await page.getByLabel('Ende (deine Ortszeit)').fill(`${new Date().getFullYear() + 1}-01-01T12:00`);
  // Phase 125: Start der nächsten Season (Pause); das Feld hat Smartphone-Schriftgröße
  const nextStart = page.getByLabel('Start der nächsten Season (optional, deine Ortszeit)');
  await nextStart.fill(`${new Date().getFullYear() + 1}-01-02T12:00`);
  expect(parseFloat(await nextStart.evaluate((el) => getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  await page.getByRole('button', { name: 'Ende ankündigen' }).tap();
  await expect(page.getByTestId('season-end-notice')).toContainText('Die nächste Season startet am');
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    await expectMobileLayout(page, width, 'Admin-Season-Ende');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-38b-season-end.png`, fullPage: true });
  }
  await page.getByRole('button', { name: 'Ende aufheben' }).tap();
  await expect(page.getByTestId('season-end-notice')).toHaveCount(0);
});

test('Admin: Eröffnung der Welt mit „Termin folgt“ passt auf den Bildschirm (Phase 175, alle Breiten)', async ({ page, browserName }) => {
  const widths = WIDTHS[browserName as keyof typeof WIDTHS];
  await page.setViewportSize({ width: widths[0], height: 800 });
  await routeWorldOpening(page, new Date(2027, 0, 10, 18, 0).getTime());
  await resetStorage(page);
  await registerOnline(page, { empire: 'Termin folgt', server: 'ws://localhost:8789', touch: true });
  await openTab(page, 'Admin', 'tap');
  await adminSection(page, 'Seasons').tap();
  // mit Termin stehen drei Knöpfe im Formular, das ist die engste Ansicht
  const form = page.getByRole('form', { name: 'Eröffnung der Welt' });
  await expect(form.getByRole('button')).toHaveCount(3);
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    await expectMobileLayout(page, width, 'Admin-Eröffnung');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-38c-opening.png`, fullPage: true });
  }
  await form.getByRole('button', { name: 'Termin folgt' }).tap();
  await expect(page.getByTestId('season-end-notice')).toContainText('der Termin folgt');
});
