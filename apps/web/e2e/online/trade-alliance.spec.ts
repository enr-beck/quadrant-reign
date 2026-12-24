import { WORLD_PATH } from '../paths';
import { expect, test } from '../test';
import type { Browser, Page } from '@playwright/test';
import { SPY_TRAVEL_TICKS } from '@quadrant-reign/game-core';
import { joinOnline, registerOnline } from '../online-helpers';
import { empireTab, openTab, settingsTab } from '../nav';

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
  await alpha.goto(WORLD_PATH);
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
  await expect(alpha.getByText('Deine Verbündeten haben noch keine Aufklärung geteilt.')).toBeVisible();
  await alpha.screenshot({ path: 'e2e-screenshots/46b-online-allianz-berichte.png', fullPage: true });

  // Kürzel in der Rangliste, Verbündete sind in der Galaxie nicht erreichbar
  await openTab(alpha, 'Rangliste');
  await expect(alpha.getByRole('row', { name: new RegExp(`Gast ${tag}`) })).toContainText(`[${tag}]`);
  await openTab(alpha, 'Galaxie');
  await expect(alpha.getByRole('row', { name: new RegExp(`Gast ${tag}`) })).toContainText('Ziel ist in deiner Allianz');

  // Allianz-Chat: Beta kommt über den Knopf hin, Alpha liest mit
  await beta.getByRole('button', { name: 'Zum Allianz-Chat' }).click();
  await expect(beta.getByRole('tab', { name: `[${tag}]`, exact: true })).toHaveAttribute('aria-selected', 'true');
  await beta.getByLabel('Nachricht', { exact: true }).fill('Nur für die Allianz');
  await beta.getByLabel('Nachricht', { exact: true }).press('Enter');
  await openTab(alpha, 'Chat');
  await alpha.getByRole('tab', { name: `[${tag}]`, exact: true }).click();
  const allianceLog = alpha.getByRole('log', { name: 'Chatnachrichten' });
  await expect(allianceLog).toContainText('Nur für die Allianz');

  // Chat-Optionen (Phase 164): Kürzel und Uhrzeit ausblenden, größere Schrift
  await expect(allianceLog.locator('.alliance-tag').first()).toBeVisible();
  await expect(allianceLog.locator('time').first()).toBeVisible();
  const fontSize = () => allianceLog.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const before = await fontSize();
  await openTab(alpha, 'Einstellungen');
  await settingsTab(alpha, 'Spiel').click();
  await alpha.getByTestId('chat-tags-setting').getByRole('button', { name: 'Aus' }).click();
  await alpha.getByTestId('chat-times-setting').getByRole('button', { name: 'Aus' }).click();
  await alpha.getByTestId('chat-scale-setting').getByRole('button', { name: /^130/ }).click();
  await openTab(alpha, 'Chat');
  await alpha.getByRole('tab', { name: `[${tag}]`, exact: true }).click();
  await expect(allianceLog).toContainText('Nur für die Allianz');
  await expect(allianceLog.locator('.alliance-tag')).toHaveCount(0);
  await expect(allianceLog.locator('time')).toHaveCount(0);
  expect(await fontSize()).toBeCloseTo(before * 1.3, 1);
  await alpha.screenshot({ path: 'e2e-screenshots/164-chat.png' });

  // Beta verlässt die Allianz: Alpha ist wieder allein, der Allianz-Reiter verschwindet bei Beta
  await openTab(beta, 'Allianz');
  await beta.getByRole('button', { name: 'Allianz verlassen' }).click();
  await beta.getByRole('button', { name: 'Ja, verlassen' }).click();
  await expect(beta.getByRole('heading', { name: 'Allianz gründen' })).toBeVisible();
  await openTab(alpha, 'Allianz');
  await expect(alpha.locator('table.alliance-members tbody tr')).toHaveCount(1);
  await openTab(beta, 'Chat');
  await expect(beta.getByRole('tab', { name: `[${tag}]`, exact: true })).toHaveCount(0);
  // Sperre nach Austritt (Phase 124): ehemalige Verbündete sind eine Zeit lang nicht angreifbar
  await openTab(alpha, 'Galaxie');
  await expect(alpha.getByRole('row', { name: new RegExp(`Gast ${tag}`) })).toContainText('Ehemaliger Verbündeter');
});

