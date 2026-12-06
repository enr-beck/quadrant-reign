import { expect, test, type Locator, type Page } from '@playwright/test';

/** Startet ein neues Spiel mit festem Seed (reproduzierbar). */
async function startGame(page: Page, race = 'Drakoniden', seed = '7') {
  await page.goto('/');
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.getByLabel('Name deines Imperiums').fill('E2E-Imperium');
  await page.getByText(race, { exact: true }).click();
  await page.getByPlaceholder('zufällig').fill(seed);
  await page.getByRole('button', { name: 'Spiel starten' }).click();
  await expect(page.getByRole('button', { name: /Nächster Tick/ })).toBeVisible();
}

const stat = (page: Page, label: string) =>
  page.locator('.stat').filter({ has: page.locator('.label', { hasText: new RegExp('^' + label + '$') }) }).locator('.value');
const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true });
const nextTick = (page: Page) => page.getByRole('button', { name: /Nächster Tick/ }).click();

async function ticks(page: Page, n: number) {
  for (let i = 0; i < n; i++) await nextTick(page);
}

test('Gebäude bauen: Auftrag, Kosten, Fertigstellung', async ({ page }) => {
  await startGame(page);
  await expect(stat(page, 'Credits')).toHaveText('50.000');

  await tab(page, 'Quadranten').click();
  const row = page.getByRole('row', { name: /Weltraumhafen/ });
  await row.getByLabel('Anzahl Weltraumhafen', { exact: true }).fill('2');
  await row.getByRole('button', { name: 'Bauen' }).click();
  await expect(stat(page, 'Credits')).toHaveText('46.000');
  await expect(row.getByRole('cell').nth(3)).toHaveText('2'); // Im Bau

  await ticks(page, 20); // Bauzeit Weltraumhafen (STANDARD_BUILD_TICKS)
  await expect(row.getByRole('cell').nth(2)).toHaveText('12'); // Bestand
  await tab(page, 'Kommandozentrale').click();
  await expect(page.getByText('2× Weltraumhafen fertiggestellt')).toBeVisible();
});

test('Rassenwahl: zehn Rassen ohne Nachteile; Lumen baut günstiger und forscht schneller, Sylphen bauen schneller', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  const races = page.locator('fieldset.races label.race');
  await expect(races).toHaveCount(10);
  await expect(page.locator('fieldset.races li.drawback')).toHaveCount(0);
  await expect(races.filter({ hasText: 'Sylphen' })).toContainText('−10 Ticks Bauzeit Einrichtungen und Quadranten');
  await expect(races.filter({ hasText: 'Terraner' })).toContainText('+15 % Recycling zerstörter Schiffe');
  // Boni der Vorlage ohne Mechanik: als geplant markiert
  await expect(page.locator('fieldset.races li.planned')).toHaveCount(5);
  await expect(races.filter({ hasText: 'Umbriten' }).locator('li.planned').last()).toHaveText('80 % der Angriffe getarnt und ohne eigene Verluste (geplant)');
  await page.locator('fieldset.races').screenshot({ path: 'e2e-screenshots/38-rassenwahl.png' });

  await startGame(page, 'Lumen-Orden');
  await expect(page.getByText('E2E-Imperium · Lumen-Orden')).toBeVisible();
  await tab(page, 'Quadranten').click();
  const row = page.getByRole('row', { name: /Weltraumhafen/ });
  await expect(row.getByRole('cell').nth(5)).toContainText('1.000'); // 2.000 Credits − 50 %
  await row.getByRole('button', { name: 'Bauen' }).click();
  await expect(stat(page, 'Credits')).toHaveText('49.000');
  await tab(page, 'Forschung').click();
  await expect(page.getByText('Dauer je Stufe: 12 Ticks')).toBeVisible(); // 16 Ticks − 25 %
  await expect(page.getByRole('row', { name: /^Waffentechnologie/ })).toContainText('45.000'); // 60.000 − 25 %

  await startGame(page, 'Sylphen');
  await tab(page, 'Quadranten').click();
  await page.getByRole('row', { name: /Weltraumhafen/ }).getByRole('button', { name: 'Bauen' }).click();
  await tab(page, 'Kommandozentrale').click();
  await expect(page.locator('.panel', { hasText: 'In Arbeit' }).getByRole('listitem')).toHaveText(['1× Weltraumhafen – noch 10 Tick(s)']);
});

test('mehrere Aufträge desselben Gebäudes im selben Tick erscheinen als eine Zeile', async ({ page }) => {
  await startGame(page);
  await tab(page, 'Quadranten').click();
  const build = page.getByRole('row', { name: /Weltraumhafen/ }).getByRole('button', { name: 'Bauen' });
  for (let i = 0; i < 3; i++) await build.click();
  await nextTick(page);
  await build.click(); // neuer Tick → eigener Auftrag

  await tab(page, 'Kommandozentrale').click();
  const orders = page.locator('.panel', { hasText: 'In Arbeit' }).getByRole('listitem');
  await expect(orders).toHaveText(['3× Weltraumhafen – noch 19 Tick(s)', '1× Weltraumhafen – noch 20 Tick(s)']);
  await page.locator('.panel', { hasText: 'In Arbeit' }).screenshot({ path: 'e2e-screenshots/30-auftraege.png' });
});

