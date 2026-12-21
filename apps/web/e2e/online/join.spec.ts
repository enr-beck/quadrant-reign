import { expect, test } from '../test';
import { E2E_PASSWORD, joinOnline, registerOnline, routeWorlds, stat, tickOf, uniqueUsername } from '../online-helpers';
import { openMenu, openTab } from '../nav';

// Online-Spiel: Beitritt, Server-Takt, zweites Fenster, nicht erreichbarer Server, Berichtsarchiv, Englisch.
// Jeder Test legt eigene Konten und Imperien an und läuft parallel (fullyParallel).

test('Online: zwei Spieler treten bei, sehen sich und spielen im Server-Takt', async ({ browser }) => {
  const alpha = await joinOnline(browser, 'Alpha', 'Terraner');
  await expect(alpha.getByRole('heading', { name: /Alpha · Terraner/ })).toBeVisible();
  // Kein manueller Tick im Online-Modus, stattdessen Countdown
  await expect(alpha.getByRole('button', { name: /Nächster Tick/ })).toHaveCount(0);
  await expect(alpha.getByLabel('Sekunden bis zum nächsten Tick')).toHaveText(/\d+ s/);
  await alpha.screenshot({ path: 'e2e-screenshots/40-online-uebersicht.png', fullPage: true });

  const beta = await joinOnline(browser, 'Beta', 'Nyxari');

  // Alpha sieht Beta als menschlichen Spieler – ohne dessen Ressourcen
  await openTab(alpha, 'Galaxie');
  const betaRow = alpha.getByRole('row', { name: /Beta/ });
  await expect(betaRow).toContainText('Spieler');
  await expect(betaRow).toContainText('Nyxari');
  await expect(betaRow).toContainText('Anfängerschutz');
  await alpha.screenshot({ path: 'e2e-screenshots/41-online-galaxie.png', fullPage: true });

  // Bauen: der Server bestätigt, Credits sinken
  const creditsBefore = await stat(alpha, 'Credits').textContent();
  await openTab(alpha, 'Quadranten');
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
  await openTab(alpha, 'Kommandozentrale');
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
  await openMenu(second);
  await second.getByRole('button', { name: 'Partie verlassen' }).click();
  await expect(second.locator('.resume')).toContainText('Gespeicherte Anmeldung');
  await expect(second.locator('.resume')).toContainText('Gamma');
  await second.screenshot({ path: 'e2e-screenshots/42-online-start.png', fullPage: true });
  await second.getByRole('button', { name: 'Fortsetzen' }).click();
  await expect(second.getByRole('heading', { name: /Gamma · Drakoniden/ })).toBeVisible();
});

test('Online: Server nicht erreichbar', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Online' }).click();
  await page.getByLabel('Benutzername').fill('Niemand');
  await page.getByLabel('Passwort').fill(E2E_PASSWORD);
  await page.getByLabel('Server').fill('ws://localhost:1');
  await page.locator('button[type="submit"]', { hasText: 'Anmelden' }).click();
  await expect(page.getByRole('alert')).toHaveText('Server nicht erreichbar');
});

test('Online: ältere Berichte aus dem Archiv des Servers laden (Phase 66)', async ({ browser }) => {
  const page = await joinOnline(browser, 'Archivar', 'Nyxari');
  await openTab(page, 'Berichte');
  await expect(page.getByText('Kampf- und Spionageberichte bewahrt der Server im Archiv auf')).toBeVisible();
  await page.getByRole('button', { name: 'Ältere Berichte laden' }).click();
  // Neues Imperium: nichts Älteres im Archiv
  await expect(page.getByRole('status').filter({ hasText: 'Keine älteren Kampf- und Spionageberichte im Archiv.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ältere Berichte laden' })).toHaveCount(0);
  // Im Filter „Wirtschaft“ gibt es kein Archiv
  await page.getByRole('button', { name: 'Wirtschaft' }).click();
  await expect(page.getByText('Keine älteren Kampf- und Spionageberichte im Archiv.')).toHaveCount(0);
  await page.context().close();
});

test('Online: auf Englisch spielen', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US' });
  const page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Online' }).click();
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await page.getByLabel('Username').fill(uniqueUsername('Delta'));
  await page.getByLabel('Password').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText(/^Logged in as /)).toBeVisible();
  await page.getByLabel('Name of your empire').fill('Delta');
  await page.getByText('Tech Collective', { exact: true }).click();
  await page.getByRole('button', { name: 'Found empire' }).click();
  await expect(page.getByText('● online')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Delta · Tech Collective/ })).toBeVisible();
  await expect(page.locator('.stat .label', { hasText: 'Next tick' })).toBeVisible();
  await openTab(page, 'Galaxy');
  await expect(page.getByRole('row').filter({ hasText: 'Terrans' }).first()).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/43-online-englisch.png', fullPage: true });
});

test('Online: schnelle Klicks gehen nacheinander an den Server, Ablehnung als Hinweis unten (Feedback #30)', async ({ browser }) => {
  const page = await joinOnline(browser, 'Klicker', 'Terraner');
  await openTab(page, 'Forschung');
  const buttons = [/^Waffentechnologie/, /^Verteidigungsgürtel/].map((name) => page.getByRole('row', { name }).getByRole('button', { name: 'Einreihen' }));
  // 14 Klicks, bevor der erste neue Stand ankommt (die Warteschlange fasst 10 Einträge)
  await page.evaluate(
    (handles) => {
      for (let i = 0; i < 14; i++) (handles[i % 2] as HTMLButtonElement).click();
    },
    await Promise.all(buttons.map((b) => b.elementHandle())),
  );
  const queue = page.getByRole('list', { name: 'Warteschlange: Forschung' });
  // Ein Tick dazwischen kann eine Forschung starten, mehr nicht
  await expect.poll(() => queue.getByRole('listitem').count()).toBeGreaterThanOrEqual(9);
  expect(await queue.getByRole('listitem').count()).toBeLessThanOrEqual(10);
  const toast = page.getByTestId('rejected-toast');
  await expect(toast).toHaveText(/Nicht ausgeführt: Die Warteschlange ist voll/);
  await expect(page.locator('.statusbar')).not.toContainText('Warteschlange ist voll');
  await toast.getByRole('button', { name: 'Hinweis schließen' }).click();
  await expect(toast).toHaveCount(0);
});

