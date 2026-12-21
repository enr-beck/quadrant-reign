import { expect, test } from '../test';
import { allianceSession, attackedSession, dormantLateJoinSession, fleetSession, lateJoinSession, loadSession, outboundFleetSession, reconSession, revengeExpiringSession, siegeSession } from '../fixtures';
import { openTab } from '../nav';
import { startGame, screenshot, expectMobileLayout, forEachWidth } from './helpers';

// Smartphone: Galaxie, Angriff, Spionageformular und Anfängerschutz

// Die Tests sind unabhängig (eigene Seite, eigene Online-Namen): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker, und die Smartphone-Jobs in CI wären die langsamsten.
test.describe.configure({ mode: 'parallel' });

forEachWidth((width) => {
  test('Galaxie mit Racherecht passt auf den Bildschirm', async ({ page }) => {
    await loadSession(page, attackedSession().session);
    await openTab(page, 'Galaxie', 'tap');
    await expect(page.locator('.tag.revenge')).toBeVisible();
    await expectMobileLayout(page, width, 'Galaxie mit Racherecht');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-30-racherecht.png`, fullPage: true });
  });

  test('Flotte zurückrufen: Knopf und Rückfrage passen auf den Bildschirm (Phase 119)', async ({ page }) => {
    await loadSession(page, outboundFleetSession().session);
    await openTab(page, 'Galaxie', 'tap');
    const fleet = page.getByTestId('fleet-1');
    await expectMobileLayout(page, width, 'Flotte mit Rückruf-Knopf');
    await fleet.getByRole('button', { name: 'Flotte #1 zurückrufen' }).tap();
    await expect(fleet.getByRole('button', { name: 'Ja, zurückrufen' })).toBeVisible();
    await expectMobileLayout(page, width, 'Rückfrage Rückruf');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-119-rueckruf.png`, fullPage: true });
  });

  test('Hinweis vor Ablauf des Racherechts passt auf den Bildschirm (Phase 105)', async ({ page }) => {
    await loadSession(page, revengeExpiringSession().session);
    await expect(page.getByRole('heading', { name: 'Racherecht läuft bald ab' })).toBeVisible();
    await expectMobileLayout(page, width, 'Hinweis Racherecht');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-105-racherecht-hinweis.png`, fullPage: true });
  });

  test('Hinweis für Späteinsteiger passt auf den Bildschirm (0.107.0)', async ({ page }) => {
    await loadSession(page, lateJoinSession());
    await expect(page.getByRole('heading', { name: 'Dein Startkapital wartet' })).toBeVisible();
    await expectMobileLayout(page, width, 'Hinweis Späteinsteiger');
    await page.locator('.late-join-hint').screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-107-spaeteinsteiger.png` });
  });

  test('Galaxie und Rangliste mit ruhendem Imperium passen auf den Bildschirm (Phase 160)', async ({ page }) => {
    await loadSession(page, dormantLateJoinSession().session);
    await openTab(page, 'Galaxie', 'tap');
    await expect(page.locator('.tag.dormant').first()).toBeVisible();
    await expectMobileLayout(page, width, 'Galaxie mit ruhendem Imperium');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-160-galaxie-ruht.png`, fullPage: true });
    await openTab(page, 'Rangliste', 'tap');
    await expect(page.locator('table.ranking .tag.dormant')).toBeVisible();
    await expectMobileLayout(page, width, 'Rangliste mit ruhendem Imperium');
  });

  test('Galaxie mit Angriffs-Status passt auf den Bildschirm', async ({ page }) => {
    await loadSession(page, siegeSession().session);
    await openTab(page, 'Galaxie', 'tap');
    await expect(page.locator('.own-siege .siege')).toBeVisible();
    // Angriffs-Status als Etikett am Namen (0.81.1)
    await expect(page.locator('table.targets td:first-child .siege').first()).toBeVisible();
    await expectMobileLayout(page, width, 'Galaxie mit Angriffs-Status');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-32-angriffs-status.png`, fullPage: true });
    // Rangliste mit Angriffs-Status am Namen (0.81.1)
    await openTab(page, 'Rangliste', 'tap');
    await expect(page.locator('table.ranking td:nth-child(2) .siege').first()).toBeVisible();
    await expectMobileLayout(page, width, 'Rangliste mit Angriffs-Status');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-33-rangliste-status.png`, fullPage: true });
    // Eigene Punkte im Detail (0.107.0)
    await page.getByText(/^Deine Punkte im Detail/).tap();
    await expect(page.locator('.score-details table').first()).toBeVisible();
    await expectMobileLayout(page, width, 'Punkte im Detail');
    await page.locator('.score-details').screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-107-punkte-im-detail.png` });
  });

  test('Allianz-Rangliste als Karten (Phase 117)', async ({ page }) => {
    await loadSession(page, allianceSession().session);
    await openTab(page, 'Rangliste', 'tap');
    const panel = page.locator('.panel').filter({ has: page.getByRole('heading', { name: 'Allianzen' }) });
    await expect(panel.locator('tbody tr')).toHaveCount(2);
    await panel.scrollIntoViewIfNeeded();
    await expectMobileLayout(page, width, 'Allianz-Rangliste');
    // Mitglieder der eigenen Allianz sind in der Rangliste der Imperien markiert
    const ally = page.locator('table.ranking tr.ally');
    await expect(ally).toHaveCount(1);
    await expect(ally.getByText('Verbündet', { exact: true })).toBeVisible();
    await page.locator('table.ranking:not(.alliance-ranking)').screenshot({ path: `e2e-screenshots/mobile-rangliste-verbuendete-${width}.png` });
    await panel.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-117-allianz-rangliste.png` });
    // Allianz-Info am Kürzel (0.97.1): per Tippen, passt auf den Bildschirm
    await page.getByRole('button', { name: 'Allianz-Info: Sternenbund [SB]' }).first().tap();
    await expect(page.getByRole('tooltip')).toContainText('Mitglieder (2):');
    await expectMobileLayout(page, width, 'Allianz-Info');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-allianz-info.png`);
  });

  test('Ranglisten-Karte: zweimal tippen öffnet das Imperium in der Galaxie', async ({ page }) => {
    const { session, enemyName } = reconSession();
    await loadSession(page, session);
    await openTab(page, 'Rangliste', 'tap');
    const map = page.locator('.empire-treemap');
    const tile = map.getByRole('link', { name: new RegExp(`: ${enemyName} – in der Galaxie öffnen$`) });
    // Erster Tipp zeigt nur den Tooltip
    await tile.locator('rect.fill').tap();
    await expect(map.locator('.chart-tooltip')).toContainText('Nochmals tippen: in der Galaxie öffnen');
    await expect(page).toHaveURL(/#ranking/);
    await expectMobileLayout(page, width, 'Ranglisten-Karte mit Tooltip');
    await map.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-34-rangliste-tooltip.png` });
    // Zweiter Tipp öffnet die Galaxie mit hervorgehobener Zeile, von dort weiter zur Spionage
    await tile.locator('rect.fill').tap();
    await expect(page).toHaveURL(/#galaxy\/empire-/);
    const row = page.locator('table.targets tr.highlight');
    await expect(row).toContainText(enemyName);
    await expect(row).toBeInViewport();
    await expectMobileLayout(page, width, 'Galaxie mit hervorgehobenem Imperium');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-34-rangliste-galaxie.png` });
    await row.getByRole('button', { name: 'Spionage' }).tap();
    await expect(page.locator('.panel', { hasText: 'Mission starten' })).toBeVisible();
  });

  test('Spionageformular mit mehreren Schiffstypen passt auf den Bildschirm', async ({ page }) => {
    const { session, enemyName } = reconSession();
    await loadSession(page, session);
    await openTab(page, 'Galaxie', 'tap');
    await page.locator('table.targets').getByRole('row').filter({ hasText: enemyName }).getByRole('button', { name: 'Spionage' }).tap();
    const spyForm = page.locator('.panel', { hasText: 'Mission starten' });
    await expect(spyForm.getByLabel('Anzahl Nachtfalke', { exact: true })).toBeInViewport();
    await spyForm.getByRole('row', { name: /Signalwacht/ }).getByRole('button', { name: 'Alle' }).tap();
    await expect(spyForm).toContainText('18 Spione ausgewählt');
    await spyForm.getByRole('button', { name: 'Was passiert mit den Spionen?' }).tap();
    await expect(page.getByRole('note')).toBeVisible();
    await expectMobileLayout(page, width, 'Spionageformular');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-43-spionage.png`);
    // Spione fliegen los und stehen bei den Flottenbewegungen (Phase 49)
    await spyForm.getByRole('button', { name: 'Mission starten' }).tap();
    const movements = page.locator('.panel', { has: page.getByRole('heading', { name: 'Flottenbewegungen', exact: true }) });
    await expect(movements.getByRole('listitem').filter({ hasText: 'Spione (Aufklärung)' })).toContainText(`→ ${enemyName}`);
    await movements.scrollIntoViewIfNeeded();
    await expectMobileLayout(page, width, 'Spione unterwegs');
  });

  test('Flottenbewegungen in der Galaxie passen auf den Bildschirm', async ({ page }) => {
    const { session, enemyName } = fleetSession();
    await loadSession(page, session);
    await openTab(page, 'Galaxie', 'tap');
    const movements = page.locator('.panel', { has: page.getByRole('heading', { name: 'Flottenbewegungen', exact: true }) });
    await expect(movements.getByRole('listitem')).toContainText(`→ ${enemyName}`);
    await expect(movements.getByRole('listitem')).toContainText('30× Linienkreuzer');
    await movements.scrollIntoViewIfNeeded();
    await expectMobileLayout(page, width, 'Flottenbewegungen in der Galaxie');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-45-galaxie-flotten.png`);
  });

  test('Info-Knöpfe, Ankunftszeiten und Angriffsformular passen auf den Bildschirm', async ({ page }) => {
    const { session, names } = siegeSession();
    await loadSession(page, session);
    await openTab(page, 'Galaxie', 'tap');
    await page.getByRole('button', { name: 'Warum gibt es den Größenkorridor?' }).tap();
    await expect(page.getByRole('note')).toBeVisible();
    await page.locator('.panel', { hasText: 'Erreichbare Ziele' }).getByRole('row').filter({ hasText: names.white }).getByRole('button', { name: 'Angriff' }).tap();
    await expect(page.getByText('Rückkehr der Überlebenden:')).toBeVisible();
    await expectMobileLayout(page, width, 'Galaxie mit Info und Angriffsformular');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-45-info-angriff.png`);
    await openTab(page, 'Quadranten', 'tap');
    await expect(page.getByText('Ankunft der Quadranten:')).toBeVisible();
    await expectMobileLayout(page, width, 'Quadranten mit Ankunftszeit');
    await openTab(page, 'Werft & Flotte', 'tap');
    await page.getByRole('button', { name: 'Wozu Angriff und Verteidigung?' }).tap();
    await expect(page.getByRole('note')).toBeVisible();
    await page.getByRole('button', { name: 'Warum zählt jedes Schiff gleich?' }).first().tap();
    await expect(page.getByRole('note').filter({ hasText: 'egal wie groß' })).toBeVisible();
    await expectMobileLayout(page, width, 'Werft mit Info');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-46-info-werft.png`);
  });

  test('Rückfrage zum Beenden des Anfängerschutzes passt auf den Bildschirm', async ({ page }) => {
    await startGame(page);
    await openTab(page, 'Galaxie', 'tap');
    await expectMobileLayout(page, width, 'Galaxie im Anfängerschutz');
    await page.getByRole('button', { name: 'Schutz jetzt beenden' }).tap();
    await expect(page.getByRole('button', { name: 'Ja, Schutz endgültig beenden' })).toBeVisible();
    await expectMobileLayout(page, width, 'Schutz beenden: Rückfrage');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-40-schutz-beenden.png`, fullPage: true });
    await page.getByRole('button', { name: 'Ja, Schutz endgültig beenden' }).tap();
    await expect(page.getByRole('button', { name: 'Schutz jetzt beenden' })).toHaveCount(0);
  });
});