const panel = (page: Page, title: string) => page.locator('.panel', { has: page.getByRole('heading', { name: title, exact: true }) });

test('Quadranten, Werft und Forschung zeigen laufende Aufträge mit Restdauer', async ({ page }) => {
  await startGame(page);

  await tab(page, 'Quadranten').click();
  const buildings = panel(page, 'Im Bau');
  await expect(buildings).toContainText('Keine Einrichtungen im Bau.');
  await page.getByRole('row', { name: /Dock/ }).getByRole('button', { name: 'Bauen' }).click();
  await nextTick(page);
  await page.getByRole('row', { name: /Weltraumhafen/ }).getByLabel('Anzahl Weltraumhafen', { exact: true }).fill('2');
  await page.getByRole('row', { name: /Weltraumhafen/ }).getByRole('button', { name: 'Bauen' }).click();
  // Quadrantenkauf: sofort bezahlt, kommt nach 20 Ticks (ANNEX_TICKS)
  const annexing = panel(page, 'Laufende Quadrantenkäufe');
  await expect(annexing).toContainText('Keine Quadrantenkäufe unterwegs.');
  await page.locator('.panel', { hasText: 'Quadranten annektieren' }).getByRole('button', { name: 'Annektieren' }).click();
  await nextTick(page);
  // Was zuerst fertig wird, steht oben; Balken zeigt den Fortschritt
  await expect(buildings.getByRole('listitem')).toHaveText(['1× Dock noch 18 Tick(s)', '2× Weltraumhafen noch 19 Tick(s)']);
  await expect(buildings.getByRole('meter', { name: 'Fortschritt: 1× Dock' })).toHaveAttribute('aria-valuenow', '2');
  await expect(annexing.getByRole('listitem')).toHaveText(['1 Quadrant(en) noch 19 Tick(s)']);
  await buildings.screenshot({ path: 'e2e-screenshots/34-im-bau-quadranten.png' });
  await annexing.screenshot({ path: 'e2e-screenshots/37-quadrantenkauf.png' });
  await tab(page, 'Kommandozentrale').click();
  await expect(page.locator('.panel', { hasText: 'In Arbeit' }).getByRole('listitem').first()).toHaveText('1 Quadrant(en) – noch 19 Tick(s)');
  await tab(page, 'Quadranten').click();

  await tab(page, 'Werft & Flotte').click();
  const ships = panel(page, 'Schiffe im Bau');
  await expect(ships).toContainText('Keine Schiffe im Bau.');
  await page.getByRole('row', { name: /Klauenjäger/ }).getByRole('button', { name: 'Bauen' }).click();
  await expect(ships.getByRole('listitem')).toHaveText([/^1× Klauenjäger noch \d+ Tick\(s\)$/]);
  await page.screenshot({ path: 'e2e-screenshots/35-im-bau-werft.png', fullPage: true });

  await ticks(page, 20); // alle Bauaufträge und der Quadrantenkauf fertig, genug Credits für die Forschung
  await tab(page, 'Forschung').click();
  await researchRow(page, 'Tiefenbohrer').getByRole('button', { name: 'Erforschen' }).click();
  await nextTick(page);
  await expect(page.locator('.in-progress li')).toHaveText(['Tiefenbohrer, Stufe 1 noch 15 Tick(s)']);
  await page.locator('.panel').first().screenshot({ path: 'e2e-screenshots/36-in-arbeit-forschung.png' });

  // Fertige Aufträge verschwinden aus der Liste; der gekaufte Quadrant ist angekommen
  await tab(page, 'Quadranten').click();
  await expect(buildings).toContainText('Keine Einrichtungen im Bau.');
  await expect(annexing).toContainText('Keine Quadrantenkäufe unterwegs.');
  await tab(page, 'Kommandozentrale').click();
  await expect(page.getByText('1 neue(r) Quadrant(en) gehören jetzt zu deinem Imperium')).toBeVisible();
});

/** Zeile einer Forschung: über die erste Zelle, weil andere Zeilen den Namen als Voraussetzung nennen. */
function researchRow(page: Page, name: string): Locator {
  return page.getByRole('row').filter({ has: page.getByRole('cell', { name, exact: true }) });
}

/** Klickt „Max“ in einer Zeile und prüft, dass das Feld den im Tooltip genannten Höchstwert übernimmt. */
async function pickMax(scope: Locator, field: string): Promise<number> {
  const max = scope.getByRole('button', { name: `Höchstwert für ${field}` });
  await expect(max).toHaveAttribute('title', /^Höchstens [\d.]+ möglich$/);
  const possible = Number((await max.getAttribute('title'))!.replace(/\D/g, ''));
  await max.click();
  await expect(scope.getByLabel(field, { exact: true })).toHaveValue(String(possible));
  return possible;
}

