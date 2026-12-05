import { expect, test, type Browser, type Page } from '@playwright/test';

const stat = (page: Page, label: string) =>
  page.locator('.stat').filter({ has: page.locator('.label', { hasText: new RegExp('^' + label + '$') }) }).locator('.value');
const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Ansichten' }).getByRole('button', { name, exact: true });
const tickOf = async (page: Page) => Number((await stat(page, 'Tick').textContent())!.replace(/\./g, ''));

/** Neuer Browser-Kontext (eigener localStorage = eigener Spieler), tritt der Online-Partie bei. */
async function joinOnline(browser: Browser, name: string, race: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Online' }).click();
  await page.getByLabel('Name deines Imperiums').fill(name);
  await page.getByText(race, { exact: true }).click();
  await expect(page.getByLabel('Server')).toHaveValue('ws://localhost:8788');
  await page.getByRole('button', { name: 'Partie beitreten' }).click();
  await expect(page.getByText('● online')).toBeVisible();
  return page;
}

test('Online: zwei Spieler treten bei, sehen sich und spielen im Server-Takt', async ({ browser }) => {
  const alpha = await joinOnline(browser, 'Alpha', 'Terraner');
  await expect(alpha.getByRole('heading', { name: /Alpha · Terraner/ })).toBeVisible();
  // Kein manueller Tick im Online-Modus, stattdessen Countdown
  await expect(alpha.getByRole('button', { name: /Nächster Tick/ })).toHaveCount(0);
  await expect(alpha.getByLabel('Sekunden bis zum nächsten Tick')).toHaveText(/\d+ s/);
  await alpha.screenshot({ path: 'e2e-screenshots/40-online-uebersicht.png', fullPage: true });

  const beta = await joinOnline(browser, 'Beta', 'Eloniden');

  // Alpha sieht Beta als menschlichen Spieler – ohne dessen Ressourcen
  await tab(alpha, 'Galaxie').click();
  const betaRow = alpha.getByRole('row', { name: /Beta/ });
  await expect(betaRow).toContainText('Spieler');
  await expect(betaRow).toContainText('Eloniden');
  await expect(betaRow).toContainText('Anfängerschutz');
  await alpha.screenshot({ path: 'e2e-screenshots/41-online-galaxie.png', fullPage: true });

  // Bauen: der Server bestätigt, Credits sinken
  const creditsBefore = await stat(alpha, 'Credits').textContent();
  await tab(alpha, 'Quadranten').click();
  const row = alpha.getByRole('row', { name: /Weltraumhafen/ });
  await row.getByRole('button', { name: 'Bauen' }).click();
  await expect(stat(alpha, 'Credits')).not.toHaveText(creditsBefore!);
  await expect(row.getByRole('cell').nth(3)).toHaveText('1'); // Im Bau

  // Der Server tickt selbstständig, beide Spieler bekommen den neuen Tick
  const tickBefore = await tickOf(alpha);
  await expect.poll(() => tickOf(alpha), { timeout: 10_000 }).toBeGreaterThan(tickBefore);
  await expect.poll(() => tickOf(beta), { timeout: 10_000 }).toBeGreaterThan(tickBefore);

  // Reload: automatisch wieder verbunden, gleiches Imperium
  await alpha.reload();
  await expect(alpha.getByText('● online')).toBeVisible();
  await tab(alpha, 'Kommandozentrale').click();
  await expect(alpha.getByRole('heading', { name: /Alpha · Terraner/ })).toBeVisible();
});

test('Online: zweites Fenster übernimmt, Verlassen und Fortsetzen', async ({ browser }) => {
  const first = await joinOnline(browser, 'Gamma', 'Drakoniden');

  // Zweiter Tab im selben Browser (gleicher localStorage) setzt automatisch fort …
  const second = await first.context().newPage();
  await second.goto('/');
  await expect(second.getByText('● online')).toBeVisible();
  await expect(second.getByRole('heading', { name: /Gamma · Drakoniden/ })).toBeVisible();
  // … und der erste Tab wird abgemeldet
  await expect(first.getByRole('alert')).toHaveText('Dein Imperium wurde in einem anderen Fenster geöffnet');

  // Verlassen: zurück zum Startbildschirm, das Imperium bleibt zum Fortsetzen gespeichert
  await second.getByRole('button', { name: 'Partie verlassen' }).click();
  await expect(second.getByText('Gespeichertes Imperium')).toContainText('Gamma');
  await second.screenshot({ path: 'e2e-screenshots/42-online-start.png', fullPage: true });
  await second.getByRole('button', { name: 'Fortsetzen' }).click();
  await expect(second.getByRole('heading', { name: /Gamma · Drakoniden/ })).toBeVisible();
});

