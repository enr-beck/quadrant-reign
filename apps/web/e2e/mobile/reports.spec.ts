import { expect, test } from '../test';
import { attackedSession, basicReconSession, cloakedAttackSession, loadSession, lostAttackSession, reconSession, repelledSpySession, threatSession } from '../fixtures';
import { openTab } from '../nav';
import { screenshot, expectMobileLayout, forEachWidth } from './helpers';

// Smartphone: Berichte, Kampf- und Aufklärungsberichte

// Die Tests sind unabhängig (eigene Seite, eigene Online-Namen): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker, und die Smartphone-Jobs in CI wären die langsamsten.
test.describe.configure({ mode: 'parallel' });

forEachWidth((width) => {
  test('Berichte mit Ereignis-Icons und Icon-Filtern passen auf den Bildschirm (0.63.4)', async ({ page }) => {
    await loadSession(page, attackedSession().session);
    await openTab(page, 'Berichte', 'tap');
    // Filter stehen als Icons in einer Zeile neben „Alle“
    const names = ['Alle', 'Kampf', 'Spionage', 'Wirtschaft'];
    const tops = await Promise.all(names.map(async (name) => (await page.getByRole('button', { name, exact: true }).boundingBox())!.y));
    expect(new Set(tops.map((y) => Math.round(y))).size, tops.join(', ')).toBe(1);
    await expect(page.locator('ul.events > li .event-icons').first()).toBeVisible();
    await expectMobileLayout(page, width, 'Berichte mit Icons');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-63-icons-berichte.png` });
  });

  test('Getarnter Angriff: Bericht des Verteidigers ohne Angreifer passt auf den Bildschirm (Phase 83)', async ({ page }) => {
    await loadSession(page, cloakedAttackSession().session);
    await openTab(page, 'Berichte', 'tap');
    await page.getByRole('button', { name: 'Kampf', exact: true }).tap();
    await page.getByRole('button', { name: /Getarnten Angriff abgewehrt/ }).first().tap();
    await expect(page.getByRole('row', { name: /^Angreifer / })).toContainText('unbekannt (getarnt)');
    await expect(page.getByRole('row', { name: /^Tarnung / })).toContainText('kein Racherecht');
    // Phase 110: Verluste des Angreifers nur als Summe, ohne Schiffstypen
    await expect(page.getByRole('row', { name: /^Verluste Angreifer / })).toContainText(/\d+ Schiffe \(Typen durch die Tarnung unbekannt\)/);
    await expectMobileLayout(page, width, 'Kampfbericht nach getarntem Angriff');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-81-getarnter-angriff.png`, fullPage: true });
  });

  test('Kampfbericht des Angreifers mit Stufe statt Verteidigung passt auf den Bildschirm (Phase 65)', async ({ page }) => {
    const { session, enemyName } = lostAttackSession();
    // Teilen-Knopf nachgebildet, damit Kopieren und Teilen auf den Bildschirm müssen
    await page.addInitScript(() => Object.defineProperty(navigator, 'share', { configurable: true, value: () => Promise.resolve() }));
    await loadSession(page, session);
    await openTab(page, 'Berichte', 'tap');
    await page.getByRole('button', { name: 'Kampf', exact: true }).tap();
    await page.getByRole('button', { name: new RegExp(enemyName) }).first().tap();
    await expect(page.getByRole('button', { name: 'Teilen' })).toBeVisible();
    await expect(page.getByTestId('combat-ratio')).toHaveText(/^Deine Flotte war (weit|deutlich|knapp) unterlegen$/);
    await expect(page.getByText('Die genaue Verteidigung des Ziels zeigt nur ein Aufklärungsbericht.')).toBeVisible();
    await expectMobileLayout(page, width, 'Kampfbericht des Angreifers');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-65-kampfbericht-angreifer.png`, fullPage: true });
  });

  test('Aufklärungsbericht mit Aktionen und Kampfrechner passen auf den Bildschirm', async ({ page }) => {
    const { session, enemyName } = reconSession();
    // Teilen-Knopf erscheint nur mit Web Share API: hier nachgebildet, damit alle drei Aktionen auf den Bildschirm müssen
    await page.addInitScript(() => Object.defineProperty(navigator, 'share', { configurable: true, value: () => Promise.resolve() }));
    await loadSession(page, session);
    await openTab(page, 'Berichte', 'tap');
    await page.getByRole('button', { name: new RegExp(`Aufklärung bei ${enemyName}`) }).tap();
    await expect(page.getByRole('link', { name: 'Im Kampfrechner öffnen' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Teilen' })).toBeVisible();
    await expectMobileLayout(page, width, 'Aufklärungsbericht mit Aktionen');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-41-bericht-teilen.png`);
    await page.getByRole('link', { name: 'Im Kampfrechner öffnen' }).tap();
    await expect(page.getByRole('status').filter({ hasText: `Bericht über ${enemyName}` })).toBeVisible();
    // Umschalter Gegner / Eigene Flotte (0.90.1); das Ergebnis bleibt sichtbar
    const sections = page.getByRole('group', { name: 'Eingabe' });
    await expect(sections.getByRole('button', { name: 'Gegner' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('table.calc-fleet')).toBeHidden();
    await sections.getByRole('button', { name: 'Eigene Flotte' }).tap();
    await expect(page.locator('table.calc-enemy-ships')).toBeHidden();
    await page.getByRole('button', { name: 'Flotte leeren' }).tap();
    await page.locator('table.calc-fleet').getByRole('spinbutton').first().fill('1');
    await page.getByRole('button', { name: /weitere .* einplanen/ }).first().tap();
    await expect(page.getByText('Sicherer Sieg')).toBeVisible();
    await expectMobileLayout(page, width, 'Kampfrechner mit Bericht');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-42-kampfrechner.png`);
    // Phase 135: Spionagerechner mit demselben Gegner
    await page.getByRole('group', { name: 'Rechner' }).getByRole('button', { name: 'Spionage' }).tap();
    await page.getByRole('group', { name: 'Eingabe' }).getByRole('button', { name: 'Eigene Spione' }).tap();
    await expect(page.locator('table.calc-spies')).toBeVisible();
    await page.getByLabel('Mission').selectOption('theft');
    await expect(page.locator('table.calc-spy-values')).toContainText('Beute bei Erfolg');
    await expectMobileLayout(page, width, 'Spionagerechner');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-42b-spionagerechner.png`);
  });

  test('Aufklärungsübersicht in Berichte passt auf den Bildschirm (Phase 66)', async ({ page }) => {
    const { session, enemyName } = reconSession();
    await loadSession(page, session);
    await openTab(page, 'Berichte', 'tap');
    const panel = page.locator('.panel', { has: page.getByRole('heading', { name: 'Aufklärung', exact: true }) });
    await panel.scrollIntoViewIfNeeded();
    await expect(panel.getByRole('row').filter({ hasText: enemyName }).getByRole('link', { name: 'Spionieren' })).toBeVisible();
    await expectMobileLayout(page, width, 'Aufklärungsübersicht');
    await panel.getByRole('row').filter({ hasText: enemyName }).getByRole('button', { name: /^Verlauf/ }).tap();
    await expect(page.getByRole('region', { name: `Verlauf: ${enemyName}` }).locator('tbody tr')).toHaveCount(1);
    await expectMobileLayout(page, width, 'Aufklärung mit Verlauf');
    await panel.getByRole('row').filter({ hasText: enemyName }).getByRole('link', { name: 'Alle Berichte' }).tap();
    await expect(page.getByRole('button', { name: 'Alle Berichte zeigen' })).toBeVisible();
    await expectMobileLayout(page, width, 'Berichte zu einem Imperium');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-66-aufklaerung.png`);
  });

  test('Basis-Aufklärungsbericht passt auf den Bildschirm', async ({ page }) => {
    const { session, enemyName } = basicReconSession();
    await loadSession(page, session);
    await openTab(page, 'Berichte', 'tap');
    await page.getByRole('button', { name: new RegExp(`Aufklärung bei ${enemyName}`) }).tap();
    await expect(page.getByRole('row', { name: /^Berichtsstufe Basis$/ })).toBeVisible();
    await expectMobileLayout(page, width, 'Basis-Aufklärungsbericht');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-63-aufklaerung-basis.png`);
    // Im Kampfrechner gelten Schiffe und Forschung als unbekannt (Phase 105)
    await page.getByRole('link', { name: 'Im Kampfrechner öffnen' }).tap();
    await expect(page.locator('.calc-ships-unknown')).toBeVisible();
    await expectMobileLayout(page, width, 'Kampfrechner mit unbekannten Werten');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-105-kampfrechner-unbekannt.png`);
  });

  test('Hinweis „Flotte im Anflug“ und Flotten im Aufklärungsbericht passen auf den Bildschirm (Phase 128)', async ({ page }) => {
    const { session, enemyName } = threatSession();
    await loadSession(page, session);
    await expect(page.getByTestId('threat-notice')).toBeVisible();
    await expectMobileLayout(page, width, 'Hinweis Flotte im Anflug');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-128-flotte-im-anflug.png`);
    await openTab(page, 'Berichte', 'tap');
    await page.getByRole('button', { name: new RegExp(`Aufklärung bei ${enemyName}`) }).tap();
    await expect(page.getByTestId('intel-fleets')).toBeVisible();
    await expectMobileLayout(page, width, 'Aufklärungsbericht mit Flotten');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-128-bericht-flotten.png`);
  });

  test('Bericht über abgewehrte Spionage passt auf den Bildschirm', async ({ page }) => {
    const { session } = repelledSpySession();
    await loadSession(page, session);
    await openTab(page, 'Berichte', 'tap');
    await page.getByRole('button', { name: /abgewehrt: 20 Spione/ }).tap();
    await expect(page.getByRole('row', { name: /^Geschickt / })).toBeVisible();
    await expectMobileLayout(page, width, 'Abgewehrte Spionage');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-44-spionage-abgewehrt.png`);
  });

  test('verlinkter Bericht passt auf den Bildschirm', async ({ page }) => {
    await loadSession(page, attackedSession().session);
    await page.locator('.panel', { hasText: 'Letzte Ereignisse' }).getByRole('link').first().tap();
    await expect(page.locator('.events li[aria-current="true"] [aria-expanded="true"]')).toBeVisible();
    await expectMobileLayout(page, width, 'Bericht über die Adresse');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-34-bericht.png` });
  });
});