async function expectNoMax(scope: Locator, field: string) {
  const max = scope.getByRole('button', { name: `Höchstwert für ${field}` });
  await expect(max).toBeDisabled();
  await expect(max).toHaveAttribute('title', 'Derzeit nicht möglich');
}

test('Warteschlangen: einreihen, verschieben, entfernen, Start im nächsten Tick', async ({ page }) => {
  await startGame(page);
  await tab(page, 'Quadranten').click();
  const queue = page.getByRole('list', { name: 'Warteschlange: Einrichtungen' });
  await expect(page.getByText('Nichts eingereiht.').first()).toBeVisible();

  const dock = page.getByRole('row', { name: /^Dock/ });
  await dock.getByLabel('Anzahl Dock', { exact: true }).fill('2');
  await dock.getByRole('button', { name: 'Einreihen' }).click();
  const port = page.getByRole('row', { name: /Weltraumhafen/ });
  await port.getByRole('button', { name: 'Einreihen' }).click();
  await expect(queue.getByRole('listitem')).toHaveCount(2);
  await expect(queue.getByRole('listitem').first()).toContainText('2× Dock');
  await expect(queue.getByRole('listitem').first()).toContainText('startet mit dem nächsten Tick');
  await expect(stat(page, 'Credits')).toHaveText('50.000'); // bezahlt wird erst beim Start

  // Quadranten einreihen: eigene Warteschlange
  await page.getByLabel('Anzahl Quadranten', { exact: true }).fill('3');
  await page.locator('.panel').filter({ hasText: 'Quadranten annektieren' }).getByRole('button', { name: 'Einreihen' }).click();
  await expect(page.getByRole('list', { name: 'Warteschlange: Quadranten' })).toContainText('3 Quadrant(en)');
  await page.screenshot({ path: 'e2e-screenshots/14-warteschlangen.png', fullPage: true });

  // Verschieben und Entfernen
  await expect(page.getByRole('button', { name: '2× Dock nach oben' })).toBeDisabled();
  await page.getByRole('button', { name: '1× Weltraumhafen nach oben' }).click();
  await expect(queue.getByRole('listitem').first()).toContainText('1× Weltraumhafen');
  await page.getByRole('button', { name: '2× Dock entfernen' }).click();
  await expect(queue.getByRole('listitem')).toHaveCount(1);

  // Nächster Tick: Eintrag startet und wird bezahlt
  await nextTick(page);
  await expect(queue).toHaveCount(0);
  await expect(port.getByRole('cell').nth(3)).toHaveText('1'); // Im Bau
  await tab(page, 'Kommandozentrale').click();
  await expect(page.getByText('Warteschlange: 1× Weltraumhafen gestartet')).toBeVisible();

  // Forschung: zwei Stufen vormerken, die erste wartet auf Credits
  await tab(page, 'Forschung').click();
  const weapons = page.getByRole('row', { name: /^Waffentechnologie/ });
  await weapons.getByRole('button', { name: 'Einreihen' }).click();
  await weapons.getByRole('button', { name: 'Einreihen' }).click();
  const research = page.getByRole('list', { name: 'Warteschlange: Forschung' });
  await expect(research.getByRole('listitem')).toHaveCount(2);
  await expect(research.getByRole('listitem').first()).toContainText('Waffentechnologie, Stufe 1');
  await expect(research.getByRole('listitem').first()).toContainText('wartet: Nicht genug Credits');
  await expect(research.getByRole('listitem').last()).toContainText('Waffentechnologie, Stufe 2');
  await page.screenshot({ path: 'e2e-screenshots/15-warteschlange-forschung.png', fullPage: true });
});

test('Max wählt die höchstmögliche Anzahl für Schiffe, Gebäude und Quadranten', async ({ page }) => {
  await startGame(page);

  // Schiffe: Max bauen – danach ist das Limit (Kapazität oder Ressourcen) erreicht
  await tab(page, 'Werft & Flotte').click();
  const shipRow = page.getByRole('row', { name: /Klauenjäger/ });
  expect(await pickMax(shipRow, 'Anzahl Klauenjäger')).toBeGreaterThan(1);
  await page.screenshot({ path: 'e2e-screenshots/41-max-werft.png', fullPage: true });
  await shipRow.getByRole('button', { name: 'Bauen' }).click();
  await expectNoMax(shipRow, 'Anzahl Klauenjäger');

  // Gebäude (neues Spiel, da Max alle Ressourcen nutzt): Max setzen, bauen – danach geht keines mehr
  await startGame(page);
  await tab(page, 'Quadranten').click();
  const row = page.getByRole('row', { name: /Titanium-Mine/ });
  const built = await pickMax(row, 'Anzahl Titanium-Mine');
  expect(built).toBeGreaterThan(0);
  await page.screenshot({ path: 'e2e-screenshots/40-max-quadranten.png', fullPage: true });
  await row.getByRole('button', { name: 'Bauen' }).click();
  await expect(row.getByRole('cell').nth(3)).toHaveText(String(built)); // Im Bau
  await expectNoMax(row, 'Anzahl Titanium-Mine');

  // Quadranten (neues Spiel): Max kaufen – danach reicht es für keinen weiteren
  await startGame(page);
  await tab(page, 'Quadranten').click();
  const annexPanel = page.locator('.panel', { hasText: 'Quadranten annektieren' });
  expect(await pickMax(annexPanel, 'Anzahl Quadranten')).toBeGreaterThan(0);
  await annexPanel.getByRole('button', { name: 'Annektieren' }).click();
  await expectNoMax(annexPanel, 'Anzahl Quadranten');
});

