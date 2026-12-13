import { readFileSync } from 'node:fs';
import { expect, test } from './test';
import type { Browser, Page } from '@playwright/test';
import { E2E_PASSWORD, registerOnline, routeHallOfFame, uniqueUsername } from './online-helpers';
import { group, openMenu, openTab, tab } from './nav';

// Jeder Test legt eigene Konten und Imperien an. Sonst liefe die ganze Datei (≈ 3 min) in einem Worker
// und bestimmte die Dauer des Chromium-Jobs in CI.
test.describe.configure({ mode: 'parallel' });

const stat = (page: Page, label: string) =>
  page.locator('.stat').filter({ has: page.locator('.label', { hasText: new RegExp('^' + label + '$') }) }).locator('.value');
const tickOf = async (page: Page) => Number((await stat(page, 'Tick').textContent())!.replace(/\./g, ''));

/** Neuer Browser-Kontext (eigener localStorage = eigener Spieler): Konto anlegen und Imperium gründen. */
async function joinOnline(browser: Browser, name: string, race: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Online' }).click();
  await expect(page.getByLabel('Server')).toHaveValue('ws://localhost:8788');
  await registerOnline(page, { empire: name, race });
  return page;
}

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

test('Online: Handel zwischen zwei Spielern über die Angebotsliste', async ({ browser }) => {
  const alpha = await joinOnline(browser, 'Handelshaus', 'Terraner');
  const beta = await joinOnline(browser, 'Erzhändler', 'Nyxari');
  const formOf = (page: Page) => page.locator('.panel', { has: page.getByRole('heading', { name: 'Handeln', exact: true }) });
  const de = (n: number) => n.toLocaleString('de-DE');

  // Alpha bietet zwischen dem höchsten Kaufgesuch und dem günstigsten Verkaufsangebot der übrigen Imperien:
  // So ist sein Kaufgesuch das höchste und wird nicht sofort von einem KI-Verkaufsangebot bedient
  // (die KI-Gegner des Testservers handeln nebenbei mit).
  await openTab(alpha, 'Markt');
  const cents = (text: string) => Math.round(Number(text.trim().replace(/\./g, '').replace(',', '.')) * 100);
  const band = await alpha.getByText(/^Erlaubte Preise:/).innerText();
  const [, minText, maxText] = band.match(/([\d.,]+) bis ([\d.,]+)/)!;
  const bestOf = async (side: 'buy' | 'sell') => {
    const table = alpha.getByTestId(`book-${side}`);
    if ((await table.count()) === 0) return null;
    return cents(await table.locator('tbody tr').first().locator('td').first().innerText());
  };
  const above = (await bestOf('buy')) ?? cents(minText!);
  const below = (await bestOf('sell')) ?? cents(maxText!) + 1;
  expect(below - above, 'Lücke zwischen Kaufgesuchen und Verkaufsangeboten').toBeGreaterThanOrEqual(2);
  const priceCents = Math.floor((above + below) / 2);
  const price = (priceCents / 100).toFixed(2).replace('.', ',');
  const alphaForm = formOf(alpha);
  await alphaForm.getByLabel('Menge Titanium', { exact: true }).fill('200');
  await alphaForm.getByLabel('Höchstpreis je Titanium').fill(price);
  await alphaForm.locator('.action').getByRole('button', { name: 'Kaufen', exact: true }).click();
  await expect(alpha.getByTestId('own-orders')).toContainText(price);

  // Beta übernimmt das Kaufgesuch aus der Liste und verkauft
  await openTab(beta, 'Markt');
  await beta.getByTestId('book-buy').getByRole('button', { name: `Kaufgesuche zu ${price} übernehmen` }).click();
  const betaForm = formOf(beta);
  await expect(betaForm.getByRole('button', { name: 'Verkaufen', exact: true }).first()).toHaveAttribute('aria-pressed', 'true');
  await expect(betaForm.getByLabel('Menge Titanium', { exact: true })).toHaveValue('200');
  await beta.screenshot({ path: 'e2e-screenshots/47-online-markt.png', fullPage: true });
  await betaForm.locator('.action').getByRole('button', { name: 'Verkaufen', exact: true }).click();

  const credits = 2 * priceCents; // 200 Titanium × Preis
  const fee = Math.ceil(credits * 0.02);
  await openTab(beta, 'Berichte');
  await expect(beta.getByText(`200 Titanium für ${de(credits)} Credits verkauft (abzgl. ${de(fee)} Gebühr)`)).toBeVisible();

  // Alpha: Angebot erfüllt; der Bericht kommt zum Tickende
  await expect(alpha.getByText('Du hast keine offenen Angebote.')).toBeVisible();
  await openTab(alpha, 'Berichte');
  await expect(alpha.locator('main').getByText(`Kaufgesuch zu ${price}: 200 Titanium gekauft für ${de(credits)} Credits, vollständig erfüllt`)).toBeVisible({ timeout: 15_000 });
});

