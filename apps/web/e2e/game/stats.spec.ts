import { expect, test } from '../test';
import { allianceSession, loadSession } from '../fixtures';
import { openTab } from '../nav';
import { startGame, ticks } from './helpers';

// Einzelspiel: Verlauf und Rangliste
// Rein lokale Tests (eigene Seite, eigener localStorage, kein Server): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker und bestimmte die Dauer des Chromium-Jobs in CI.
test.describe.configure({ mode: 'parallel' });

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
  // Mausposition in Bildschirmkoordinaten: das Diagramm muss dafür sichtbar sein
  await svg.scrollIntoViewIfNeeded();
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

test('Rangliste: Treemap mit Kachel je Imperium, eigenes umrandet, Tooltip und Legende', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Rangliste');
  const map = page.locator('.empire-treemap');
  // Eigene Kachel ist eine Gruppe, fremde sind seit Phase 106 Links in die Galaxie
  const tiles = map.locator('.tile');
  await expect(tiles).toHaveCount(4);
  await expect(map.getByRole('group')).toHaveAttribute('aria-label', /^Größe der 4 Imperien nach Punkten: .+ hat den größten Anteil mit [\d,]+\s%, dein Anteil beträgt [\d,]+\s%$/);

  // Flächen absteigend wie die Tabelle; Kachelfarbe = Fraktionsfarbe
  const areas = await tiles.locator('rect.fill').evaluateAll((rects) =>
    rects.map((r) => Number(r.getAttribute('width')) * Number(r.getAttribute('height'))),
  );
  expect(areas).toEqual([...areas].sort((a, b) => b - a));
  await expect(map.locator('rect.race-fill.race-drakonid').first()).toHaveCSS('fill', 'rgb(255, 143, 90)');

  // Eigenes Imperium: Rahmen und Beschriftung
  const own = map.locator('g.tile.own');
  await expect(own).toHaveCount(1);
  await expect(own.locator('rect.own-ring')).toHaveCount(1);
  await expect(own.locator('text.label').first()).toContainText('E2E-Imperium · Du');

  // Tooltip beim Zeigen
  await own.locator('rect.fill').hover();
  await expect(map.locator('.chart-tooltip')).toContainText('E2E-Imperium');
  await expect(map.locator('.chart-tooltip')).toContainText(/Drakoniden · [\d.]+ Punkte \([\d,]+\s%\)/);
  await page.screenshot({ path: 'e2e-screenshots/51-rangliste-treemap.png' });
  await page.mouse.move(0, 0);
  await expect(map.locator('.chart-tooltip')).toHaveCount(0);

  // Legende nennt jede vorkommende Rasse mit Farbfeld
  const legend = map.getByRole('list', { name: 'Rassen' }).locator('li');
  expect(await legend.count()).toBeGreaterThan(0);
  await expect(legend.filter({ hasText: 'Drakoniden' }).locator('.swatch')).toHaveCSS('background-color', 'rgb(255, 143, 90)');
});

test('Rangliste: Klick auf eine fremde Kachel öffnet das Imperium in der Galaxie', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Rangliste');
  const map = page.locator('.empire-treemap');
  // Eigene Kachel ist kein Link, die drei KI-Gegner schon
  await expect(map.locator('g.tile.own')).toHaveCount(1);
  const links = map.getByRole('link', { name: /in der Galaxie öffnen$/ });
  await expect(links).toHaveCount(3);
  const first = links.first();
  const id = await first.getAttribute('data-empire');
  const name = (await first.getAttribute('aria-label'))!.replace(/^\d+\. Platz: (.+) – in der Galaxie öffnen$/, '$1');
  await first.locator('rect.fill').hover();
  await expect(map.locator('.chart-tooltip')).toContainText('Klicken: in der Galaxie öffnen');
  await first.locator('rect.fill').click();
  await expect(page).toHaveURL(new RegExp(`#galaxy/empire-${id}$`));
  const row = page.locator(`tr[data-empire="${id}"]`);
  await expect(row).toHaveClass(/highlight/);
  await expect(row).toContainText(name);
  await expect(row).toBeInViewport();
  await expect(page.locator('tr.highlight')).toHaveCount(1);

  // Tastatur: Enter auf einer Kachel öffnet sofort
  await openTab(page, 'Rangliste');
  const second = await links.nth(1).getAttribute('data-empire');
  await links.nth(1).focus();
  await expect(map.locator('.chart-tooltip')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`#galaxy/empire-${second}$`));
});