test('gesperrte Aktionen zeigen den Grund', async ({ page }) => {
  await startGame(page);
  await tab(page, 'Forschung').click();
  const button = researchRow(page, 'Waffentechnologie').getByRole('button', { name: 'Erforschen' });
  await expect(button).toBeDisabled();
  await expect(button).toHaveAttribute('title', 'Nicht genug Credits');

  await tab(page, 'Quadranten').click();
  await page.getByLabel('Anzahl Quadranten', { exact: true }).fill('500');
  await expect(page.getByText('Nicht genug Credits')).toBeVisible();
});

test('Forschungsbaum: Ebenen, Voraussetzungen und Start einer Forschung', async ({ page }) => {
  await startGame(page);
  await tab(page, 'Forschung').click();
  for (const tier of ['Ebene 1', 'Ebene 2', 'Ebene 3']) {
    await expect(page.locator('.panel h2', { hasText: tier })).toBeVisible();
  }
  await expect(page.getByText('Gerade läuft keine Forschung.')).toBeVisible();

  // Ebene 2 ist gesperrt und nennt die fehlende Vorstufe
  const shields = researchRow(page, 'Verstärkte Schilde');
  await expect(shields).toHaveClass(/locked/);
  await expect(shields.locator('td[data-label="Voraussetzung"]')).toHaveText('Verteidigungsgürtel 2');
  await expect(shields.getByRole('button', { name: 'Erforschen' })).toHaveAttribute('title', 'Voraussetzungen noch nicht erfüllt');
  await expect(shields.locator('td[data-label="Stufe"]')).toHaveText('0 / 8');

  // Nach ein paar Ticks reichen die Credits für eine Forschung der Ebene 1
  await ticks(page, 5);
  const drilling = researchRow(page, 'Tiefenbohrer');
  await drilling.getByRole('button', { name: 'Erforschen' }).click();
  await expect(page.locator('.in-progress li')).toHaveText('Tiefenbohrer, Stufe 1 noch 16 Tick(s)');
  await expect(drilling).toHaveClass(/highlight/);
  await page.screenshot({ path: 'e2e-screenshots/06-forschung.png', fullPage: true });
});

test('Aufträge: Tutorial-Auftrag erfüllen, Belohnung und nächster Auftrag', async ({ page }) => {
  await startGame(page);
  const quest = page.locator('.panel', { hasText: /Auftrag \d+ von \d+/ });
  await expect(quest.getByRole('heading')).toHaveText(/Auftrag 1 von \d+/);
  await expect(quest).toContainText('Tutorial');
  await expect(quest).toContainText('Baue 15 Weltraumhäfen');
  await expect(quest).toContainText('10 / 15');
  await page.screenshot({ path: 'e2e-screenshots/07-auftrag.png', fullPage: true });

  // „Hingehen“ öffnet die passende Ansicht
  await quest.getByRole('button', { name: 'Hingehen' }).click();
  await expect(tab(page, 'Quadranten')).toHaveAttribute('aria-current', 'page');
  const row = page.getByRole('row', { name: /Weltraumhafen/ });
  await row.getByLabel('Anzahl Weltraumhafen', { exact: true }).fill('5');
  await row.getByRole('button', { name: 'Bauen' }).click();

  await ticks(page, 20); // Bauzeit Weltraumhafen (STANDARD_BUILD_TICKS)
  await tab(page, 'Kommandozentrale').click();
  await expect(quest.getByRole('heading')).toHaveText(/Auftrag 2 von \d+/);
  await expect(quest).toContainText('Baue 8 Titanium-Minen');
  await expect(page.getByText(/Auftrag erfüllt: Baue 15 Weltraumhäfen – Belohnung 10\.000 Cr/)).toBeVisible();
});

test('Hilfe: Themen und Suche', async ({ page }) => {
  await startGame(page);
  await tab(page, 'Hilfe').click();
  const topics = page.locator('.help-topic');
  const all = await topics.count();
  expect(all).toBeGreaterThan(5);
  // Zahlen kommen aus den Konstanten
  await expect(page.locator('#help-protection')).toContainText('Die ersten 48 Ticks');

  const search = page.getByLabel('Hilfe durchsuchen');
  await search.fill('Sabotage');
  await expect(page.getByRole('status')).toHaveText(/Thema\/Themen gefunden/);
  expect(await topics.count()).toBeLessThan(all);
  await expect(page.locator('#help-espionage')).toBeVisible();
  await expect(page.locator('#help-espionage mark').first()).toHaveText('Sabotage');
  await page.screenshot({ path: 'e2e-screenshots/08-hilfe-suche.png', fullPage: true });

  // Rassen: auch Schiffsnamen in den Tabellen sind durchsuchbar
  await search.fill('Klauenjäger');
  const races = page.locator('#help-races');
  await expect(races).toBeVisible();
  await expect(races.getByRole('row', { name: /Klauenjäger/ })).toContainText('5,4 (4)');
  await expect(races.locator('mark').first()).toHaveText('Klauenjäger');
  await search.fill('');
  await races.screenshot({ path: 'e2e-screenshots/17-hilfe-rassen.png' });

  await search.fill('xyz-gibt-es-nicht');
  await expect(page.getByRole('status')).toHaveText('Nichts gefunden für „xyz-gibt-es-nicht“.');
  await expect(topics).toHaveCount(0);
});