test('Online: Chat zwischen zwei Spielern, ungelesen, Verlauf nach Neuladen', async ({ browser }) => {
  const alpha = await joinOnline(browser, 'Funkturm', 'Terraner');
  const beta = await joinOnline(browser, 'Nachtwache', 'Drakoniden');

  // Alpha schreibt; HTML bleibt Text
  await openTab(alpha, 'Chat');
  await expect(alpha.getByRole('tab', { name: 'Allgemein' })).toHaveAttribute('aria-selected', 'true');
  const alphaLog = alpha.getByRole('log', { name: 'Chatnachrichten' });
  await alpha.getByLabel('Nachricht', { exact: true }).fill('Hallo <b>Nachtwache</b>!');
  await expect(alpha.getByText('24/300')).toBeVisible();
  await alpha.getByLabel('Nachricht', { exact: true }).press('Enter');
  await expect(alphaLog.getByRole('listitem').last()).toContainText('Hallo <b>Nachtwache</b>!');
  await expect(alphaLog.getByRole('listitem').last()).toContainText('Funkturm (du)');
  // Trennlinie mit dem Tag vor der ersten Nachricht (0.63.2)
  await expect(alphaLog.getByRole('separator', { name: 'Heute' })).toHaveCount(1);
  await expect(alpha.getByLabel('Nachricht', { exact: true })).toHaveValue('');

  // Beta sieht den Zähler an der Gruppe und am Reiter, nach dem Öffnen ist er weg
  const betaTab = tab(beta, 'Chat');
  await expect(group(beta, 'Gemeinschaft').locator('.badge')).toHaveText(/^\d+$/);
  await group(beta, 'Gemeinschaft').click();
  await expect(betaTab.locator('.badge')).toHaveText(/^\d+$/);
  await betaTab.click();
  const betaLog = beta.getByRole('log', { name: 'Chatnachrichten' });
  await expect(betaLog).toContainText('Hallo <b>Nachtwache</b>!');
  await expect(betaTab.locator('.badge')).toHaveCount(0);
  await beta.getByLabel('Nachricht', { exact: true }).fill('Grüße zurück');
  await beta.getByRole('button', { name: 'Senden' }).click();
  await expect(alphaLog.getByRole('listitem').last()).toContainText('Grüße zurück');

  // Emojis: Textsmileys erscheinen als Emoji, der Knopf fügt Emojis an der Schreibmarke ein
  const betaInput = beta.getByLabel('Nachricht', { exact: true });
  await betaInput.fill('Bis später :) <3');
  await betaInput.press('Enter');
  await expect(alphaLog.getByRole('listitem').last()).toContainText('Bis später 🙂 ❤️');
  await alpha.getByRole('button', { name: 'Emoji einfügen' }).click();
  const emojis = alpha.getByRole('group', { name: 'Emojis' });
  await alpha.getByLabel('Nachricht', { exact: true }).fill('Auf in den Kampf ');
  await emojis.getByRole('button', { name: '🚀' }).click();
  await emojis.getByRole('button', { name: '⚔️' }).click();
  await expect(alpha.getByLabel('Nachricht', { exact: true })).toHaveValue('Auf in den Kampf 🚀⚔️');
  await expect(alpha.getByLabel('Nachricht', { exact: true })).toBeFocused();
  await alpha.screenshot({ path: 'e2e-screenshots/44-online-chat.png', fullPage: true });
  await alpha.getByLabel('Nachricht', { exact: true }).press('Enter');
  await expect(betaLog.getByRole('listitem').last()).toContainText('Auf in den Kampf 🚀⚔️');

  // Direktnachricht, während Beta den Chat offen hat: kein Hinweis nötig
  await alpha.getByLabel('Nachricht', { exact: true }).fill('/msg Nachtwache Schon bekannt');
  await alpha.getByLabel('Nachricht', { exact: true }).press('Enter');
  await expect(beta.getByRole('tab', { name: /^@Funkturm/ }).locator('.badge')).toHaveText('1');

  // Neuladen: Verlauf kommt vom Server, ohne ihn als neue Nachrichten zu melden (0.67.1)
  const chatToast = beta.getByRole('status', { name: 'Hinweise' }).locator('.toast', { hasText: 'Zum Chat' });
  await openTab(beta, 'Kommandozentrale');
  // Über das Internet kommt der Verlauf oft spürbar nach der Sicht: hier künstlich verzögert
  let historyDelivered = false;
  await beta.routeWebSocket(/:8788/, (ws) => {
    const server = ws.connectToServer();
    server.onMessage((data) => {
      if (typeof data === 'string' && data.includes('"CHAT_HISTORY"')) {
        setTimeout(() => {
          ws.send(data);
          historyDelivered = true;
        }, 300);
      } else ws.send(data);
    });
  });
  await beta.reload();
  await expect(beta.getByText('● online')).toBeVisible();
  await expect.poll(() => historyDelivered).toBe(true);
  await beta.waitForTimeout(300);
  await expect(chatToast).toHaveCount(0);
  // Eine wirklich neue Direktnachricht meldet sich weiterhin
  await alpha.getByLabel('Nachricht', { exact: true }).fill('/msg Nachtwache Wirklich neu');
  await alpha.getByLabel('Nachricht', { exact: true }).press('Enter');
  await expect(chatToast).toContainText('Wirklich neu');
  // Während Beta weg ist, kommt eine Direktnachricht: Nach der Rückkehr meldet sich genau diese
  await beta.goto('about:blank');
  // Alpha hat sein Chat-Kontingent (4 kurz hintereinander, dann 1 je 5 s) aufgebraucht
  await alpha.waitForTimeout(5_000);
  await alpha.getByLabel('Nachricht', { exact: true }).fill('/msg Nachtwache Waehrend du weg warst');
  await alpha.getByLabel('Nachricht', { exact: true }).press('Enter');
  await alpha.getByRole('tab', { name: /^@Nachtwache/ }).click();
  await expect(alpha.getByRole('log', { name: 'Chatnachrichten' })).toContainText('Waehrend du weg warst');
  historyDelivered = false;
  await beta.goto('/');
  await expect(beta.getByText('● online')).toBeVisible();
  await expect.poll(() => historyDelivered).toBe(true);
  await expect(chatToast).toContainText('Funkturm: Waehrend du weg warst');
  await expect(chatToast).not.toContainText('neue Nachrichten');
  // Der Hinweis führt direkt in das Gespräch, aus dem die Nachricht kam (0.67.1)
  await chatToast.getByRole('button', { name: 'Zum Chat' }).click();
  await expect(beta).toHaveURL(/#chat\/dm%3A/);
  await expect(beta.getByRole('tab', { name: /^@Funkturm/ })).toHaveAttribute('aria-selected', 'true');
  await expect(beta.getByRole('log', { name: 'Chatnachrichten' })).toContainText('Waehrend du weg warst');
  // Präparierte Adressen öffnen keine fremden Räume oder Gespräche und täuschen keine Gesprächspartner vor
  const ids = decodeURIComponent(new URL(beta.url()).hash).replace('#chat/dm:', '').split(':');
  for (const hash of ['room:geheim', 'dm:empire-98:empire-99', ...ids.map((id) => ['Spielleitung', id].sort().join(':')).map((c) => `dm:${c}`)]) {
    await beta.goto('about:blank');
    await beta.goto(`/#chat/${encodeURIComponent(hash)}`);
    await expect(beta.getByText('● online')).toBeVisible();
    await expect(beta.getByRole('tab', { name: 'Allgemein' })).toHaveAttribute('aria-selected', 'true');
    await expect(beta.getByRole('tab', { name: /geheim|empire-9|Spielleitung/ })).toHaveCount(0);
  }
  await beta.getByRole('tab', { name: 'Allgemein' }).click();
  await expect(beta.getByRole('log', { name: 'Chatnachrichten' })).toContainText('Hallo <b>Nachtwache</b>!');
});

test('Online: Beitritt mit eigenem Wappen, sichtbar für andere und im Chat (Phase 67)', async ({ browser }) => {
  const strip = (html: string) => html.replace(/id="[^"]*"|url\(#[^)]*\)/g, '');
  const context = await browser.newContext();
  const alpha = await context.newPage();
  await alpha.goto('/');
  let chosen = '';
  await registerOnline(alpha, {
    empire: 'Wappenträger',
    race: 'Terraner',
    beforeFound: async (page) => {
      const editor = page.getByRole('group', { name: 'Wappen' });
      await editor.getByRole('button', { name: 'Raute', exact: true }).click();
      await editor.getByRole('button', { name: 'Ring', exact: true }).click();
      await editor.getByRole('button', { name: 'Krone', exact: true }).click();
      await editor.getByRole('button', { name: 'Feldfarbe: Marineblau' }).click();
      await editor.getByRole('button', { name: 'Musterfarbe: Gold' }).click();
      await editor.getByRole('button', { name: 'Symbolfarbe: Weiß' }).click();
      chosen = strip(await editor.getByRole('img', { name: 'Wappen' }).innerHTML());
    },
  });
  // Eigene Rangliste zeigt das gewählte Wappen
  await openTab(alpha, 'Rangliste');
  expect(strip(await alpha.locator('tr[aria-current="true"] svg.emblem').innerHTML())).toBe(chosen);

  // Ein zweiter Spieler sieht dasselbe Wappen in der Galaxie
  const beta = await joinOnline(browser, 'Zuschauer', 'Nyxari');
  await openTab(beta, 'Galaxie');
  const row = beta.getByRole('row', { name: /Wappenträger/ });
  expect(strip(await row.locator('svg.emblem').first().innerHTML())).toBe(chosen);

  // Chat: Wappen vor dem Namen
  await openTab(alpha, 'Chat');
  await alpha.getByLabel('Nachricht', { exact: true }).fill('Seht mein Wappen');
  await alpha.getByLabel('Nachricht', { exact: true }).press('Enter');
  await openTab(beta, 'Chat');
  const message = beta.getByRole('log', { name: 'Chatnachrichten' }).getByRole('listitem').filter({ hasText: 'Seht mein Wappen' });
  await expect(message.locator('svg.emblem')).toHaveCount(1);
  // Feedback #24: auch im Chat vollständig, mit Muster (wie in Rangliste und Galaxie)
  expect(strip(await message.locator('svg.emblem').innerHTML())).toBe(chosen);
});

test('Online: Allianz gründen, einladen, beitreten, Allianz-Chat und Schutz (Phase 91)', async ({ browser }) => {
  // Kürzel und Name je Lauf neu: Allianzen bleiben auf dem Testserver bestehen (auch bei Wiederholungen)
  const tag = `A${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const allianceName = `Bund ${tag}`;
  const alpha = await joinOnline(browser, `Gründer ${tag}`, 'Terraner');
  const beta = await joinOnline(browser, `Gast ${tag}`, 'Drakoniden');

  await openTab(alpha, 'Allianz');
  await expect(alpha.getByRole('heading', { name: 'Allianz gründen' })).toBeVisible();
  await alpha.getByLabel('Name', { exact: true }).fill(allianceName);
  await alpha.getByLabel('Kürzel').fill('x');
  await expect(alpha.getByText('Kürzel: 2 bis 5 Buchstaben oder Ziffern')).toBeVisible();
  await alpha.getByLabel('Kürzel').fill(tag);
  await alpha.getByRole('button', { name: 'Gründen' }).click();
  await expect(alpha.getByRole('heading', { name: `${allianceName} [${tag}]` })).toBeVisible();

  // Einladen: Beta steht in der Auswahl
  await alpha.getByLabel('Spieler').selectOption({ label: `Gast ${tag}` });
  await alpha.getByRole('button', { name: 'Einladen', exact: true }).click();
  await expect(alpha.locator('.alliance-open-invites')).toContainText(`Gast ${tag}`);

  await openTab(beta, 'Allianz');
  const invitation = beta.locator('.alliance-invitations li').filter({ hasText: `${allianceName} [${tag}]` });
  await expect(invitation).toBeVisible();
  await beta.screenshot({ path: 'e2e-screenshots/45-online-allianz-einladung.png', fullPage: true });
  await invitation.getByRole('button', { name: 'Annehmen' }).click();
  await expect(beta.getByRole('heading', { name: `${allianceName} [${tag}]` })).toBeVisible();
  await expect(beta.locator('table.alliance-members')).toContainText(`Gründer ${tag}`);
  await expect(beta.getByText('Einladen und Entfernen darf nur der Gründer.')).toBeVisible();
  await expect(alpha.locator('table.alliance-members tbody tr')).toHaveCount(2);
  await alpha.screenshot({ path: 'e2e-screenshots/46-online-allianz.png', fullPage: true });

  // Kürzel in der Rangliste, Verbündete sind in der Galaxie nicht erreichbar
  await openTab(alpha, 'Rangliste');
  await expect(alpha.getByRole('row', { name: new RegExp(`Gast ${tag}`) })).toContainText(`[${tag}]`);
  await openTab(alpha, 'Galaxie');
  await expect(alpha.getByRole('row', { name: new RegExp(`Gast ${tag}`) })).toContainText('Ziel ist in deiner Allianz');

  // Allianz-Chat: Beta kommt über den Knopf hin, Alpha liest mit
  await beta.getByRole('button', { name: 'Zum Allianz-Chat' }).click();
  await expect(beta.getByRole('tab', { name: `[${tag}]` })).toHaveAttribute('aria-selected', 'true');
  await beta.getByLabel('Nachricht', { exact: true }).fill('Nur für die Allianz');
  await beta.getByLabel('Nachricht', { exact: true }).press('Enter');
  await openTab(alpha, 'Chat');
  await alpha.getByRole('tab', { name: new RegExp(`^\\[${tag}\\]`) }).click();
  await expect(alpha.getByRole('log', { name: 'Chatnachrichten' })).toContainText('Nur für die Allianz');

  // Beta verlässt die Allianz: Alpha ist wieder allein, der Allianz-Reiter verschwindet bei Beta
  await openTab(beta, 'Allianz');
  await beta.getByRole('button', { name: 'Allianz verlassen' }).click();
  await beta.getByRole('button', { name: 'Ja, verlassen' }).click();
  await expect(beta.getByRole('heading', { name: 'Allianz gründen' })).toBeVisible();
  await openTab(alpha, 'Allianz');
  await expect(alpha.locator('table.alliance-members tbody tr')).toHaveCount(1);
  await openTab(beta, 'Chat');
  await expect(beta.getByRole('tab', { name: `[${tag}]` })).toHaveCount(0);
});

test('Online: Chaträume, Direktnachrichten, Blockieren und Melden', async ({ browser }) => {
  const alpha = await joinOnline(browser, 'Raumfahrer', 'Terraner');
  const beta = await joinOnline(browser, 'Sternwind', 'Drakoniden');
  const gamma = await joinOnline(browser, 'Zaungast', 'Nyxari');
  for (const page of [alpha, beta, gamma]) await openTab(page, 'Chat');
  const input = (page: Page) => page.getByLabel('Nachricht', { exact: true });
  const log = (page: Page) => page.getByRole('log', { name: 'Chatnachrichten' });
  // Beim Öffnen des Chats steht der Cursor im Nachrichtenfeld (Maus/Touchpad)
  await expect(input(alpha)).toBeFocused();

  // Hilfe und unbekannte Befehle
  await input(alpha).fill('/help');
  await input(alpha).press('Enter');
  await expect(alpha.getByRole('heading', { name: 'Chat-Befehle' })).toBeVisible();
  await expect(alpha.getByText('/create <raum>')).toBeVisible();
  await input(alpha).fill('/tanzen');
  await input(alpha).press('Enter');
  await expect(alpha.getByRole('alert')).toHaveText('Unbekannter Befehl /tanzen. /help zeigt alle Befehle.');
  await expect(input(alpha)).toHaveValue('/tanzen');

  // Raum anlegen: Reiter erscheint erst jetzt, nur Mitglieder lesen mit
  await input(alpha).fill('/create #Allianz');
  await input(alpha).press('Enter');
  await expect(alpha.getByRole('status').filter({ hasText: 'Raum #Allianz angelegt.' })).toBeVisible();
  await expect(alpha.getByRole('tab', { name: '#Allianz' })).toHaveAttribute('aria-selected', 'true');
  await expect(beta.getByRole('tab', { name: '#Allianz' })).toHaveCount(0);
  await input(alpha).fill('Nur für Verbündete');
  await input(alpha).press('Enter');
  await expect(log(alpha)).toContainText('Nur für Verbündete');

  await input(beta).fill('/create allianz');
  await input(beta).press('Enter');
  await expect(beta.getByRole('alert')).toHaveText('Einen Raum mit diesem Namen gibt es schon – tritt ihm mit /join bei');
  await input(beta).fill('/join allianz');
  await input(beta).press('Enter');
  await expect(beta.getByRole('tab', { name: '#Allianz' })).toHaveAttribute('aria-selected', 'true');
  await expect(log(beta)).toContainText('Nur für Verbündete');
  await expect(alpha.getByText(/Raum #Allianz · 2 Mitglied\(er\)/)).toBeVisible();
  await input(beta).fill('Bin dabei');
  await input(beta).press('Enter');
  await expect(log(alpha)).toContainText('Bin dabei');
  await expect(gamma.getByRole('tab', { name: '#Allianz' })).toHaveCount(0);
  await alpha.screenshot({ path: 'e2e-screenshots/47-chat-raum.png', fullPage: true });

  // Direktnachricht per Namensmenü: eigener Reiter bei beiden
  await alpha.getByRole('tab', { name: 'Allgemein' }).click();
  await input(gamma).fill('Hallo zusammen');
  await input(gamma).press('Enter');
  await log(alpha).getByRole('button', { name: 'Zaungast' }).last().click();
  await alpha.getByRole('group', { name: 'Aktionen für Zaungast' }).getByRole('button', { name: 'Direktnachricht' }).click();
  await expect(alpha.getByRole('tab', { name: '@Zaungast' })).toHaveAttribute('aria-selected', 'true');
  await input(alpha).fill('Unter uns');
  await input(alpha).press('Enter');
  await expect(log(alpha)).toContainText('Unter uns');
  const gammaDm = gamma.getByRole('tab', { name: /^@Raumfahrer/ });
  await expect(gammaDm.locator('.badge')).toHaveText('1');
  await gammaDm.click();
  await expect(log(gamma)).toContainText('Unter uns');
  await expect(beta.getByRole('tab', { name: /^@/ })).toHaveCount(0);
  // Auch per Befehl, mit eindeutigem Namensanfang
  await input(gamma).fill('/msg raum Antwort per Befehl');
  await input(gamma).press('Enter');
  await expect(log(alpha)).toContainText('Antwort per Befehl');
  await gamma.screenshot({ path: 'e2e-screenshots/48-chat-direkt.png', fullPage: true });

  // Alpha blockiert Zaungast: Nachrichten weg, Direktnachrichten neutral abgelehnt
  await alpha.getByRole('tab', { name: 'Allgemein' }).click();
  await log(alpha).getByRole('button', { name: 'Zaungast' }).last().click();
  await alpha.getByRole('group', { name: 'Aktionen für Zaungast' }).getByRole('button', { name: 'Blockieren' }).click();
  await expect(alpha.getByRole('status').filter({ hasText: 'Zaungast ist blockiert.' })).toBeVisible();
  // Ohne andere Nachrichten in „Allgemein“ (Test allein gestartet) fehlt das Protokoll ganz: nach Einträgen fragen
  await expect(alpha.getByRole('listitem').filter({ hasText: 'Hallo zusammen' })).toHaveCount(0);
  const blockedPanel = alpha.locator('.panel').filter({ has: alpha.getByRole('heading', { name: 'Blockiert' }) });
  await expect(blockedPanel).toContainText('Zaungast');
  await input(gamma).fill('Hörst du mich?');
  await input(gamma).press('Enter');
  // Der Grund steht am Chat (nicht in der Statusleiste), der Text kommt zurück ins Eingabefeld
  const refused = gamma.getByText('Dieser Spieler nimmt keine Direktnachrichten von dir an');
  await expect(refused).toHaveCount(1);
  await expect(gamma.locator('main').getByRole('alert').filter({ hasText: 'keine Direktnachrichten' })).toBeVisible();
  await expect(gamma.locator('.statusbar')).not.toContainText('keine Direktnachrichten');
  await expect(input(gamma)).toHaveValue('Hörst du mich?');
  await input(gamma).fill('');

  // Melden über das Formular
  await log(beta).getByRole('button', { name: 'Raumfahrer' }).first().click();
  await beta.getByRole('group', { name: 'Aktionen für Raumfahrer' }).getByRole('button', { name: 'Melden' }).click();
  const report = beta.locator('.panel').filter({ has: beta.getByRole('heading', { name: 'Raumfahrer melden' }) });
  await expect(report.getByRole('button', { name: 'Meldung abschicken' })).toBeDisabled();
  await report.getByLabel('Grund').fill('Nur ein Test');
  await beta.screenshot({ path: 'e2e-screenshots/49-chat-melden.png', fullPage: true });
  await report.getByRole('button', { name: 'Meldung abschicken' }).click();
  await expect(beta.getByRole('status').filter({ hasText: 'Die Meldung über Raumfahrer ist abgeschickt. Danke!' })).toBeVisible();

  // Freigeben bringt die Nachrichten zurück; Raum verlassen entfernt den Reiter
  await blockedPanel.getByRole('button', { name: 'Aufheben' }).click();
  await expect(log(alpha)).toContainText('Hallo zusammen');
  await beta.getByRole('tab', { name: '#Allianz' }).click();
  await beta.getByRole('button', { name: 'Raum verlassen' }).click();
  await expect(beta.getByRole('tab', { name: '#Allianz' })).toHaveCount(0);
  await alpha.getByRole('tab', { name: '#Allianz' }).click();
  await expect(alpha.getByText(/Raum #Allianz · 1 Mitglied\(er\)/)).toBeVisible();
  for (const page of [alpha, beta, gamma]) await page.context().close();
});

test('Online: ältere Chatnachrichten nachladen (Phase 108)', async ({ browser }) => {
  const alpha = await joinOnline(browser, 'Chronist', 'Terraner');
  await openTab(alpha, 'Chat');
  const input = (page: Page) => page.getByLabel('Nachricht', { exact: true });
  const room = `archiv${Date.now() % 100_000}`;
  await input(alpha).fill(`/create #${room}`);
  await input(alpha).press('Enter');
  await expect(alpha.getByRole('tab', { name: `#${room}` })).toHaveAttribute('aria-selected', 'true');
  // Raum anlegen und drei Nachrichten passen in den Burst der Chat-Ratenbegrenzung (4)
  for (const n of [1, 2, 3]) {
    await input(alpha).fill(`Eintrag ${n}`);
    await input(alpha).press('Enter');
    await expect(alpha.getByRole('log', { name: 'Chatnachrichten' })).toContainText(`Eintrag ${n}`);
  }

  // Beta bekommt beim Betreten nur die letzte Nachricht (wie bei einem langen Verlauf über der Grenze des Servers);
  // die älteren holt der Knopf vom echten Server
  const context = await browser.newContext();
  const beta = await context.newPage();
  await beta.routeWebSocket(/:8788/, (ws) => {
    const server = ws.connectToServer();
    server.onMessage((data) => {
      if (typeof data === 'string' && data.includes('"CHAT_HISTORY"') && data.includes(`"room:${room}"`)) {
        const msg = JSON.parse(data) as { messages: unknown[] };
        ws.send(JSON.stringify({ ...msg, messages: msg.messages.slice(-1) }));
      } else ws.send(data);
    });
  });
  await beta.goto('/');
  await beta.getByRole('button', { name: 'Online' }).click();
  await registerOnline(beta, { empire: 'Spaetleser', race: 'Nyxari' });
  await openTab(beta, 'Chat');
  await input(beta).fill(`/join #${room}`);
  await input(beta).press('Enter');
  const log = beta.getByRole('log', { name: 'Chatnachrichten' });
  await expect(log).toContainText('Eintrag 3');
  await expect(log).not.toContainText('Eintrag 1');
  await beta.getByRole('button', { name: 'Ältere Nachrichten laden' }).click();
  await expect(log.locator('.chat-text')).toHaveText(['Eintrag 1', 'Eintrag 2', 'Eintrag 3']);
  await expect(beta.getByText('Anfang des Verlaufs')).toBeVisible();
  await expect(beta.getByRole('button', { name: 'Ältere Nachrichten laden' })).toHaveCount(0);
  await beta.screenshot({ path: 'e2e-screenshots/49b-chat-aeltere.png', fullPage: true });
});

test('Konten: Anmelden auf einem zweiten Gerät, Abmelden, falsches Passwort', async ({ browser }) => {
  const first = await (await browser.newContext()).newPage();
  await first.goto('/');
  const username = await registerOnline(first, { empire: 'Wanderer', race: 'Nyxari' });
  await first.screenshot({ path: 'e2e-screenshots/45-konto-registriert.png', fullPage: true });

  // Anderes Gerät (eigener localStorage): falsches Passwort, dann richtig – gleiches Imperium
  const second = await (await browser.newContext()).newPage();
  await second.goto('/');
  await second.getByRole('button', { name: 'Online' }).click();
  await second.getByLabel('Benutzername').fill(username.toUpperCase());
  await second.getByLabel('Passwort').fill('falsches-passwort');
  await second.locator('button[type="submit"]', { hasText: 'Anmelden' }).click();
  await expect(second.getByRole('alert')).toHaveText('Benutzername oder Passwort falsch');
  await expect(second.getByLabel('Passwort')).toHaveValue('');
  await second.screenshot({ path: 'e2e-screenshots/46-konto-anmelden-fehler.png', fullPage: true });
  await second.getByLabel('Passwort').fill(E2E_PASSWORD);
  await second.locator('button[type="submit"]', { hasText: 'Anmelden' }).click();
  await expect(second.getByText('● online')).toBeVisible();
  await expect(second.getByRole('heading', { name: /Wanderer · Nyxari/ })).toBeVisible();
  // Das erste Gerät wird abgemeldet (anderes Fenster)
  await expect(first.getByRole('alert')).toHaveText('Dein Imperium wurde in einem anderen Fenster geöffnet');

  // Neuladen setzt mit der Sitzung fort, ohne Passwort
  await second.reload();
  await expect(second.getByRole('heading', { name: /Wanderer · Nyxari/ })).toBeVisible();

  // Abmelden: zurück zum Anmeldeformular, kein automatisches Fortsetzen mehr
  await openMenu(second);
  await second.getByRole('button', { name: 'Abmelden' }).click();
  await expect(second.locator('button[type="submit"]', { hasText: 'Anmelden' })).toBeVisible();
  await expect(second.getByText('Gespeicherte Anmeldung')).toHaveCount(0);
  await second.reload();
  await expect(second.getByRole('button', { name: 'Spiel starten' })).toBeVisible();
  await expect(second.getByText('● online')).toHaveCount(0);
  await second.getByRole('button', { name: 'Online', exact: true }).click();
  await expect(second.getByText('Gespeicherte Anmeldung')).toHaveCount(0);
});

test('Konten: vergebener Name und zu kurzes Passwort', async ({ page }) => {
  await page.goto('/');
  const username = await registerOnline(page, { empire: 'Erstbesitz' });
  const other = await (await page.context().browser()!.newContext()).newPage();
  await other.goto('/');
  await other.getByRole('button', { name: 'Online' }).click();
  await other.getByRole('button', { name: 'Registrieren', exact: true }).click();
  await other.getByLabel('Benutzername').fill(username.toLowerCase());
  await other.getByLabel('Passwort').fill('kurz');
  await other.getByRole('button', { name: 'Konto anlegen' }).click();
  await expect(other.getByRole('alert')).toContainText('Passwort');
  await other.getByLabel('Passwort').fill(E2E_PASSWORD);
  await other.getByRole('button', { name: 'Konto anlegen' }).click();
  await expect(other.getByRole('alert')).toContainText('vergeben');
});

test('Konten: Passwort ändern, Daten herunterladen, Konto löschen', async ({ browser }) => {
  const first = await (await browser.newContext()).newPage();
  await first.goto('/');
  const username = await registerOnline(first, { empire: 'Kontoreich', race: 'Terraner' });

  // Zweites Gerät meldet sich an; das erste behält seine (alte) Sitzung im Browser
  const second = await (await browser.newContext({ acceptDownloads: true })).newPage();
  await second.goto('/');
  await second.getByRole('button', { name: 'Online' }).click();
  await second.getByLabel('Benutzername').fill(username);
  await second.getByLabel('Passwort').fill(E2E_PASSWORD);
  await second.locator('button[type="submit"]', { hasText: 'Anmelden' }).click();
  await expect(second.getByText('● online')).toBeVisible();

  await openTab(second, 'Konto');
  await expect(second).toHaveURL(/#account$/);
  await expect(second.getByText(`Angemeldet als ${username}.`)).toBeVisible();
  await second.screenshot({ path: 'e2e-screenshots/48-konto.png', fullPage: true });

  // Passwort ändern: erst falsch, dann richtig
  const passwordForm = second.getByRole('form', { name: 'Passwort ändern' });
  const change = async (current: string, next: string) => {
    await passwordForm.getByLabel('Aktuelles Passwort').fill(current);
    await passwordForm.getByLabel('Neues Passwort', { exact: true }).fill(next);
    await passwordForm.getByLabel('Neues Passwort wiederholen').fill(next);
    await passwordForm.getByRole('button', { name: 'Passwort ändern' }).click();
  };
  await change('falsch-123', 'neues-pw-1');
  await expect(passwordForm.getByRole('alert')).toHaveText('Benutzername oder Passwort falsch');
  await change(E2E_PASSWORD, 'neues-pw-1');
  await expect(passwordForm.getByRole('status')).toHaveText('Passwort geändert. Andere Geräte sind abgemeldet.');
  await expect(passwordForm.getByLabel('Aktuelles Passwort')).toHaveValue('');

  // Die Sitzung des ersten Geräts gilt nicht mehr
  await first.reload();
  await expect(first.getByRole('alert')).toHaveText('Deine Anmeldung ist abgelaufen – bitte melde dich neu an');

  // Datenexport als JSON-Datei
  const downloading = second.waitForEvent('download');
  await second.getByRole('button', { name: 'Daten herunterladen' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(new RegExp(`^quadrant-reign-${username}-\\d{4}-\\d{2}-\\d{2}\\.json$`));
  const data = JSON.parse(readFileSync((await download.path())!, 'utf8')) as { format: number; account: { username: string }; empire: { self: { name: string } }; reports: unknown[] };
  expect(data.format).toBe(4);
  expect(Array.isArray(data.reports)).toBe(true);
  expect(data.account.username).toBe(username);
  expect(data.empire.self.name).toBe('Kontoreich');

  // Konto löschen mit Rückfrage
  const deleteForm = second.getByRole('form', { name: 'Konto löschen' });
  await deleteForm.getByLabel('Aktuelles Passwort').fill('neues-pw-1');
  await deleteForm.getByRole('button', { name: 'Konto löschen …' }).click();
  await expect(deleteForm.getByRole('alert')).toContainText('Wirklich löschen?');
  await second.screenshot({ path: 'e2e-screenshots/49-konto-loeschen.png', fullPage: true });
  await deleteForm.getByRole('button', { name: 'Endgültig löschen' }).click();
  await expect(second.getByRole('alert')).toHaveText('Das Konto wurde gelöscht. Hatte es ein Imperium, spielt es jetzt die KI weiter.');
  await expect(second).not.toHaveURL(/#account/);
  await expect(second.getByText('Gespeicherte Anmeldung')).toHaveCount(0);

  // Anmelden geht nicht mehr
  await second.getByLabel('Benutzername').fill(username);
  await second.getByLabel('Passwort').fill('neues-pw-1');
  await second.locator('button[type="submit"]', { hasText: 'Anmelden' }).click();
  await expect(second.getByRole('alert')).toHaveText('Benutzername oder Passwort falsch');
});


test('Konto ohne Imperium löschen: auf dem Bildschirm „Imperium gründen“ (Phase 112)', async ({ page }) => {
  await page.goto('/');
  const username = uniqueUsername('Ohnereich');
  await page.getByRole('button', { name: 'Online', exact: true }).click();
  await page.getByRole('button', { name: 'Registrieren', exact: true }).click();
  await page.getByLabel('Benutzername').fill(username);
  await page.getByLabel('Passwort').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Konto anlegen', exact: true }).click();
  await expect(page.getByText(`Angemeldet als ${username}`)).toBeVisible();

  await page.getByText('Konto löschen', { exact: true }).click();
  const deleteForm = page.getByRole('form', { name: 'Konto löschen' });
  await expect(deleteForm).toContainText('Löscht dein Konto und alle Anmeldungen. Das lässt sich nicht rückgängig machen.');
  await deleteForm.getByLabel('Aktuelles Passwort').fill(E2E_PASSWORD);
  await deleteForm.getByRole('button', { name: 'Konto löschen …' }).click();
  await expect(deleteForm.getByRole('alert')).toHaveText('Wirklich löschen? Das Konto ist dann endgültig weg.');
  await page.screenshot({ path: 'e2e-screenshots/112-konto-ohne-imperium-loeschen.png', fullPage: true });
  await deleteForm.getByRole('button', { name: 'Endgültig löschen' }).click();
  await expect(page.getByRole('alert')).toHaveText('Das Konto wurde gelöscht. Hatte es ein Imperium, spielt es jetzt die KI weiter.');

  await expect(page.getByText(`Angemeldet als ${username}`)).toHaveCount(0);
});