test('Online: Eine noch nicht eröffnete Welt zeigt ihren Termin (Phase 153)', async ({ page }) => {
  await routeWorlds(page, { vegaOpensAt: new Date(2027, 0, 10, 18, 0).getTime() });
  await page.goto('/');
  await page.getByRole('button', { name: 'Online' }).click();
  const vega = page.getByTestId('world-card').nth(0);
  await expect(vega).toContainText('öffnet am 10.1.2027, 18:00');
  await expect(vega).not.toContainText('Spieler');
  // Vorgewählt ist die erste geöffnete Welt (0.110.1), Vega lässt sich trotzdem wählen
  await expect(page.getByTestId('world-card').nth(1)).toHaveClass(/selected/);
  await expect(page.getByRole('heading', { name: 'Season-Übersicht: Prisma' })).toBeVisible();
  await expect(page.getByTestId('world-not-open')).toHaveCount(0);
  await vega.click();
  await expect(page.getByTestId('world-not-open')).toHaveText('Vega öffnet am 10.1.2027, 18:00. Bis dahin kannst du dort noch kein Imperium gründen.');
  await page.getByTestId('world-card').nth(1).click();
  await expect(page.getByTestId('world-not-open')).toHaveCount(0);
});

test('Online: Der Kopf bleibt am Desktop auch mit großen Werten flach (0.110.2)', async ({ page }) => {
  await routeWorlds(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Online' }).click();
  await registerOnline(page, { empire: 'Flachkopf' });
  await expect(page.getByRole('combobox', { name: 'Welt', exact: true })).toBeVisible();
  for (const width of [1400, 1337, 1260, 1200, 1100]) {
    await page.setViewportSize({ width, height: 900 });
    // Werte eines späten Spielstands einsetzen und im selben Schritt messen, bevor ein Tick sie überschreibt
    const measured = await page.evaluate(() => {
      const bar = document.querySelector('.statusbar')!;
      const resources = [...bar.querySelectorAll('.status-resources .stat')];
      const fill = (stat: Element, value: string, delta: string) => {
        stat.querySelector('.value')!.textContent = value;
        stat.querySelector('.delta')!.textContent = delta;
      };
      fill(resources[0]!, '16,3 M', '+479,1 k');
      fill(resources[1]!, '279,9 k', '+21.500');
      const nexium = resources[1]!.cloneNode(true) as Element;
      fill(nexium, '758', '+198');
      resources[1]!.after(nexium);
      fill(resources.at(-1)!, '3.138', '58 frei');
      const meta = bar.querySelectorAll('.status-meta > .stat .value');
      meta[0]!.textContent = '822';
      meta[1]!.textContent = '62.760 / 62.760';
      const tops = [...bar.querySelectorAll('.stat, .world-switch, .connection')].map((el) => {
        const r = el.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      return {
        spread: Math.max(...tops) - Math.min(...tops),
        head: document.querySelector('.app-head')!.getBoundingClientRect().height,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    await page.screenshot({ path: `e2e-screenshots/110-kopf-${width}.png`, clip: { x: 0, y: 0, width, height: 300 } });
    expect(measured.spread, `Werte in einer Zeile bei ${width} px`).toBeLessThan(12);
    expect(measured.head, `Höhe des Kopfs bei ${width} px`).toBeLessThanOrEqual(135);
    expect(measured.overflow).toBeLessThanOrEqual(0);
    await page.evaluate(() => document.querySelectorAll('.status-resources .stat')[2]!.remove());
  }
});

test('Online: Welt wählen, beitreten und die Welt wechseln (Phase 153)', async ({ page }) => {
  await routeWorlds(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Online' }).click();
  // Welten in der Reihenfolge des Servers; die erste ist vorgewählt und bestimmt die Adresse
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
  await expect(page.getByLabel('Server')).toHaveValue('ws://localhost:8788/w/vega');
  await expect(page.getByRole('heading', { name: 'Season-Übersicht: Vega' })).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/43-online-welten.png', fullPage: true });

  await registerOnline(page, { empire: 'Weltenbummler' });
  // Neben der Tick-Anzeige: Auswahl der Welten mit eigenem Imperium (beide Testwelten sind derselbe Server, also beide)
  const worldSelect = page.getByRole('combobox', { name: 'Welt', exact: true });
  await expect(worldSelect).toHaveValue('ws://localhost:8788/w/vega');
  await expect(worldSelect.locator('option')).toHaveText(['Welt: Vega', 'Welt: Prisma', 'Andere Welt wählen …']);
  await page.screenshot({ path: 'e2e-screenshots/43-online-welt-auswahl.png' });
  // Wechsel direkt mit derselben Anmeldung
  await worldSelect.selectOption({ label: 'Welt: Prisma' });
  await expect(page.getByText('● online')).toBeVisible();
  await expect(worldSelect).toHaveValue('ws://localhost:8788');
  // Letzte Option: zurück zur Weltauswahl, die Anmeldung bleibt
  await worldSelect.selectOption({ label: 'Andere Welt wählen …' });
  await expect(cards.nth(1)).toContainText('deine Welt');
  await expect(page.getByRole('button', { name: 'In Prisma fortsetzen' })).toBeVisible();
});