test('Markt: kaufen, verkaufen, Kursgrenze und Bericht', async ({ page }) => {
  await startGame(page);
  await tab(page, 'Markt').click();
  const price = page.getByTestId('market-price');
  await expect(price).toHaveText('4,00 Cr');
  const num = async (label: string) => Number((await stat(page, label).innerText()).replace(/\D/g, ''));

  // Kaufen: Vorschau mit Gebühr und Kurs danach (1.000 × 4,01 × 1,05 = 4.210,5 → 4.211)
  const buy = page.locator('.panel').filter({ hasText: 'Titanium kaufen' });
  await expect(page.getByTestId('quote-buy')).toHaveText('Du zahlst 4.211 Cr · Kurs danach 4,02');
  const credits = await num('Credits');
  const titanium = await num('Titanium');
  await buy.getByRole('button', { name: 'Kaufen', exact: true }).click();
  await expect(price).toHaveText('4,02 Cr');
  await expect.poll(() => num('Credits')).toBe(credits - 4211);
  await expect.poll(() => num('Titanium')).toBe(titanium + 1000);

  // Verkaufen: Max = gesamter Vorrat
  const sell = page.locator('.panel').filter({ hasText: 'Titanium verkaufen' });
  const all = await pickMax(sell, 'Titanium zum Verkaufen');
  expect(all).toBe(titanium + 1000);
  await expect(page.getByTestId('quote-sell')).toContainText('Du erhältst');

  // Zu große Menge: Grund statt Preis, Knopf gesperrt
  await buy.getByLabel('Titanium zum Kaufen', { exact: true }).fill('10000000');
  await expect(page.getByTestId('quote-buy')).toHaveText('–');
  await expect(buy.locator('.reason')).toContainText('Kurs würde seine Grenze');
  await expect(buy.getByRole('button', { name: 'Kaufen', exact: true })).toBeDisabled();
  await page.screenshot({ path: 'e2e-screenshots/09-markt.png', fullPage: true });

  // Kursgraph: vor dem ersten Tick nur der Startpunkt, danach eine Linie mit Fadenkreuz und Tabelle
  const chart = page.locator('.price-chart');
  await expect(chart).toContainText('Der Verlauf füllt sich ab dem nächsten Tick.');
  await ticks(page, 3);
  await expect(chart.locator('path.series')).toHaveCount(1);
  await expect(chart.getByRole('img')).toHaveAttribute('aria-label', /^Kursverlauf von Tick 0 bis 3: zwischen [\d,]+ und [\d,]+ Credits, zuletzt [\d,]+$/);
  const svg = chart.locator('svg');
  const box = (await svg.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height / 2);
  await expect(chart.locator('.chart-tooltip')).toHaveText(/^Tick \d \d,\d\d Cr$/);
  await page.screenshot({ path: 'e2e-screenshots/11-kursgraph.png' });
  await page.mouse.move(0, 0);
  await expect(chart.locator('.chart-tooltip')).toHaveCount(0);
  await chart.getByText('Werte als Tabelle').click();
  await expect(chart.locator('table tbody tr')).toHaveCount(4);
  await expect(chart.locator('table tbody tr').first()).toContainText('3');

  // Der Handel steht in den Berichten
  await tab(page, 'Berichte').click();
  await expect(page.getByText('1.000 Titanium für 4.211 Credits gekauft – Kurs jetzt 4,02')).toBeVisible();
});