test('Rangliste: alle Imperien nach Punkten, eigenes hervorgehoben', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Rangliste');
  const panel = page.locator('.panel', { hasText: 'Rangliste' });
  const rows = panel.locator('tbody tr');
  await expect(rows).toHaveCount(4); // eigenes Imperium + 3 KI-Gegner (Standard)

  // Punkte absteigend, Plätze passend
  const scores = (await rows.locator('td[data-label="Punkte"]').allTextContents()).map((s) => Number(s.replace(/\D/g, '')));
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
  await expect(rows.first().locator('td').first()).toHaveText('1.');
  // Emblem der Rasse vor dem Namen (0.90.5), dekorativ: der Name bleibt der Zellentext
  await expect(rows.locator('td[data-label="Rasse"] [data-testid="race-emblem"]')).toHaveCount(4);
  await expect(rows.first().locator('td[data-label="Rasse"]')).toHaveText(/^\S/);

  // Spaltenkopf Quadranten als Kürzel „Q“ mit vollem Namen im Tooltip; die Zellen behalten den vollen Namen (0.90.0)
  const qHeader = panel.getByRole('columnheader', { name: 'Quadranten', exact: true });
  await expect(qHeader).toHaveText('Q');
  await expect(qHeader.locator('abbr')).toHaveAttribute('title', 'Quadranten');
  await expect(rows.first().locator('td[data-label="Quadranten"]')).toHaveText(/^[\d.]+$/);

  // Eigene Punkte mit Aufteilung (0.90.0), fremde ohne
  const ownRow = rows.filter({ has: page.locator('.tag', { hasText: 'Du' }) });
  await ownRow.getByRole('button', { name: /^Deine Punkte: [\d.]+ – Aufteilung anzeigen$/ }).click();
  const tip = page.getByRole('tooltip');
  for (const part of ['Quadranten: ', 'Einrichtungen: ', 'Schiffe: ', 'Forschung: ']) await expect(tip).toContainText(part);
  await expect(panel.getByRole('button', { name: /Aufteilung anzeigen/ })).toHaveCount(1);
  await page.keyboard.press('Escape');

  // Aufschlüsselung je Posten (0.107.0): eingeklappt, aufgeklappt mit Anzahl × Punkte; danach wieder zu
  const details = panel.locator('.score-details');
  await expect(details.locator('table')).toHaveCount(0);
  await details.getByText(/^Deine Punkte im Detail: [\d.]+$/).click();
  const quadrantItem = details.locator('table[data-group="quadrants"] tbody tr');
  await expect(quadrantItem.locator('td[data-label="Punkte je Stück"]')).toHaveText('10');
  const cell = async (label: string) => Number((await quadrantItem.locator(`td[data-label="${label}"]`).textContent())!.replace(/\D/g, ''));
  expect(await cell('Punkte')).toBe((await cell('Anzahl')) * 10);
  await expect(details.locator('table[data-group="buildings"] tbody tr').first()).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/107-punkte-im-detail.png', fullPage: true });
  await details.getByText(/^Deine Punkte im Detail/).click();
  await expect(details.locator('table')).toHaveCount(0);

  // Rassen in ihrer Fraktionsfarbe: jede Rasse eine eigene Farbe
  const colors = new Map<string, string>();
  for (const race of await rows.locator('td[data-label="Rasse"] span').all()) {
    const name = (await race.textContent())!;
    const color = await race.evaluate((el) => getComputedStyle(el).color);
    expect(colors.get(name) ?? color).toBe(color);
    colors.set(name, color);
  }
  expect(new Set(colors.values()).size).toBe(colors.size);
  await expect(panel.locator('.race-name.race-drakonid').first()).toHaveCSS('color', 'rgb(255, 143, 90)');

  // Eigenes Imperium hervorgehoben und in der Kopfzeile
  const own = panel.locator('tbody tr[aria-current="true"]');
  await expect(own).toHaveCount(1);
  await expect(own).toContainText('E2E-Imperium');
  await expect(own).toContainText('Du');
  const ownRank = (await own.locator('td').first().textContent())!.replace('.', '');
  await expect(panel.getByText(`Dein Platz: ${ownRank} von 4`)).toBeVisible();
  await expect(rows.filter({ hasText: 'KI' })).toHaveCount(3);
  // Angriffs-Status seit 0.81.1 nur als Etikett am Namen (zu Beginn ist niemand eingeschränkt)
  await expect(panel.getByRole('columnheader', { name: 'Angriffs-Status' })).toHaveCount(0);
  await expect(rows.locator('.siege')).toHaveCount(0);
  // Im Einzelspiel ohne Allianzen keine Allianz-Rangliste (Phase 117)
  await expect(page.getByRole('heading', { name: 'Allianzen' })).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/50-rangliste.png', fullPage: true });

  // Punkte ändern sich mit dem Spiel: gekaufte Quadranten erhöhen die eigenen Punkte, sobald sie angekommen sind
  const before = Number((await own.locator('td[data-label="Punkte"]').textContent())!.replace(/\D/g, ''));
  await openTab(page, 'Quadranten');
  await page.locator('.panel', { hasText: 'Quadranten annektieren' }).getByRole('button', { name: 'Annektieren' }).click();
  await ticks(page, 20); // ANNEX_TICKS
  await openTab(page, 'Rangliste');
  await expect
    .poll(async () => Number((await own.locator('td[data-label="Punkte"]').textContent())!.replace(/\D/g, '')))
    .toBeGreaterThan(before);
});

