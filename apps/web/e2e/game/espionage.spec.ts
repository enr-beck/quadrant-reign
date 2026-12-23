import { expect, test } from '../test';
import { basicReconSession, intelHistorySession, loadSession, reconSession, repelledSpySession, spyPoolSession, spyVolleySession, threatSession, tracedSpySession } from '../fixtures';
import { openTab } from '../nav';
import { ticks, researchRow } from './helpers';

// Einzelspiel: Spionage, Aufklärung und Aufklärungsberichte
// Rein lokale Tests (eigene Seite, eigener localStorage, kein Server): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker und bestimmte die Dauer des Chromium-Jobs in CI.
test.describe.configure({ mode: 'parallel' });

test('Spionage mit mehreren Schiffstypen: Auswahl, Spionageangriff und Bericht je Typ', async ({ page }) => {
  const { session, enemyName } = reconSession();
  await loadSession(page, session);
  await openTab(page, 'Galaxie');
  await page.locator('table.targets').getByRole('row').filter({ hasText: enemyName }).getByRole('button', { name: 'Spionage' }).click();
  const spyForm = page.locator('.panel', { hasText: 'Mission starten' });
  // Nachtfalke (Spio-Angriff 20) und Signalwacht (10)
  await expect(spyForm.locator('table.spy-ships tbody tr')).toHaveCount(2);
  await spyForm.getByLabel('Anzahl Nachtfalke', { exact: true }).fill('10');
  await spyForm.getByRole('row', { name: /Signalwacht/ }).getByRole('button', { name: 'Alle' }).click();
  await expect(spyForm.getByLabel('Anzahl Signalwacht', { exact: true })).toHaveValue('8');
  await expect(spyForm).toContainText('18 Spione ausgewählt');
  await expect(spyForm).toContainText('Spionageangriff: 280');
  // Erfolgschance der Mission, nicht des Kampfs; Info zu Verlusten und Rückkehr
  await expect(spyForm).toContainText('geschätzte Erfolgschance der Mission');
  await spyForm.getByRole('button', { name: 'Was passiert mit den Spionen?' }).click();
  await expect(page.getByRole('note')).toContainText('Die Überlebenden fliegen 2 Ticks zurück');
  await expect(page.getByRole('note')).toContainText('Je schwächer die Abwehr, desto geringer die Verluste');
  await page.screenshot({ path: 'e2e-screenshots/54-spionage-mehrere-typen.png', fullPage: true });
  await spyForm.getByRole('button', { name: 'Mission starten' }).click();
  await ticks(page, 2);

  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Spionage', exact: true }).click();
  // neuester Bericht zuerst
  await page.getByRole('button', { name: new RegExp(`Aufklärung bei ${enemyName}`) }).first().click();
  await expect(page.getByRole('row', { name: /^Entsandt 10× Nachtfalke, 8× Signalwacht/ })).toBeVisible();
});

test('Abgewehrte Spionage: Opfer sieht geschickte und getötete Spione je Typ', async ({ page }) => {
  const { session, enemyName } = repelledSpySession();
  await loadSession(page, session);
  await openTab(page, 'Berichte');
  const incident = page.getByRole('button', { name: new RegExp(`Aufklärung von ${enemyName} abgewehrt: 20 Spione, \\d+ getötet`) });
  await expect(incident).toBeVisible();
  await incident.click();
  await expect(page.getByRole('row', { name: /^Feindliche Spione 20 geschickt, \d+ getötet$/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /^Geschickt 14× Nachtfalke, 6× Signalwacht$/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /^Getötet / })).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/55-spionage-abgewehrt.png', fullPage: true });
});