test('Verlauf: Kennzahl wählen, Tooltip, Platz mit Platz 1 oben, Tabelle', async ({ page }) => {
  await startGame(page);
  const panel = page.locator('.panel').filter({ has: page.getByRole('heading', { name: 'Verlauf' }) });
  const chart = panel.locator('.history-chart');
  await expect(chart).toContainText('Der Verlauf füllt sich ab dem nächsten Tick.');
  await expect(panel.getByRole('button', { name: 'Punkte' })).toHaveAttribute('aria-pressed', 'true');

  await ticks(page, 4);
  await expect(chart.locator('path.series')).toHaveCount(1);
  await expect(chart.getByRole('img')).toHaveAttribute('aria-label', /^Punkte von Tick 0 bis 4: von [\d.]+ auf [\d.]+, zwischen [\d.]+ und [\d.]+$/);

  // Credits steigen durch die Produktion
  await panel.getByRole('button', { name: 'Credits' }).click();
  await expect(panel.getByRole('button', { name: 'Credits' })).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.getByRole('button', { name: 'Punkte' })).toHaveAttribute('aria-pressed', 'false');
  await expect(chart.getByRole('img')).toHaveAttribute('aria-label', /^Credits von Tick 0 bis 4: von 50\.000 auf [\d.]+/);
  const svg = chart.locator('svg');
  const box = (await svg.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2);
  await expect(chart.locator('.chart-tooltip')).toHaveText(/^Tick \d [\d.]+$/);
  await panel.screenshot({ path: 'e2e-screenshots/12-verlauf-credits.png' });
  await page.mouse.move(0, 0);

  // Platz: Achse mit „1.“ oben
  await panel.getByRole('button', { name: 'Platz' }).click();
  await expect(chart.getByRole('img')).toHaveAttribute('aria-label', /^Platz von Tick 0 bis 4: von \d+\. auf \d+\./);
  const labels = chart.locator('.grid text');
  const first = labels.first();
  await expect(first).toHaveText('1.');
  const yFirst = Number(await first.getAttribute('y'));
  const yLast = Number(await labels.last().getAttribute('y'));
  expect(yFirst).toBeLessThan(yLast);

  await chart.getByText('Werte als Tabelle').click();
  await expect(chart.locator('table tbody tr')).toHaveCount(5);
  await expect(chart.locator('table thead')).toContainText('Platz');
  await panel.screenshot({ path: 'e2e-screenshots/13-verlauf-platz.png' });
});

test('Neuigkeiten: Hinweis bis zum Öffnen, Versionen neueste zuerst', async ({ page }) => {
  await startGame(page);
  const newsTab = tab(page, 'Neuigkeiten');
  await expect(newsTab.locator('.badge')).toHaveText('neu');
  // Chat gibt es nur online
  await expect(tab(page, 'Chat')).toHaveCount(0);

  await newsTab.click();
  const entries = page.locator('.news-entry');
  expect(await entries.count()).toBeGreaterThan(5);
  await expect(entries.first()).toContainText('aktuell');
  // Datum und Uhrzeit des Commits, in der Zeitzone des Browsers
  await expect(entries.first()).toContainText(/Version \d+\.\d+\.\d+ · \d{1,2}\.\d{1,2}\.\d{4}, \d{1,2}:\d{2}/);
  // Jeder Punkt mit Art; 0.8.0: erst „Neu“, dann „Geändert“
  const v08 = entries.filter({ hasText: 'Version 0.8.0' });
  await expect(v08.locator('.news-kind')).toHaveText(['Neu', 'Geändert', 'Geändert']);
  expect(await page.locator('.news-item').count()).toBe(await page.locator('.news-kind').count());
  await expect(entries.last()).toContainText('Version 0.1.0');
  await expect(newsTab.locator('.badge')).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/10-neuigkeiten.png', fullPage: true });

  // Gelesen bleibt gelesen
  await page.reload();
  await expect(tab(page, 'Neuigkeiten').locator('.badge')).toHaveCount(0);
});

test('Spielstand übersteht einen Reload', async ({ page }) => {
  await startGame(page);
  await ticks(page, 4);
  await expect(stat(page, 'Tick')).toHaveText('4');
  await page.reload();
  await expect(stat(page, 'Tick')).toHaveText('4');
  await expect(page.getByText('E2E-Imperium · Drakoniden')).toBeVisible();
});

test('Auto-Tick rückt das Spiel selbstständig vor', async ({ page }) => {
  await page.clock.install();
  await startGame(page);
  await page.getByLabel('Auto').selectOption('5');
  await page.clock.runFor(10_500);
  await expect(stat(page, 'Tick')).toHaveText('2');
  await page.getByLabel('Auto').selectOption('0');
  await page.clock.runFor(10_000);
  await expect(stat(page, 'Tick')).toHaveText('2');
});

test('Neues Spiel verwirft den Stand nach Bestätigung', async ({ page }) => {
  await startGame(page);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Neues Spiel' }).click();
  await expect(page.getByRole('button', { name: 'Spiel starten' })).toBeVisible();
});