test('Allianz-Rangliste: Allianzen nach Punkten mit Quadranten und Mitgliedern, eigene hervorgehoben (Phase 117)', async ({ page }) => {
  const { session, me, ally, others } = allianceSession();
  await loadSession(page, session);
  await openTab(page, 'Rangliste');
  const panel = page.locator('.panel').filter({ has: page.getByRole('heading', { name: 'Allianzen' }) });
  const rows = panel.locator('tbody tr');
  await expect(rows).toHaveCount(2);
  // Summen aus der Imperiums-Rangliste: Punkte und Quadranten je Mitglied
  const empireRows = page.locator('table.ranking:not(.alliance-ranking) tbody tr');
  const numberIn = async (name: string, label: string) =>
    Number((await empireRows.filter({ hasText: name }).locator(`td[data-label="${label}"]`).textContent())!.replace(/\D/g, ''));
  const sum = async (ids: string[], label: string) => {
    let total = 0;
    for (const id of ids) total += await numberIn(session.state.empires[id]!.name, label);
    return total;
  };
  const nebel = rows.nth(0);
  const stern = rows.nth(1);
  await expect(nebel).toContainText('1.');
  await expect(nebel).toContainText('Nebelpakt [NP]');
  await expect(stern).toContainText('2.');
  await expect(stern).toContainText('Sternenbund [SB]');
  await expect(nebel.locator('td[data-label="Mitglieder"]')).toHaveText('2');
  await expect(stern.locator('td[data-label="Mitglieder"]')).toHaveText('2');
  const fmt = (n: number) => n.toLocaleString('de-DE');
  await expect(nebel.locator('td[data-label="Punkte"]')).toHaveText(fmt(await sum(others, 'Punkte')));
  await expect(stern.locator('td[data-label="Punkte"]')).toHaveText(fmt(await sum([me, ally], 'Punkte')));
  await expect(nebel.locator('td[data-label="Quadranten"]')).toHaveText(fmt(await sum(others, 'Quadranten')));
  await expect(stern.locator('td[data-label="Quadranten"]')).toHaveText(fmt(await sum([me, ally], 'Quadranten')));
  // Rückstand auf die bessere Allianz, eigene hervorgehoben und in der Kopfzeile
  await expect(nebel.locator('td[data-label="Rückstand"]')).toHaveText('–');
  await expect(stern.locator('td[data-label="Rückstand"]')).toHaveText('−' + fmt((await sum(others, 'Punkte')) - (await sum([me, ally], 'Punkte'))));
  await expect(stern).toHaveAttribute('aria-current', 'true');
  await expect(stern).toContainText('Deine');
  await expect(panel.getByText('Deine Allianz: Platz 2 von 2')).toBeVisible();
  await expect(stern.locator('td[data-label="Mitglieder"]')).toHaveAttribute('title', new RegExp('E2E-Imperium'));
  await panel.screenshot({ path: 'e2e-screenshots/117-allianz-rangliste.png' });
});