test('Spurenanalyse: Opfer erfolgreicher Spionage erfährt den Auftraggeber, neue Forschungen bis Stufe 10', async ({ page }) => {
  const { session, enemyName } = tracedSpySession();
  await loadSession(page, session);
  await openTab(page, 'Berichte');
  const incident = page.getByRole('button', { name: `Ressourcenraub von ${enemyName} – Auftraggeber durch Spurenanalyse erkannt` });
  await expect(incident).toBeVisible();
  await incident.click();
  await expect(page.getByRole('row', { name: `Auftraggeber (Spurenanalyse) ${enemyName}` })).toBeVisible();
  await expect(page.getByRole('row', { name: /^Gestohlen / })).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/58-spurenanalyse.png', fullPage: true });

  await openTab(page, 'Forschung');
  await expect(researchRow(page, 'Spurenanalyse')).toContainText('10 / 10');
  await expect(researchRow(page, 'Dockerweiterung')).toContainText('0 / 10');
  await expect(researchRow(page, 'Dockerweiterung')).toContainText('+1 Schiffskapazität je Dock und Stufe');
  await expect(researchRow(page, 'Hyperraumantrieb')).toContainText('0 / 10');
});

test('Spionage-Aktionspool: gespeicherte Aktionen, mehrere Missionen im selben Tick', async ({ page }) => {
  const { session, enemyName } = spyPoolSession();
  await loadSession(page, session);
  await openTab(page, 'Galaxie');
  await page.locator('table.targets').getByRole('row').filter({ hasText: enemyName }).getByRole('button', { name: 'Spionage' }).click();
  const spyForm = page.locator('.panel', { hasText: 'Mission starten' });
  // Rate 1 + 2 × 0,1, Obergrenze 2 + 3 (Einsatzreserve seit 0.105.0 +3 je Stufe)
  await expect(spyForm).toContainText('Spionageaktionen: 3 von 5 bereit, +1,2 je Tick');
  await page.screenshot({ path: 'e2e-screenshots/59-spionage-aktionspool.png', fullPage: true });
  for (const left of [2, 1, 0]) {
    await spyForm.getByLabel('Anzahl Nachtfalke', { exact: true }).fill('1');
    await spyForm.getByRole('button', { name: 'Mission starten' }).click();
    await expect(spyForm).toContainText(`Spionageaktionen: ${left} von 5 bereit`);
  }
  await expect(spyForm.getByRole('button', { name: 'Mission starten' })).toBeDisabled();

  await openTab(page, 'Forschung');
  await expect(researchRow(page, 'Schnelle Einsatzplanung')).toContainText('+0,1 Spionageaktionen pro Tick und Stufe');
  await expect(researchRow(page, 'Einsatzreserve')).toContainText('+3 gespeicherte Spionageaktionen pro Stufe');
});

test('Spionage-Salven: höchstens drei Raub- und Sabotage-Missionen je Ziel und Tick, Aufklärung bleibt frei (Phase 159)', async ({ page }) => {
  const { session, enemyName } = spyVolleySession();
  await loadSession(page, session);
  await openTab(page, 'Galaxie');
  await page.locator('table.targets').getByRole('row').filter({ hasText: enemyName }).getByRole('button', { name: 'Spionage' }).click();
  const spyForm = page.locator('.panel', { hasText: 'Mission starten' });
  const start = spyForm.getByRole('button', { name: 'Mission starten' });
  for (const mission of ['theft', 'sabotage', 'theft']) {
    await spyForm.getByLabel('Mission').selectOption(mission);
    await spyForm.getByLabel('Anzahl Nachtfalke', { exact: true }).fill('1');
    await start.click();
  }
  await expect(spyForm).toContainText('Spionageaktionen: 2 von 7 bereit');
  await spyForm.getByLabel('Anzahl Nachtfalke', { exact: true }).fill('1');
  await expect(start).toBeDisabled();
  await expect(spyForm).toContainText('Höchstzahl an Raub- und Sabotage-Missionen auf dieses Ziel in diesem Tick erreicht');
  await page.screenshot({ path: 'e2e-screenshots/159-spionage-salve-limit.png', fullPage: true });
  await spyForm.getByLabel('Mission').selectOption('recon');
  await expect(start).toBeEnabled();
});