test('Spionage, Angriff und Kampfbericht', async ({ page }) => {
  await startGame(page);

  // Aufrüsten: Spione und Jäger – Kampf- und Spionageschiffe stehen in getrennten Tabellen
  await tab(page, 'Werft & Flotte').click();
  const combatPanel = page.locator('.panel', { hasText: 'Kampfschiffe' });
  const spyPanel = page.locator('.panel', { hasText: 'Spionageschiffe' });
  await expect(combatPanel.locator('tbody tr')).toHaveCount(4);
  await expect(combatPanel).not.toContainText('Nebelpirscher');
  await expect(spyPanel.locator('tbody tr')).toHaveCount(2); // Nebelpirscher (Agent) und Hortwache
  await expect(spyPanel.getByRole('columnheader')).toContainText(['Schiff', 'Spio-A.', 'Spio-V.']);
  await expect(spyPanel.getByRole('columnheader', { name: 'Angr.' })).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/05-werft.png', fullPage: true });
  const spyRow = spyPanel.getByRole('row', { name: /Nebelpirscher/ });
  await spyRow.getByLabel('Anzahl Nebelpirscher', { exact: true }).fill('5');
  await spyRow.getByRole('button', { name: 'Bauen' }).click();
  const fighterRow = page.getByRole('row', { name: /Klauenjäger/ });
  await fighterRow.getByLabel('Anzahl Klauenjäger', { exact: true }).fill('15');
  await fighterRow.getByRole('button', { name: 'Bauen' }).click();

  // Während des eigenen Anfängerschutzes: keine Ziele, alle Gegner gesammelt unter „nicht erreichbar“
  await tab(page, 'Galaxie').click();
  const targetsPanel = page.locator('.panel', { hasText: 'Erreichbare Ziele' });
  const blockedPanel = page.locator('.panel', { hasText: 'Derzeit nicht erreichbar' });
  await expect(targetsPanel).toContainText('Du stehst bis Tick 48 unter Anfängerschutz');
  await expect(targetsPanel).toContainText(/Eigene Punkte: [\d.,]+ · erreichbar: [\d.,]+ – [\d.,]+/);
  await expect(blockedPanel.locator('tbody tr')).toHaveCount(3);
  await expect(blockedPanel.getByRole('button')).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/12-galaxie-schutz.png', fullPage: true });

  // Anfängerschutz abwarten: jetzt stehen Gegner unter den erreichbaren Zielen
  await ticks(page, 48);
  const target = targetsPanel.getByRole('row').filter({ hasText: 'angreifbar' }).first();
  await expect(target).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/13-galaxie-ziele.png', fullPage: true });
  const targetName = (await target.getByRole('cell').first().textContent())!;

  // Aufklärung
  await target.getByRole('button', { name: 'Spionage' }).click();
  await page.getByLabel('Anzahl Spione').fill('3');
  await page.getByRole('button', { name: 'Mission starten' }).click();
  await page.screenshot({ path: 'e2e-screenshots/10-spionage.png', fullPage: true });

  // Angriff mit allen Jägern
  await page.getByRole('row').filter({ hasText: targetName }).getByRole('button', { name: 'Angriff' }).click();
  await page.getByRole('row', { name: /Klauenjäger/ }).getByRole('button', { name: 'Alle' }).click();
  await page.screenshot({ path: 'e2e-screenshots/11-angriff.png', fullPage: true });
  await page.getByRole('button', { name: 'Flotte entsenden' }).click();

  await tab(page, 'Kommandozentrale').click();
  await expect(page.getByText(new RegExp(`→ ${targetName}`))).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/12-flotte.png', fullPage: true });

  // Ankunft und Kampf nach 10 Ticks (Drakoniden: 20 − 10)
  await ticks(page, 10);
  await tab(page, 'Berichte').click();
  await page.getByRole('button', { name: 'Kampf', exact: true }).click();
  const combat = page.getByRole('button', { name: new RegExp(`Angriff auf ${targetName}`) });
  await expect(combat).toBeVisible();
  await combat.click();
  await expect(page.getByText('Kampfkraft')).toBeVisible();
  await page.getByRole('button', { name: 'Spionage', exact: true }).click();
  await expect(page.getByText(new RegExp(`Aufklärung bei ${targetName}`))).toBeVisible();
  await page.getByRole('button', { name: 'Alle', exact: true }).click();
  await page.screenshot({ path: 'e2e-screenshots/13-berichte.png', fullPage: true });
});

test('Anfängerschutz vorzeitig beenden: Rückfrage, dann sofort Ziele', async ({ page }) => {
  await startGame(page);
  await tab(page, 'Galaxie').click();
  const targetsPanel = page.locator('.panel', { hasText: 'Erreichbare Ziele' });
  await expect(stat(page, 'Schutz')).toContainText('bis Tick 48');

  // Abbrechen lässt den Schutz bestehen
  await targetsPanel.getByRole('button', { name: 'Schutz jetzt beenden' }).click();
  await expect(targetsPanel.getByRole('alert')).toContainText('lässt sich nicht wieder einschalten');
  await page.screenshot({ path: 'e2e-screenshots/14-schutz-beenden.png', fullPage: true });
  await targetsPanel.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(targetsPanel.getByRole('alert')).toHaveCount(0);
  await expect(stat(page, 'Schutz')).toContainText('bis Tick 48');

  // Bestätigen beendet ihn sofort
  await targetsPanel.getByRole('button', { name: 'Schutz jetzt beenden' }).click();
  await targetsPanel.getByRole('button', { name: 'Ja, Schutz endgültig beenden' }).click();
  await expect(stat(page, 'Schutz')).not.toContainText('bis Tick');
  await expect(targetsPanel).not.toContainText('unter Anfängerschutz');
  await expect(targetsPanel.getByRole('button', { name: 'Schutz jetzt beenden' })).toHaveCount(0);

  // Die KI-Gegner sind noch geschützt; Meldung in den Berichten
  await tab(page, 'Berichte').click();
  await expect(page.getByText('Du hast deinen Anfängerschutz vorzeitig beendet')).toBeVisible();
});