test('Online: Allianz-Profil, Bewerbung, Aufnahme, offener Beitritt und Mitgliederübersicht (Phase 134)', async ({ browser }) => {
  const tag = `P${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const allianceName = `Profil ${tag}`;
  const alpha = await joinOnline(browser, `Leiter ${tag}`, 'Terraner');
  const beta = await joinOnline(browser, `Bewerber ${tag}`, 'Drakoniden');
  const gamma = await joinOnline(browser, `Spontan ${tag}`, 'Terraner');

  await openTab(alpha, 'Allianz');
  await alpha.getByLabel('Name', { exact: true }).fill(allianceName);
  await alpha.getByLabel('Kürzel').fill(tag);
  await alpha.getByRole('button', { name: 'Gründen' }).click();
  await expect(alpha.getByRole('heading', { name: 'Profil der Allianz' })).toBeVisible();
  // Mitgliederübersicht: Quadranten, Aktivität (Gründen ist eine Aktion) und Anfängerschutz
  const own = alpha.locator('table.alliance-members tbody tr').first();
  await expect(own.locator('td[data-label="Rasse"]')).toHaveText('Terraner');
  await expect(own.locator('td[data-label="Zuletzt aktiv"]')).toHaveText(/^(jetzt|vor \d+ Ticks?)$/);
  await expect(own.locator('td[data-label="Schutz"]')).toContainText('noch');
  await expect(own.locator('td[data-label="Quadranten"]')).not.toBeEmpty();

  await alpha.getByLabel('Beschreibung').fill('Ruhige Händler suchen Verstärkung');
  await alpha.getByLabel('Aufnahme').selectOption('apply');
  await alpha.getByRole('button', { name: 'Profil speichern' }).click();
  await expect(alpha.locator('p.alliance-description')).toHaveText('Ruhige Händler suchen Verstärkung');

  // Beta bewirbt sich über die Liste aller Allianzen
  await openTab(beta, 'Allianz');
  const row = beta.locator('table.alliance-list tbody tr').filter({ hasText: `[${tag}]` });
  await expect(row).toContainText('Ruhige Händler suchen Verstärkung');
  await expect(row.locator('td[data-label="Aufnahme"]')).toHaveText('Bewerbung');
  await row.getByRole('button', { name: 'Bewerben' }).click();
  await expect(row.getByRole('button', { name: 'Bewerbung zurückziehen' })).toBeVisible();

  // Alpha nimmt die Bewerbung an
  const applications = alpha.locator('.panel', { hasText: 'Bewerbungen (1)' });
  await expect(applications).toContainText(`Bewerber ${tag}`);
  await expect(applications).toContainText('Drakoniden');
  await alpha.screenshot({ path: 'e2e-screenshots/46c-online-allianz-bewerbung.png', fullPage: true });
  await applications.getByRole('button', { name: 'Aufnehmen' }).click();
  await expect(alpha.locator('table.alliance-members tbody tr')).toHaveCount(2);
  // Rasse der Mitglieder (Phase 147)
  await expect(alpha.locator('table.alliance-members tbody tr').filter({ hasText: `Bewerber ${tag}` }).locator('td[data-label="Rasse"]')).toHaveText('Drakoniden');
  await expect(beta.getByRole('heading', { name: `${allianceName} [${tag}]` })).toBeVisible();

  // Offen: Gamma tritt direkt bei
  await alpha.getByLabel('Aufnahme').selectOption('open');
  await alpha.getByRole('button', { name: 'Profil speichern' }).click();
  await openTab(gamma, 'Allianz');
  const openRow = gamma.locator('table.alliance-list tbody tr').filter({ hasText: `[${tag}]` });
  await expect(openRow.locator('td[data-label="Aufnahme"]')).toHaveText('offen');
  await openRow.getByRole('button', { name: 'Beitreten' }).click();
  await expect(gamma.getByRole('heading', { name: `${allianceName} [${tag}]` })).toBeVisible();
  await expect(alpha.locator('table.alliance-members tbody tr')).toHaveCount(3);
  await alpha.screenshot({ path: 'e2e-screenshots/46d-online-allianz-mitglieder.png', fullPage: true });
  // Liste aller Allianzen nach Punkten absteigend
  // Gekürzte Zahlen (Num) tragen die genaue Zahl im aria-label
  const values = await alpha
    .locator('table.alliance-list td[data-label="Punkte"]')
    .evaluateAll((cells) => cells.map((c) => Number((c.querySelector('[aria-label]')?.getAttribute('aria-label') ?? c.textContent ?? '').replace(/\D/g, ''))));
  expect(values).toEqual([...values].sort((x, y) => y - x));
});

/** Admin-Testserver (playwright.config.ts): Schiffe per Editor, Ticks sofort über /test/tick */
const ADMIN_SERVER = 'ws://localhost:8789';

async function tickNow(page: Page) {
  const res = await page.request.post(`${ADMIN_SERVER.replace('ws://', 'http://')}/test/tick`);
  expect(res.ok()).toBe(true);
}

/** Eigener Browser-Kontext auf dem Admin-Testserver (jedes Imperium ist dort Admin). */
async function joinAdminServer(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(WORLD_PATH);
  await registerOnline(page, { empire: name, server: ADMIN_SERVER });
  return page;
}

async function endProtection(page: Page) {
  await openTab(page, 'Galaxie');
  const targets = page.locator('.panel', { hasText: 'Erreichbare Ziele' });
  await targets.getByRole('button', { name: 'Schutz jetzt beenden' }).click();
  await targets.getByRole('button', { name: 'Ja, Schutz endgültig beenden' }).click();
  await expect(targets.getByRole('button', { name: 'Schutz jetzt beenden' })).toHaveCount(0);
}

/** Admin-Editor: Felder eines Imperiums setzen */
async function editEmpire(page: Page, name: string, fields: Record<string, string>) {
  await openTab(page, 'Admin');
  await page.locator('table.admin-table').getByRole('link', { name }).click();
  await empireTab(page, 'Bearbeiten').click();
  for (const [label, value] of Object.entries(fields)) await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByRole('button', { name: 'Änderungen speichern' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Gespeichert.' })).toBeVisible();
}

/** Aufklärung mit 800 Spionen starten und Ticks auslösen, bis der Bericht da ist (Anzahl Berichte über das Ziel). */
async function recon(page: Page, targetName: string, reports: number) {
  await openTab(page, 'Galaxie');
  await page.locator('table.targets').getByRole('row').filter({ hasText: targetName }).getByRole('button', { name: 'Spionage' }).click();
  await page.getByLabel('Anzahl Nachtfalke', { exact: true }).fill('800');
  await page.getByRole('button', { name: 'Mission starten' }).click();
  for (let i = 0; i < SPY_TRAVEL_TICKS; i++) await tickNow(page);
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Spionage' }).click();
  await expect(reportButtons(page, targetName)).toHaveCount(reports);
}

/** Aufklappbare Spionageberichte über das Ziel, neueste zuerst */
const reportButtons = (page: Page, targetName: string) => page.locator('ul.events li button.link').filter({ hasText: targetName });

test('Online: Aufklärung gezielt mit der Allianz teilen, Quelle in Aufklärung und Kampfrechner (Phase 124)', async ({ browser }) => {
  // Drei Spieler, mehrere Missionen und Ticks auf dem Admin-Testserver
  test.setTimeout(120_000);
  const tag = `S${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const targetName = `Ziel ${tag}`;
  const scoutName = `Späher ${tag}`;
  const partnerName = `Partner ${tag}`;
  const target = await joinAdminServer(browser, targetName);
  await endProtection(target);
  const scout = await joinAdminServer(browser, scoutName);
  await endProtection(scout);
  const partner = await joinAdminServer(browser, partnerName);
  // Viele Spione: Die Aufklärung soll sicher gelingen (gescheiterte Berichte lassen sich nicht teilen)
  await editEmpire(scout, scoutName, { Nachtfalke: '2000' });
  // Das Ziel vergrößern: KI-Angriffe könnten es sonst unter den Größenkorridor drücken
  await editEmpire(scout, targetName, { Quadranten: '+500' });

  // 1. Aufklärung ohne Allianz: kein Häkchen, der Bericht ist nicht geteilt
  await openTab(scout, 'Galaxie');
  await scout.locator('table.targets').getByRole('row').filter({ hasText: targetName }).getByRole('button', { name: 'Spionage' }).click();
  await expect(scout.getByRole('button', { name: 'Mit Allianz teilen' })).toHaveCount(0);
  await recon(scout, targetName, 1);

  // Allianz: Späher gründet, Partner tritt bei
  await openTab(scout, 'Allianz');
  await scout.getByLabel('Name', { exact: true }).fill(`Aufklärer ${tag}`);
  await scout.getByLabel('Kürzel').fill(tag);
  await scout.getByRole('button', { name: 'Gründen' }).click();
  await scout.getByLabel('Spieler').selectOption({ label: partnerName });
  await scout.getByRole('button', { name: 'Einladen', exact: true }).click();
  await openTab(partner, 'Allianz');
  await partner.locator('.alliance-invitations li').filter({ hasText: `[${tag}]` }).getByRole('button', { name: 'Annehmen' }).click();
  await expect(partner.locator('table.alliance-members tbody tr')).toHaveCount(2);

  // Der Partner sieht noch nichts
  await openTab(partner, 'Berichte');
  await partner.getByRole('button', { name: 'Allianz' }).click();
  await expect(partner.getByText('Deine Verbündeten haben noch keine Aufklärung geteilt.')).toBeVisible();

  // 2. Nachträglich teilen: Knopf am eigenen Bericht
  await openTab(scout, 'Berichte');
  await scout.getByRole('button', { name: 'Spionage' }).click();
  await reportButtons(scout, targetName).first().click();
  await scout.getByRole('button', { name: 'Mit Allianz teilen' }).click();
  await expect(scout.getByTestId('report-shared')).toHaveText('Mit deiner Allianz geteilt');
  await expect(scout.getByRole('button', { name: 'Mit Allianz teilen' })).toHaveCount(0);

  // Partner: Filter „Allianz“, Quelle in der Aufklärung, Kampfrechner mit Quelle
  await expect(partner.locator('ul.events li')).toHaveCount(1);
  await expect(partner.locator('ul.events li').first()).toContainText(`${scoutName}:`);
  await partner.screenshot({ path: 'e2e-screenshots/46c-online-allianz-geteilt.png', fullPage: true });
  const intelRow = partner.locator('table.intel-overview tbody tr').filter({ hasText: targetName });
  await expect(intelRow.getByTestId('intel-source')).toContainText(`Quelle: Verbündeter ${scoutName}`);
  await partner.locator('ul.events li button.link').first().click();
  await partner.getByRole('link', { name: 'Im Kampfrechner öffnen' }).click();
  await expect(partner.getByRole('status').filter({ hasText: `Quelle: Verbündeter ${scoutName}` })).toBeVisible();

  // 3. Mit Häkchen (Vorgabe an): der neue Bericht ist sofort geteilt und ersetzt den älteren
  await openTab(scout, 'Galaxie');
  await scout.locator('table.targets').getByRole('row').filter({ hasText: targetName }).getByRole('button', { name: 'Spionage' }).click();
  await expect(scout.getByRole('button', { name: 'Mit Allianz teilen' })).toHaveAttribute('aria-pressed', 'true');
  await scout.screenshot({ path: 'e2e-screenshots/46d-online-spionage-teilen.png', fullPage: true });
  // Die Erfolgschance ist nach oben begrenzt: bis zu einem erfolgreichen Bericht wiederholen (nur der ist teilbar)
  let reports = 1;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0) {
      await openTab(scout, 'Galaxie');
      await scout.locator('table.targets').getByRole('row').filter({ hasText: targetName }).getByRole('button', { name: 'Spionage' }).click();
    }
    await recon(scout, targetName, ++reports);
    if (!(await reportButtons(scout, targetName).first().textContent())!.includes('gescheitert')) break;
  }
  await reportButtons(scout, targetName).first().click();
  await expect(scout.getByTestId('report-shared')).toHaveText('Mit deiner Allianz geteilt');
  await openTab(partner, 'Berichte');
  await partner.getByRole('button', { name: 'Allianz' }).click();
  await expect(partner.locator('ul.events li')).toHaveCount(1);
  const newestTick = (await reportButtons(scout, targetName).first().locator('.tick').textContent())!;
  await expect(partner.locator('ul.events li .tick').first()).toHaveText(newestTick);

  // Angriffsformular des Partners (aus seiner Aufklärungsübersicht) nennt die Quelle
  await partner.locator('table.intel-overview tbody tr').filter({ hasText: targetName }).getByRole('link', { name: 'Angreifen' }).click();
  await expect(partner.getByRole('heading', { name: `Angriff: ${targetName}` })).toBeVisible();
  await expect(partner.getByTestId('intel-source')).toContainText(`Quelle: Verbündeter ${scoutName}`);

  // Phase 148: Berichte-Kanal der Allianz meldet beide geteilten Berichte; ohne Eingabefeld, der neueste lässt sich öffnen
  await openTab(partner, 'Chat');
  await partner.getByRole('tab', { name: `[${tag}] Berichte` }).click();
  const notices = partner.getByTestId('chat-system').filter({ hasText: `${scoutName} hat eine Aufklärung über ${targetName} geteilt` });
  await expect(notices).toHaveCount(2);
  await expect(partner.getByPlaceholder(/Nachricht/)).toHaveCount(0);
  await partner.screenshot({ path: 'e2e-screenshots/148-allianz-berichte.png', fullPage: true });
  // Je Ziel bleibt nur der neueste Bericht: der ältere hat keinen Link mehr
  await expect(notices.first().getByRole('button', { name: 'Bericht öffnen' })).toHaveCount(0);
  await notices.last().getByRole('button', { name: 'Bericht öffnen' }).click();
  await expect(partner.locator('.view[data-view="Berichte"]')).toBeAttached();
  await expect(partner.locator('ul.events li').filter({ hasText: targetName }).first()).toBeVisible();
  // Im normalen Allianz-Kanal steht nichts davon
  await openTab(partner, 'Chat');
  await partner.getByRole('tab', { name: `[${tag}]`, exact: true }).click();
  await expect(partner.getByTestId('chat-system')).toHaveCount(0);
});