test('Spionagebericht: Kampf- und Spionageschiffe des Ziels getrennt', async ({ page }) => {
  const { session, enemyName } = reconSession();
  await loadSession(page, session);
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: new RegExp(`Aufklärung bei ${enemyName}`) }).click();
  await expect(page.getByRole('row', { name: /^Kampfschiffe 12× / })).toBeVisible();
  await expect(page.getByRole('row', { name: /^Spionageschiffe 2× / })).toBeVisible();
  // Geschätzte Kräfte des Ziels und Rückkehr der Spione (Phase 49)
  await expect(page.getByRole('row', { name: /^Verteidigungskraft \(geschätzt\) [\d.]+ \(ohne Zufallsschwankung\)$/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /^Spionageabwehr \(geschätzt\) [\d.]+ \(ohne Zufallsschwankung\)$/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /^Rückkehr \d+ Spione, wieder daheim bei Tick \d+$/ })).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/53-spionagebericht-schiffsarten.png', fullPage: true });
});

test('Aufklärungsübersicht in Berichte: letzter Stand je Ziel, Sprung zu Spionage und Angriff (Phase 66)', async ({ page }) => {
  const { session, enemyName } = reconSession();
  const enemy = Object.values(session.state.empires).find((e) => e.name === enemyName)!;
  await loadSession(page, session);
  await openTab(page, 'Berichte');
  const panel = page.locator('.panel', { has: page.getByRole('heading', { name: 'Aufklärung', exact: true }) });
  const row = panel.getByRole('row').filter({ hasText: enemyName });
  await expect(panel.locator('tbody tr')).toHaveCount(1);
  await expect(row.locator('td[data-label="Quadranten"]')).toHaveText(String(enemy.quadrants));
  await expect(row.locator('td[data-label="Bericht"]')).toHaveText(/^Tick \d+ ?vor 2 Ticks$/);
  await expect(row.locator('td[data-label="Verteidigung"]')).toHaveText(/^≈ [\d.]+$/);
  await expect(row.locator('td[data-label="Spionageabwehr"]')).toHaveText(/^≈ [\d.]+$/);
  // Einzelspiel: kein Archiv auf einem Server
  await expect(page.getByRole('button', { name: 'Ältere Berichte laden' })).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/66-aufklaerung-uebersicht.png', fullPage: true });

  await row.getByRole('link', { name: 'Spionieren' }).click();
  await expect(page).toHaveURL(/#galaxy\/spy-empire-\d+$/);
  await expect(page.locator('.panel', { hasText: 'Mission starten' })).toBeVisible();
  await page.goBack();
  await expect(row).toBeVisible();
  await row.getByRole('link', { name: 'Angreifen' }).click();
  await expect(page).toHaveURL(/#galaxy\/attack-empire-\d+$/);
  await expect(page.locator('.panel', { hasText: 'Angriffskraft' })).toBeVisible();
});

test('Berichte: alle Berichte zu einem Imperium aus der Aufklärungsübersicht (Phase 66)', async ({ page }) => {
  const { session, enemyName } = reconSession();
  await loadSession(page, session);
  await openTab(page, 'Berichte');
  const list = page.locator('ul.events');
  await expect(list).toContainText('Spione #1 zurückgekehrt');
  const panel = page.locator('.panel', { has: page.getByRole('heading', { name: 'Aufklärung', exact: true }) });
  await panel.getByRole('row').filter({ hasText: enemyName }).getByRole('link', { name: 'Alle Berichte' }).click();
  await expect(page).toHaveURL(/#reports\/with-empire-\d+$/);
  await expect(page.getByRole('status').filter({ hasText: `Nur Berichte zu ${enemyName}` })).toBeVisible();
  // Rückkehr der Spione nennt kein Imperium und fällt weg; Start und Bericht bleiben
  await expect(list.locator('li')).toHaveCount(2);
  await expect(list).not.toContainText('zurückgekehrt');
  // Aufklappen behält den Filter
  await list.getByRole('button', { name: new RegExp(`Aufklärung bei ${enemyName}`) }).click();
  await expect(page).toHaveURL(/#reports\/\d+$/);
  await expect(list.locator('> li')).toHaveCount(2);
  await page.screenshot({ path: 'e2e-screenshots/66-berichte-zu-imperium.png', fullPage: true });
  await page.getByRole('button', { name: 'Alle Berichte zeigen' }).click();
  await expect(list).toContainText('Spione #1 zurückgekehrt');
  await expect(page.getByText(`Nur Berichte zu ${enemyName}`)).toHaveCount(0);
});

test('Aufklärung: Verlauf je Ziel mit Veränderung zum vorigen Bericht (Phase 66)', async ({ page }) => {
  const { session, enemyName, quadrants } = intelHistorySession();
  await loadSession(page, session);
  await openTab(page, 'Berichte');
  const panel = page.locator('.panel', { has: page.getByRole('heading', { name: 'Aufklärung', exact: true }) });
  const toggle = panel.getByRole('row').filter({ hasText: enemyName }).getByRole('button', { name: /^Verlauf/ });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const history = page.getByRole('region', { name: `Verlauf: ${enemyName}` });
  await expect(history.locator('tbody tr')).toHaveCount(2);
  await expect(history.locator('tbody tr').first().locator('td[data-label="Quadranten"]')).toHaveText(`${quadrants.after} +6`);
  await expect(history.locator('tbody tr').first().locator('td[data-label="Credits"]')).toContainText('+1.500');
  await expect(history.locator('tbody tr').last().locator('td[data-label="Quadranten"]')).toHaveText(String(quadrants.before));
  await expect(history).toContainText('Im Einzelspiel nur aus den Berichten, die noch in der Liste stehen.');
  await page.screenshot({ path: 'e2e-screenshots/66-aufklaerung-verlauf.png', fullPage: true });
  await toggle.click();
  await expect(history).toHaveCount(0);
});

test('Abgestufte Aufklärung: Basisbericht ohne Schiffe und Forschung, Geheimdienstzentrale', async ({ page }) => {
  const { session, enemyName } = basicReconSession();
  await loadSession(page, session);
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: new RegExp(`Aufklärung bei ${enemyName}`) }).click();
  await expect(page.getByRole('row', { name: /^Berichtsstufe Basis$/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /^Schiffe nicht aufgeklärt/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /^Forschung nicht aufgeklärt/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /^Kampfschiffe / })).toHaveCount(0);
  // Ohne Schiffe ist die geschätzte Verteidigung nur eine Untergrenze
  await expect(page.getByRole('row', { name: /^Verteidigungskraft \(geschätzt\) mindestens [\d.]+ / })).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/63-aufklaerung-basis.png', fullPage: true });

  await openTab(page, 'Galaxie');
  await page.locator('table.targets').getByRole('row').filter({ hasText: enemyName }).getByRole('button', { name: 'Angriff' }).click();
  await expect(page.locator('.panel', { hasText: 'Angriffskraft' })).toContainText(/Verteidigung des Ziels: mindestens ≈ [\d.]+/);
  await page.locator('table.targets').getByRole('row').filter({ hasText: enemyName }).getByRole('button', { name: 'Spionage' }).click();
  const spyForm = page.locator('.panel', { hasText: 'Mission starten' });
  await expect(spyForm).toContainText(/Schiffe: nicht aufgeklärt/);
  await expect(spyForm).toContainText(/erwartete Berichtsstufe: (Basis|Erweitert|Vollständig)/);
  await page.screenshot({ path: 'e2e-screenshots/63-spionage-stufe.png', fullPage: true });

  await openTab(page, 'Quadranten');
  await expect(page.getByRole('row', { name: /Geheimdienstzentrale/ })).toContainText(/Spionageangriff\/-abwehr: aktuell \+\d+\s?%/);
  await openTab(page, 'Hilfe');
  await page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Einrichtungen', exact: true }).click();
  await page.locator('.help-details > summary').click();
  await expect(page.getByText(/Geheimdienstzentrale: \+2\s?% Spionageangriff und Spionageabwehr/)).toBeVisible();
});

test('Aufklärungsbericht teilen: Knopf nur mit Web Share API, geteilt wird der Bericht als Text mit Code', async ({ page }) => {
  const { session, enemyName } = reconSession();
  // ohne Web Share API kein Knopf (Desktop-Chromium hat sie je nach Plattform)
  await page.addInitScript(() => Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }));
  await loadSession(page, session);
  await openTab(page, 'Berichte');
  const open = () => page.getByRole('button', { name: new RegExp(`Aufklärung bei ${enemyName}`) }).click();
  await open();
  await expect(page.getByRole('button', { name: 'Bericht kopieren' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Teilen' })).toHaveCount(0);

  // mit Web Share API: geteilt werden Titel und der Bericht im Austauschformat
  await page.addInitScript(() => {
    const shared: ShareData[] = [];
    Object.defineProperty(window, '__shared', { value: shared });
    Object.defineProperty(navigator, 'share', { configurable: true, value: (data: ShareData) => (shared.push(data), Promise.resolve()) });
  });
  await page.reload();
  await openTab(page, 'Berichte');
  await open();
  await page.getByRole('button', { name: 'Teilen' }).click();
  const shared = await page.evaluate(() => (window as unknown as { __shared: ShareData[] }).__shared);
  expect(shared).toHaveLength(1);
  expect(shared[0]!.title).toBe(`Aufklärung: ${enemyName}`);
  // lesbarer Bericht, als letzte Zeile der Code für den Kampfrechner (0.98.0)
  expect(shared[0]!.text).toContain(`Ziel: ${enemyName}`);
  expect(shared[0]!.text).toMatch(/\nQRINTEL2_[A-Za-z0-9_]+$/);
  await expect(page.getByRole('textbox', { name: 'Bericht als Text' })).toHaveCount(0);
});

test('Vollständige Aufklärung zeigt Flotten und warnt auffällig vor einer Flotte im Anflug (Phase 128)', async ({ page }) => {
  const { session, enemyName, arrivalTick } = threatSession();
  await loadSession(page, session);
  const notice = page.getByTestId('threat-notice');
  await expect(notice).toBeVisible();
  await expect(notice.getByRole('heading', { name: /Feindliche Flotte im Anflug!/ })).toBeVisible();
  await expect(notice).toContainText(`${enemyName} greift dich an`);
  await expect(notice).toContainText(`Ankunft in Tick ${arrivalTick}`);
  await expect(notice).toContainText('entdeckt durch deine Aufklärung');
  await page.screenshot({ path: 'e2e-screenshots/128a-flotte-im-anflug.png', fullPage: true });
  // Der Hinweis steht über jedem Reiter; im Bericht stehen die Flotten des Ziels
  await openTab(page, 'Berichte');
  await expect(notice).toBeVisible();
  await page.getByRole('button', { name: new RegExp(`Aufklärung bei ${enemyName}`) }).click();
  await expect(page.getByTestId('intel-fleets')).toContainText(`Angriff → dich, Ankunft in Tick ${arrivalTick}`);
  await page.screenshot({ path: 'e2e-screenshots/128b-bericht-flotten.png', fullPage: true });
  // Ausblenden bleibt auch nach dem Neuladen bestehen
  await notice.getByRole('button', { name: 'Ausblenden' }).click();
  await expect(notice).toBeHidden();
  await page.reload();
  await expect(page.locator('.view')).toBeVisible();
  await expect(page.getByTestId('threat-notice')).toBeHidden();
  // Im Panel „Schutz & Bedrohung“ bleibt die Flotte bis zur Ankunft sichtbar (Phase 128, 0.97.1)
  await openTab(page, 'Kommandozentrale');
  await page.getByRole('button', { name: 'Anordnen' }).click();
  await page.getByRole('button', { name: 'Schutz & Bedrohung anzeigen' }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.getByTestId('threats-incoming')).toContainText(`${enemyName} greift dich an`);
  await expect(page.getByTestId('threats-incoming')).toContainText(`Ankunft in Tick ${arrivalTick}`);
  await page.screenshot({ path: 'e2e-screenshots/128c-panel-bedrohung.png', fullPage: true });
});