test('Rangliste: Treemap mit Kachel je Imperium, eigenes umrandet, Tooltip und Legende', async ({ page }) => {
  await startGame(page);
  await tab(page, 'Rangliste').click();
  const map = page.locator('.empire-treemap');
  const tiles = map.locator('g.tile');
  await expect(tiles).toHaveCount(4);
  await expect(map.getByRole('img')).toHaveAttribute('aria-label', /^Größe der 4 Imperien nach Punkten: .+ hat den größten Anteil mit [\d,]+ %, dein Anteil beträgt [\d,]+ %$/);

  // Flächen absteigend wie die Tabelle; Kachelfarbe = Fraktionsfarbe
  const areas = await tiles.locator('rect.fill').evaluateAll((rects) =>
    rects.map((r) => Number(r.getAttribute('width')) * Number(r.getAttribute('height'))),
  );
  expect(areas).toEqual([...areas].sort((a, b) => b - a));
  await expect(map.locator('rect.race-fill-drakonid').first()).toHaveCSS('fill', 'rgb(255, 143, 90)');

  // Eigenes Imperium: Rahmen und Beschriftung
  const own = map.locator('g.tile.own');
  await expect(own).toHaveCount(1);
  await expect(own.locator('rect.own-ring')).toHaveCount(1);
  await expect(own.locator('text.label').first()).toContainText('E2E-Imperium · Du');

  // Tooltip beim Zeigen
  await own.locator('rect.fill').hover();
  await expect(map.locator('.chart-tooltip')).toContainText('E2E-Imperium');
  await expect(map.locator('.chart-tooltip')).toContainText(/Drakoniden · [\d.]+ Punkte \([\d,]+ %\)/);
  await page.screenshot({ path: 'e2e-screenshots/51-rangliste-treemap.png' });
  await page.mouse.move(0, 0);
  await expect(map.locator('.chart-tooltip')).toHaveCount(0);

  // Legende nennt jede vorkommende Rasse mit Farbfeld
  const legend = map.getByRole('list', { name: 'Rassen' }).locator('li');
  expect(await legend.count()).toBeGreaterThan(0);
  await expect(legend.filter({ hasText: 'Drakoniden' }).locator('.swatch')).toHaveCSS('background-color', 'rgb(255, 143, 90)');
});

test('Rangliste: alle Imperien nach Punkten, eigenes hervorgehoben', async ({ page }) => {
  await startGame(page);
  await tab(page, 'Rangliste').click();
  const panel = page.locator('.panel', { hasText: 'Rangliste' });
  const rows = panel.locator('tbody tr');
  await expect(rows).toHaveCount(4); // eigenes Imperium + 3 KI-Gegner (Standard)

  // Punkte absteigend, Plätze passend
  const scores = (await rows.locator('td:nth-child(4)').allTextContents()).map((s) => Number(s.replace(/\D/g, '')));
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
  await expect(rows.first().locator('td').first()).toHaveText('1.');

  // Rassen in ihrer Fraktionsfarbe: jede Rasse eine eigene Farbe
  const colors = new Map<string, string>();
  for (const race of await rows.locator('td[data-label="Rasse"] span').all()) {
    const name = (await race.textContent())!;
    const color = await race.evaluate((el) => getComputedStyle(el).color);
    expect(colors.get(name) ?? color).toBe(color);
    colors.set(name, color);
  }
  expect(new Set(colors.values()).size).toBe(colors.size);
  await expect(panel.locator('.race-drakonid').first()).toHaveCSS('color', 'rgb(255, 143, 90)');

  // Eigenes Imperium hervorgehoben und in der Kopfzeile
  const own = panel.locator('tbody tr[aria-current="true"]');
  await expect(own).toHaveCount(1);
  await expect(own).toContainText('E2E-Imperium');
  await expect(own).toContainText('Du');
  const ownRank = (await own.locator('td').first().textContent())!.replace('.', '');
  await expect(panel.getByText(`Dein Platz: ${ownRank} von 4`)).toBeVisible();
  await expect(rows.filter({ hasText: 'KI' })).toHaveCount(3);
  await page.screenshot({ path: 'e2e-screenshots/50-rangliste.png', fullPage: true });

  // Punkte ändern sich mit dem Spiel: gekaufte Quadranten erhöhen die eigenen Punkte, sobald sie angekommen sind
  const before = Number((await own.locator('td:nth-child(4)').textContent())!.replace(/\D/g, ''));
  await tab(page, 'Quadranten').click();
  await page.locator('.panel', { hasText: 'Quadranten annektieren' }).getByRole('button', { name: 'Annektieren' }).click();
  await ticks(page, 20); // ANNEX_TICKS
  await tab(page, 'Rangliste').click();
  await expect
    .poll(async () => Number((await own.locator('td:nth-child(4)').textContent())!.replace(/\D/g, '')))
    .toBeGreaterThan(before);
});