test('Rangliste: Mitglieder der eigenen Allianz hervorgehoben, auch im Panel der Kommandozentrale', async ({ page }) => {
  const { session, ally, others } = allianceSession();
  await loadSession(page, session);
  await openTab(page, 'Rangliste');
  const table = page.locator('table.ranking:not(.alliance-ranking)');
  const row = (id: string) => table.locator('tbody tr').filter({ hasText: session.state.empires[id]!.name });
  await expect(row(ally)).toHaveClass('ally');
  await expect(row(ally).getByText('Verbündet', { exact: true })).toBeVisible();
  // Nur das eigene Imperium ist die aktuelle Zeile, fremde Allianzen bleiben unmarkiert
  await expect(row(ally)).not.toHaveAttribute('aria-current', 'true');
  await expect(table.locator('tr.highlight')).toHaveCount(1);
  await expect(table.locator('tr.ally')).toHaveCount(1);
  for (const id of others) await expect(row(id)).not.toContainText('Verbündet');
  await table.screenshot({ path: 'e2e-screenshots/rangliste-verbuendete.png' });

  await openTab(page, 'Kommandozentrale');
  await page.getByRole('button', { name: 'Anordnen' }).click();
  await page.getByRole('button', { name: 'Rangliste anzeigen' }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  const excerpt = page.locator('table.ranking-excerpt');
  await expect(excerpt.locator('tr.ally')).toHaveCount(1);
  await expect(excerpt.locator('tr.ally')).toContainText('Verbündet');
});

test('Allianz-Info am Kürzel: Gründer, Platz und Mitglieder, auch in der Galaxie (0.97.1)', async ({ page }) => {
  const { session, me, ally, others } = allianceSession();
  const name = (id: string) => session.state.empires[id]!.name;
  await loadSession(page, session);
  await openTab(page, 'Rangliste');
  const ownRow = page.locator('table.ranking:not(.alliance-ranking) tbody tr').filter({ hasText: name(me) });
  await ownRow.getByRole('button', { name: 'Allianz-Info: Sternenbund [SB]' }).click();
  const tip = page.getByRole('tooltip');
  await expect(tip).toContainText('Sternenbund [SB]');
  await expect(tip).toContainText(`Gründer: ${name(me)}`);
  await expect(tip).toContainText('Platz 2 von 2 in der Allianz-Rangliste');
  await expect(tip).toContainText('Mitglieder (2):');
  await expect(tip.getByRole('listitem')).toHaveCount(2);
  await expect(tip).toContainText(name(ally));
  await page.screenshot({ path: 'e2e-screenshots/117b-allianz-info.png' });
  await page.keyboard.press('Escape');

  // Galaxie: das Kürzel steht auch bei nicht erreichbaren Imperien (eigener Anfängerschutz) und öffnet die Info
  await openTab(page, 'Galaxie');
  const enemyRow = page.locator('table.blocked tbody tr').filter({ hasText: name(others[0]!) });
  await enemyRow.getByRole('button', { name: 'Allianz-Info: Nebelpakt [NP]' }).click();
  await expect(page.getByRole('tooltip')).toContainText(`Gründer: ${name(others[0]!)}`);
  await expect(page.getByRole('tooltip')).toContainText('Platz 1 von 2');
});