test('Online: Server nicht erreichbar', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Online' }).click();
  await page.getByLabel('Server').fill('ws://localhost:1');
  await page.getByRole('button', { name: 'Partie beitreten' }).click();
  await expect(page.getByRole('alert')).toHaveText('Server nicht erreichbar');
});

test('Online: auf Englisch spielen', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US' });
  const page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Online' }).click();
  await page.getByLabel('Name of your empire').fill('Delta');
  await page.getByText('Tech Collective', { exact: true }).click();
  await page.getByRole('button', { name: 'Join game' }).click();
  await expect(page.getByText('● online')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Delta · Tech Collective/ })).toBeVisible();
  await expect(page.locator('.stat .label', { hasText: 'Next tick' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name: 'Galaxy' }).click();
  await expect(page.getByRole('row', { name: /Sol Concordia/ })).toContainText('Terrans');
  await page.screenshot({ path: 'e2e-screenshots/43-online-englisch.png', fullPage: true });
});

test('Online: Chat zwischen zwei Spielern, ungelesen, Blockieren, Verlauf nach Neuladen', async ({ browser }) => {
  const alpha = await joinOnline(browser, 'Funkturm', 'Terraner');
  const beta = await joinOnline(browser, 'Nachtwache', 'Drakoniden');

  // Alpha schreibt; HTML bleibt Text
  await tab(alpha, 'Chat').click();
  const alphaLog = alpha.getByRole('log', { name: 'Chatnachrichten' });
  await alpha.getByLabel('Nachricht', { exact: true }).fill('Hallo <b>Nachtwache</b>!');
  await expect(alpha.getByText('24/300')).toBeVisible();
  await alpha.getByLabel('Nachricht', { exact: true }).press('Enter');
  await expect(alphaLog.getByRole('listitem').last()).toContainText('Hallo <b>Nachtwache</b>!');
  await expect(alphaLog.getByRole('listitem').last()).toContainText('Funkturm (du)');
  await expect(alpha.getByLabel('Nachricht', { exact: true })).toHaveValue('');

  // Beta sieht den Zähler am Reiter, nach dem Öffnen ist er weg
  const betaTab = tab(beta, 'Chat');
  await expect(betaTab.locator('.badge')).toHaveText(/^\d+$/);
  await betaTab.click();
  const betaLog = beta.getByRole('log', { name: 'Chatnachrichten' });
  await expect(betaLog).toContainText('Hallo <b>Nachtwache</b>!');
  await expect(betaTab.locator('.badge')).toHaveCount(0);
  await beta.getByLabel('Nachricht', { exact: true }).fill('Grüße zurück');
  await beta.getByRole('button', { name: 'Senden' }).click();
  await expect(alphaLog.getByRole('listitem').last()).toContainText('Grüße zurück');
  await alpha.screenshot({ path: 'e2e-screenshots/44-online-chat.png', fullPage: true });

  // Alpha blockiert Beta: nur in Alphas Browser ausgeblendet, wieder aufhebbar
  await alphaLog.getByRole('listitem').filter({ hasText: 'Grüße zurück' }).getByRole('button', { name: 'Blockieren' }).click();
  await expect(alphaLog).not.toContainText('Grüße zurück');
  await expect(alpha.getByText(/Nachricht\(en\) blockierter Imperien ausgeblendet/)).toBeVisible();
  const blockedPanel = alpha.locator('.panel').filter({ has: alpha.getByRole('heading', { name: 'Blockiert' }) });
  await expect(blockedPanel).toContainText('Nachtwache');
  await expect(betaLog).toContainText('Grüße zurück');
  await blockedPanel.getByRole('button', { name: 'Aufheben' }).click();
  await expect(alphaLog).toContainText('Grüße zurück');

  // Neuladen: Verlauf kommt vom Server
  await beta.reload();
  await expect(beta.getByText('● online')).toBeVisible();
  await tab(beta, 'Chat').click();
  await expect(beta.getByRole('log', { name: 'Chatnachrichten' })).toContainText('Hallo <b>Nachtwache</b>!');
});
