import { expect, test } from '../test';
import type { Page } from '@playwright/test';
import { joinOnline, registerOnline } from '../online-helpers';
import { openTab } from '../nav';

// Online-Spiel: Handel zwischen Spielern, eigenes Wappen beim Beitritt, Allianzen.
// Jeder Test legt eigene Konten und Imperien an und läuft parallel (fullyParallel).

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

  // Geteilte Aufklärung (Phase 124): Filter „Allianz“ in den Berichten
  await openTab(alpha, 'Berichte');
  await alpha.getByRole('button', { name: 'Allianz' }).click();
  await expect(alpha.getByText('Noch keine Spionageberichte deiner Verbündeten')).toBeVisible();
  await alpha.screenshot({ path: 'e2e-screenshots/46b-online-allianz-berichte.png', fullPage: true });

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
  // Sperre nach Austritt (Phase 124): ehemalige Verbündete sind eine Zeit lang nicht angreifbar
  await openTab(alpha, 'Galaxie');
  await expect(alpha.getByRole('row', { name: new RegExp(`Gast ${tag}`) })).toContainText('Ehemaliger Verbündeter');
});
