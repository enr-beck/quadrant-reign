import { expect, test } from './test';
import type { Locator, Page } from '@playwright/test';
import { NEWBIE_PROTECTION_TICKS, updateEmpire } from '@quadrant-reign/game-core';
import { basicReconSession, broodSession, intelHistorySession, fleetAndSpiesSession, fleetArrivingSession, fleetSession, hangarSession, loadSession, lostAttackSession, marketSession, missionSession, refinerySession, overCapacitySession, pioneerSession, reconSession, researchSlotsSession, researchTreeSession, repelledSpySession, spyPoolSession, siegeSession, specialShipSession, plunderSession, tracedSpySession } from './fixtures';
import { group, nav, nextTick, openMenu, openTab, resetStorage, startLocalGame, tab } from './nav';

// Rein lokale Tests (eigene Seite, eigener localStorage, kein Server): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker und bestimmte die Dauer des Chromium-Jobs in CI.
test.describe.configure({ mode: 'parallel' });

/** Startet ein neues Spiel mit festem Seed (reproduzierbar). */
const startGame = (page: Page, race = 'Drakoniden', seed = '7') => startLocalGame(page, { name: 'E2E-Imperium', race, seed });

const stat = (page: Page, label: string) =>
  page.locator('.stat').filter({ has: page.locator('.label', { hasText: new RegExp('^' + label + '$') }) }).locator('.value');
/**
 * Prüft, ob eine Zahl mit so vielen Stellen ganz ins Eingabefeld passt (Zahlenfelder zeigen keine Tausenderpunkte):
 * Textbreite in der Schrift des Feldes ≤ Innenbreite abzüglich Platz für die Pfeile des Zahlenfelds.
 */
async function expectFitsDigits(input: Locator, digits: number) {
  const fits = await input.evaluate((el, n) => {
    const cs = getComputedStyle(el);
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = cs.font;
    const text = '9'.repeat(n);
    const inner = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 20;
    return ctx.measureText(text).width <= inner;
  }, digits);
  expect(fits, `${digits}-stellige Zahl passt ins Feld`).toBe(true);
}

async function ticks(page: Page, n: number) {
  for (let i = 0; i < n; i++) await nextTick(page);
}

test('Startbildschirm: bis zu 15 KI-Gegner, Rassen je Gegner selbst wählen', async ({ page }) => {
  await resetStorage(page);
  await page.getByLabel('Name deines Imperiums').fill('E2E-Imperium');
  const opponents = page.getByLabel('Gegner (KI)');
  await expect(opponents.locator('option')).toHaveCount(13);
  await opponents.selectOption('8');
  // Reihum ist Standard; die Auswahl je Gegner erscheint erst bei „Selbst wählen“
  await expect(page.getByLabel('Rassen der Gegner')).toHaveValue('cycle');
  await expect(page.getByRole('group', { name: 'Rasse je Gegner' })).toHaveCount(0);
  await page.getByLabel('Rassen der Gegner').selectOption('custom');
  const perOpponent = page.getByRole('group', { name: 'Rasse je Gegner' }).getByRole('combobox');
  await expect(perOpponent).toHaveCount(8);
  await perOpponent.nth(0).selectOption({ label: 'Sylphen' });
  await perOpponent.nth(1).selectOption({ label: 'Sylphen' });
  await expect(perOpponent.nth(1)).toHaveValue('sylph');
  await page.screenshot({ path: 'e2e-screenshots/64-gegnerrassen.png', fullPage: true });
  await page.getByRole('button', { name: 'Spiel starten' }).click();
  await expect(page.getByRole('button', { name: /Nächster Tick/ })).toBeVisible();

  await openTab(page, 'Rangliste');
  const rows = page.locator('table.ranking tbody tr');
  await expect(rows).toHaveCount(9);
  // zwei gewählte Sylphen plus eine reihum, alle mit verschiedenen Zufallsnamen (Phase 76, eindeutig per Unit-Test)
  const sylphs = rows.filter({ has: page.locator('td[data-label="Rasse"]', { hasText: 'Sylphen' }) });
  await expect(sylphs).toHaveCount(3);
});

test('Gebäude bauen: Auftrag, Kosten, Fertigstellung', async ({ page }) => {
  await startGame(page);
  await expect(stat(page, 'Credits')).toHaveText('50.000');

  await openTab(page, 'Quadranten');
  const row = page.getByRole('row', { name: /Weltraumhafen/ });
  await row.getByLabel('Anzahl Weltraumhafen', { exact: true }).fill('2');
  await row.getByRole('button', { name: 'Bauen' }).click();
  // 2 × 2.400 Credits, Einrichtungen kosten seit Phase 73 kein Titanium
  await expect(stat(page, 'Credits')).toHaveText('45.200');
  await expect(stat(page, 'Titanium')).toHaveText('10.000');
  await expect(row.getByRole('cell').nth(3)).toHaveText('2'); // Im Bau

  await ticks(page, 20); // Bauzeit Weltraumhafen (STANDARD_BUILD_TICKS)
  await expect(row.getByRole('cell').nth(2)).toHaveText('12'); // Bestand
  await openTab(page, 'Kommandozentrale');
  await expect(page.getByText('2× Weltraumhafen fertiggestellt')).toBeVisible();
});

test('Rassenwahl: zehn Rassen, Nachteile nur bei der Nexium-Ausbeute; Lumen baut günstiger und forscht schneller, Sylphen bauen schneller', async ({ page }) => {
  await resetStorage(page);
  const races = page.locator('fieldset.races label.race');
  await expect(races).toHaveCount(10);
  // Phase 89: Drakoniden und Pyrarchen gewinnen weniger Nexium – die einzigen Nachteile
  await expect(page.locator('fieldset.races li.drawback')).toHaveCount(2);
  await expect(races.filter({ hasText: 'Drakoniden' }).locator('li.drawback')).toHaveCount(1);
  await expect(races.filter({ hasText: 'Sylphen' })).toContainText('−10 Ticks Bauzeit Einrichtungen und Quadranten');
  await expect(races.filter({ hasText: 'Terraner' })).toContainText('+15 % Recycling zerstörter Schiffe');
  // Boni der Vorlage ohne Mechanik: seit Phase 89 keine mehr
  await expect(page.locator('fieldset.races li.planned')).toHaveCount(0);
  await expect(races.filter({ hasText: 'Umbriten' })).toContainText(/80\s%\sgetarnte Angriffe/);
  await expect(races.filter({ hasText: 'Tech-Kollektiv' })).toContainText('Schiffsbrut: jeden Tick kostenlose Schiffe');
  await page.locator('fieldset.races').screenshot({ path: 'e2e-screenshots/38-rassenwahl.png' });

  await startGame(page, 'Lumen-Orden');
  await expect(page.getByText('E2E-Imperium · Lumen-Orden')).toBeVisible();
  await openTab(page, 'Quadranten');
  const row = page.getByRole('row', { name: /Weltraumhafen/ });
  await expect(row.getByRole('cell').nth(5)).toContainText('1.200'); // 2.400 Credits − 50 %
  await row.getByRole('button', { name: 'Bauen' }).click();
  await expect(stat(page, 'Credits')).toHaveText('48.800');
  await openTab(page, 'Forschung');
  await expect(page.getByText('Dauer je Stufe: 12 Ticks')).toBeVisible(); // 16 Ticks − 25 %
  await expect(page.getByRole('row', { name: /^Waffentechnologie/ })).toContainText('45.000'); // 60.000 − 25 %

  await startGame(page, 'Sylphen');
  await openTab(page, 'Quadranten');
  await page.getByRole('row', { name: /Weltraumhafen/ }).getByRole('button', { name: 'Bauen' }).click();
  await openTab(page, 'Kommandozentrale');
  await expect(page.locator('.panel', { hasText: 'In Arbeit' }).getByRole('listitem')).toHaveText(['1× Weltraumhafen – noch 10 Tick(s)']);
  // Die Zusammenfassung des Imperiums steht vor den Aufträgen (0.74.3)
  const firstPanel = page.locator('.panel').first();
  await expect(firstPanel.getByRole('heading', { level: 2 })).toContainText('Sylphen');
  await expect(firstPanel.getByRole('heading', { level: 3 })).toHaveText(['Ressourcen', 'Gebiet', 'Einrichtungen']);
});

test('mehrere Aufträge desselben Gebäudes im selben Tick erscheinen als eine Zeile', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Quadranten');
  const build = page.getByRole('row', { name: /Weltraumhafen/ }).getByRole('button', { name: 'Bauen' });
  for (let i = 0; i < 3; i++) await build.click();
  await nextTick(page);
  await build.click(); // neuer Tick → eigener Auftrag

  await openTab(page, 'Kommandozentrale');
  const orders = page.locator('.panel', { hasText: 'In Arbeit' }).getByRole('listitem');
  await expect(orders).toHaveText(['3× Weltraumhafen – noch 19 Tick(s)', '1× Weltraumhafen – noch 20 Tick(s)']);
  await page.locator('.panel', { hasText: 'In Arbeit' }).screenshot({ path: 'e2e-screenshots/30-auftraege.png' });
});

const panel = (page: Page, title: string) => page.locator('.panel', { has: page.getByRole('heading', { name: title, exact: true }) });

test('Quadranten, Werft und Forschung zeigen laufende Aufträge mit Restdauer', async ({ page }) => {
  await startGame(page);

  await openTab(page, 'Quadranten');
  // Bauten und Quadrantenkäufe in einer gemeinsamen Liste; leere Warteschlangen sind ausgeblendet
  const buildings = panel(page, 'Im Bau');
  await expect(buildings).toContainText('Keine Einrichtungen im Bau und keine Quadrantenkäufe unterwegs.');
  await expect(page.getByRole('heading', { name: /^Warteschlange:/ })).toHaveCount(0);
  await page.getByRole('row', { name: /Dock/ }).getByRole('button', { name: 'Bauen' }).click();
  await nextTick(page);
  await page.getByRole('row', { name: /Weltraumhafen/ }).getByLabel('Anzahl Weltraumhafen', { exact: true }).fill('2');
  await page.getByRole('row', { name: /Weltraumhafen/ }).getByRole('button', { name: 'Bauen' }).click();
  // Quadrantenkauf: sofort bezahlt, kommt nach 20 Ticks (ANNEX_TICKS)
  await page.locator('.panel', { hasText: 'Quadranten annektieren' }).getByRole('button', { name: 'Annektieren' }).click();
  await nextTick(page);
  // Was zuerst fertig wird, steht oben; Balken zeigt den Fortschritt
  await expect(buildings.getByRole('listitem')).toHaveText(['1× Dock noch 18 Tick(s)', '1 Quadrant(en) noch 19 Tick(s)', '2× Weltraumhafen noch 19 Tick(s)']);
  await expect(buildings.getByRole('meter', { name: 'Fortschritt: 1× Dock' })).toHaveAttribute('aria-valuenow', '2');
  await buildings.screenshot({ path: 'e2e-screenshots/34-im-bau-quadranten.png' });
  await openTab(page, 'Kommandozentrale');
  await expect(page.locator('.panel', { hasText: 'In Arbeit' }).getByRole('listitem').first()).toHaveText('1 Quadrant(en) – noch 19 Tick(s)');
  // Nach Art gruppiert (Feedback #25): eigene Überschrift und Liste je Art, leere Gruppen fehlen
  const inWork = page.locator('.panel', { has: page.getByRole('heading', { name: 'In Arbeit', exact: true }) });
  await expect(inWork.getByRole('heading', { level: 3 })).toHaveText(['Quadranten', 'Einrichtungen']);
  await expect(inWork.getByRole('list', { name: 'Quadranten' }).getByRole('listitem')).toHaveText(['1 Quadrant(en) – noch 19 Tick(s)']);
  await expect(inWork.getByRole('list', { name: 'Einrichtungen' }).getByRole('listitem')).toHaveCount(2);
  await inWork.screenshot({ path: 'e2e-screenshots/30b-in-arbeit-gruppiert.png' });
  await openTab(page, 'Quadranten');

  await openTab(page, 'Werft & Flotte');
  const ships = panel(page, 'Schiffe im Bau');
  await expect(ships).toContainText('Keine Schiffe im Bau.');
  await page.getByRole('row', { name: /Klauenjäger/ }).getByRole('button', { name: 'Bauen' }).click();
  await expect(ships.getByRole('listitem')).toHaveText([/^1× Klauenjäger noch \d+ Tick\(s\)$/]);
  await page.screenshot({ path: 'e2e-screenshots/35-im-bau-werft.png', fullPage: true });

  await ticks(page, 20); // alle Bauaufträge und der Quadrantenkauf fertig, genug Credits für die Forschung
  await openTab(page, 'Forschung');
  await researchRow(page, 'Tiefenbohrer').getByRole('button', { name: 'Erforschen' }).click();
  await nextTick(page);
  await expect(page.locator('.in-progress li')).toHaveText(['Tiefenbohrer, Stufe 1 noch 15 Tick(s)']);
  await page.locator('.panel').first().screenshot({ path: 'e2e-screenshots/36-in-arbeit-forschung.png' });

  // Fertige Aufträge verschwinden aus der Liste; der gekaufte Quadrant ist angekommen
  await openTab(page, 'Quadranten');
  await expect(buildings).toContainText('Keine Einrichtungen im Bau und keine Quadrantenkäufe unterwegs.');
  await openTab(page, 'Kommandozentrale');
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
  await openTab(page, 'Quadranten');
  const queue = page.getByRole('list', { name: 'Warteschlange: Einrichtungen' });
  await expect(queue).toHaveCount(0); // leere Warteschlange ausgeblendet

  const dock = page.getByRole('row', { name: /^Dock/ });
  await dock.getByLabel('Anzahl Dock', { exact: true }).fill('2');
  await dock.getByRole('button', { name: 'Einreihen' }).click();
  const port = page.getByRole('row', { name: /Weltraumhafen/ });
  await port.getByRole('button', { name: 'Einreihen' }).click();
  await expect(queue.getByRole('listitem')).toHaveCount(2);
  await expect(queue.getByRole('listitem').first()).toContainText('2× Dock');
  await expect(queue.getByRole('listitem').first()).toContainText('startet mit dem nächsten Tick');
  await expect(queue.getByRole('listitem').nth(1)).toContainText('startet nach dem Eintrag darüber');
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
  await openTab(page, 'Kommandozentrale');
  await expect(page.getByText('Warteschlange: 1× Weltraumhafen gestartet')).toBeVisible();

  // Forschung: zwei Stufen vormerken, die erste wartet auf Credits
  await openTab(page, 'Forschung');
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

test('Warteschlangen leeren: Rückfrage, Abbrechen und alle Einträge auf einmal entfernen', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Quadranten');
  for (const name of [/^Dock/, /Weltraumhafen/, /Titanium-Mine/]) {
    await page.getByRole('row', { name }).getByRole('button', { name: 'Einreihen' }).click();
  }
  const queue = page.getByRole('list', { name: 'Warteschlange: Einrichtungen' });
  await expect(queue.getByRole('listitem')).toHaveCount(3);

  // Abbrechen lässt alles stehen
  await page.getByRole('button', { name: 'Warteschlange: Einrichtungen leeren' }).click();
  await expect(page.getByRole('alert')).toHaveText('Alle 3 Einträge aus dieser Warteschlange entfernen? Bezahlt ist noch nichts, es geht also nichts verloren.');
  await page.screenshot({ path: 'e2e-screenshots/16-warteschlange-leeren.png', fullPage: true });
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(queue.getByRole('listitem')).toHaveCount(3);

  // Eingeklappt: die Rückfrage öffnet das Panel vorübergehend und ist sichtbar; Abbrechen klappt es wieder ein
  const toggle = page.getByRole('button', { name: 'Warteschlange: Einrichtungen', exact: true });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('button', { name: 'Warteschlange: Einrichtungen leeren' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Alle entfernen' })).toBeVisible();
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(queue).toHaveCount(0);
  await toggle.click();
  await expect(queue.getByRole('listitem')).toHaveCount(3);

  // Bestätigen entfernt alle; die leere Warteschlange verschwindet hier ganz
  await page.getByRole('button', { name: 'Warteschlange: Einrichtungen leeren' }).click();
  await page.getByRole('button', { name: 'Alle entfernen' }).click();
  await expect(queue).toHaveCount(0);
  await expect(stat(page, 'Credits')).toHaveText('50.000');

  // Quadranten-Warteschlange getrennt
  await page.getByLabel('Anzahl Quadranten', { exact: true }).fill('3');
  const annexPanel = page.locator('.panel').filter({ hasText: 'Quadranten annektieren' });
  await annexPanel.getByRole('button', { name: 'Einreihen' }).click();
  await annexPanel.getByRole('button', { name: 'Einreihen' }).click();
  await expect(page.getByRole('list', { name: 'Warteschlange: Quadranten' }).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Warteschlange: Quadranten leeren' }).click();
  await page.getByRole('button', { name: 'Alle entfernen' }).click();
  await expect(page.getByRole('list', { name: 'Warteschlange: Quadranten' })).toHaveCount(0);

  // Forschung: leere Warteschlange bleibt sichtbar, aber ohne Knopf
  await openTab(page, 'Forschung');
  const weapons = page.getByRole('row', { name: /^Waffentechnologie/ });
  await weapons.getByRole('button', { name: 'Einreihen' }).click();
  await weapons.getByRole('button', { name: 'Einreihen' }).click();
  await page.getByRole('button', { name: 'Warteschlange: Forschung leeren' }).click();
  await page.getByRole('button', { name: 'Alle entfernen' }).click();
  await expect(page.getByText('Nichts eingereiht.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Warteschlange: Forschung leeren' })).toHaveCount(0);
});

test('Pionierprogramm: Rate in den Quadranten, neuer Quadrant mit Meldung', async ({ page }) => {
  await loadSession(page, pioneerSession().session);
  await openTab(page, 'Quadranten');
  const annex = page.locator('.panel', { hasText: 'Quadranten annektieren' });
  // Stufe 10 bei 50 Quadranten: 1 / (1 + 50 / 500) ≈ 0,91 je Tick; ein halber ist schon erschlossen
  await expect(annex).toContainText('Pioniere erschließen 0,91 Quadranten pro Tick – der nächste in etwa 1 Tick(s).');
  await page.screenshot({ path: 'e2e-screenshots/60-pionierprogramm.png', fullPage: true });
  await nextTick(page);
  await expect(stat(page, 'Quadranten')).toHaveText('51');
  await openTab(page, 'Berichte');
  await expect(page.getByText('Pioniere haben 1 neue(n) Quadranten erschlossen')).toBeVisible();
  await openTab(page, 'Forschung');
  await expect(researchRow(page, 'Pionierprogramm')).toContainText('+0,1 Quadranten pro Tick und Stufe, weniger bei großen Imperien');
});

test('Schiffe einreihen: Knopf bleibt stehen, Warteschlange und Bauliste einklappbar', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Werft & Flotte');
  const add = page.getByRole('row', { name: /Klauenjäger/ }).getByRole('button', { name: 'Einreihen' });
  const queue = page.getByRole('list', { name: 'Warteschlange: Schiffe' });
  const y = async () => (await add.boundingBox())!.y;
  const before = await y();
  for (let i = 1; i <= 6; i++) {
    await add.click();
    await expect(queue.getByRole('listitem')).toHaveCount(i);
    expect(Math.abs((await y()) - before)).toBeLessThan(1); // die Seite scrollt mit: neue Einträge darüber schieben den Knopf nicht weg
  }
  const build = page.getByRole('row', { name: /Schuppenfregatte/ }).getByRole('button', { name: 'Bauen' });
  const buildY = (await build.boundingBox())!.y;
  await build.click(); // „Schiffe im Bau“ darüber wächst
  await expect(page.getByText('Keine Schiffe im Bau.')).toHaveCount(0);
  expect(Math.abs((await build.boundingBox())!.y - buildY)).toBeLessThan(1);
  await page.screenshot({ path: 'e2e-screenshots/14b-warteschlange-schiffe.png', fullPage: true });

  // Einklappen über die Überschrift; Füllstand bleibt sichtbar, Zustand gilt nach dem Neuladen
  const toggle = page.getByRole('button', { name: 'Warteschlange: Schiffe', exact: true });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(queue).toHaveCount(0);
  await expect(panel(page, 'Warteschlange: Schiffe')).toContainText('6 von 10');
  await page.getByRole('button', { name: 'Schiffe im Bau', exact: true }).click();
  await expect(page.getByText('Keine Schiffe im Bau.')).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/14c-eingeklappt.png', fullPage: true });
  await page.reload();
  await openTab(page, 'Werft & Flotte');
  await expect(queue).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Schiffe im Bau', exact: true })).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('button', { name: 'Warteschlange: Schiffe', exact: true }).click();
  await expect(queue.getByRole('listitem')).toHaveCount(6);

  // Quadranten: die leere Warteschlange ist ausgeblendet und erscheint beim ersten Einreihen – der Knopf bleibt trotzdem stehen
  await openTab(page, 'Quadranten');
  const dock = page.getByRole('row', { name: /^Dock/ }).getByRole('button', { name: 'Einreihen' });
  const dockY = (await dock.boundingBox())!.y;
  await dock.click();
  await expect(page.getByRole('list', { name: 'Warteschlange: Einrichtungen' }).getByRole('listitem')).toHaveCount(1);
  expect(Math.abs((await dock.boundingBox())!.y - dockY)).toBeLessThan(1);
});

test('Max wählt die höchstmögliche Anzahl für Schiffe, Gebäude und Quadranten', async ({ page }) => {
  await startGame(page);

  // Schiffe: Max bauen – danach ist das Limit (Kapazität oder Ressourcen) erreicht
  await openTab(page, 'Werft & Flotte');
  const shipRow = page.getByRole('row', { name: /Klauenjäger/ });
  expect(await pickMax(shipRow, 'Anzahl Klauenjäger')).toBeGreaterThan(1);
  await page.screenshot({ path: 'e2e-screenshots/41-max-werft.png', fullPage: true });
  await shipRow.getByRole('button', { name: 'Bauen' }).click();
  await expectNoMax(shipRow, 'Anzahl Klauenjäger');

  // Gebäude (neues Spiel, da Max alle Ressourcen nutzt): Max setzen, bauen – danach geht keines mehr
  await startGame(page);
  await openTab(page, 'Quadranten');
  const row = page.getByRole('row', { name: /Titanium-Mine/ });
  const built = await pickMax(row, 'Anzahl Titanium-Mine');
  expect(built).toBeGreaterThan(0);
  await page.screenshot({ path: 'e2e-screenshots/40-max-quadranten.png', fullPage: true });
  await row.getByRole('button', { name: 'Bauen' }).click();
  await expect(row.getByRole('cell').nth(3)).toHaveText(String(built)); // Im Bau
  await expectNoMax(row, 'Anzahl Titanium-Mine');

  // Quadranten (neues Spiel): Max kaufen – danach reicht es für keinen weiteren
  await startGame(page);
  await openTab(page, 'Quadranten');
  const annexPanel = page.locator('.panel', { hasText: 'Quadranten annektieren' });
  expect(await pickMax(annexPanel, 'Anzahl Quadranten')).toBeGreaterThan(0);
  await annexPanel.getByRole('button', { name: 'Annektieren' }).click();
  await expectNoMax(annexPanel, 'Anzahl Quadranten');
});

test('gesperrte Aktionen zeigen den Grund', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Forschung');
  const button = researchRow(page, 'Waffentechnologie').getByRole('button', { name: 'Erforschen' });
  await expect(button).toBeDisabled();
  await expect(button).toHaveAttribute('title', 'Nicht genug Credits');

  await openTab(page, 'Quadranten');
  await page.getByLabel('Anzahl Quadranten', { exact: true }).fill('500');
  await expect(page.getByText('Nicht genug Credits')).toBeVisible();
});

test('Forschungsbaum: Ebenen, Voraussetzungen und Start einer Forschung', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Forschung');
  for (const tier of ['Ebene 1', 'Ebene 2', 'Ebene 3']) {
    await expect(page.locator('.panel h2', { hasText: tier })).toBeVisible();
  }
  await expect(page.getByText('Gerade läuft keine Forschung.')).toBeVisible();

  // Ebene 2 ist gesperrt und nennt die fehlende Vorstufe
  const shields = researchRow(page, 'Verstärkte Schilde');
  await expect(shields).toHaveClass(/locked/);
  await expect(shields.locator('td[data-label="Voraussetzung"]')).toHaveText('Verteidigungsgürtel 2');
  await expect(shields.getByRole('button', { name: 'Erforschen' })).toHaveAttribute('title', 'Voraussetzungen noch nicht erfüllt');
  await expect(shields.locator('td[data-label="Stufe"]')).toHaveText('0 / 10');

  // Nach ein paar Ticks reichen die Credits für eine Forschung der Ebene 1
  await ticks(page, 5);
  const drilling = researchRow(page, 'Tiefenbohrer');
  await drilling.getByRole('button', { name: 'Erforschen' }).click();
  await expect(page.locator('.in-progress li')).toHaveText('Tiefenbohrer, Stufe 1 noch 16 Tick(s)');
  await expect(drilling).toHaveClass(/highlight/);
  await page.screenshot({ path: 'e2e-screenshots/06-forschung.png', fullPage: true });
});

test('Forschungsplätze: volle Ebene 3 sperrt neue Forschungen, Aufgeben mit Rückfrage macht einen Platz frei', async ({ page }) => {
  await loadSession(page, researchSlotsSession().session);
  await openTab(page, 'Forschung');
  const tier3 = page.locator('.panel').filter({ has: page.getByRole('heading', { name: 'Ebene 3' }) });
  await expect(tier3.locator('.research-slots')).toHaveText('Plätze: 4 / 4');
  await expect(tier3.locator('.research-slots')).toHaveClass(/full/);
  const salvage = researchRow(page, 'Bergungsteams');
  await expect(salvage).toHaveClass(/locked/);
  await expect(salvage.getByRole('button', { name: 'Erforschen' })).toBeDisabled();
  await expect(salvage.getByRole('button', { name: 'Erforschen' })).toHaveAttribute('title', /Alle Plätze dieser Ebene sind belegt/);
  await expect(salvage.getByRole('button', { name: 'Aufgeben' })).toHaveCount(0);
  // Begonnene lassen sich weiter ausbauen
  await expect(researchRow(page, 'Hyperraumantrieb').getByRole('button', { name: 'Erforschen' })).toBeEnabled();

  const hyperdrive = researchRow(page, 'Hyperraumantrieb');
  await hyperdrive.getByRole('button', { name: 'Aufgeben' }).click();
  await expect(hyperdrive.getByRole('alert')).toHaveText('Hyperraumantrieb (Stufe 3) endgültig aufgeben? Nichts wird erstattet.');
  await page.screenshot({ path: 'e2e-screenshots/62-forschung-aufgeben.png', fullPage: true });
  await hyperdrive.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(hyperdrive).toContainText('3 / 10');

  await hyperdrive.getByRole('button', { name: 'Aufgeben' }).click();
  await hyperdrive.getByRole('button', { name: 'Ja, aufgeben' }).click();
  await expect(hyperdrive).toContainText('0 / 10');
  await expect(hyperdrive.getByRole('button', { name: 'Aufgeben' })).toHaveCount(0);
  await expect(tier3.locator('.research-slots')).toHaveText('Plätze: 3 / 4');
  await expect(salvage.getByRole('button', { name: 'Erforschen' })).toBeEnabled();
  await salvage.getByRole('button', { name: 'Erforschen' }).click();
  await expect(tier3.locator('.research-slots')).toHaveText('Plätze: 4 / 4');
  await expect(researchRow(page, 'Hyperraumantrieb').getByRole('button', { name: 'Erforschen' })).toBeDisabled();

  // Im Baum: volle Ebene, gesperrte Knoten
  await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Baum' }).click();
  const tree = page.getByRole('group', { name: 'Forschungsbaum' });
  await expect(tree.locator('.research-slots[data-tier="3"]')).toHaveText('Plätze: 4 / 4');
  await expect(tree.getByRole('button', { name: /^Hyperraumantrieb/ })).toHaveClass(/full/);
  await expect(tree.getByRole('button', { name: /^Hyperraumantrieb/ })).toHaveAttribute('title', 'Alle Plätze der Ebene belegt');
  await page.screenshot({ path: 'e2e-screenshots/63-forschungsbaum-plaetze.png', fullPage: true });
});

test('Große Zahlen: abgekürzt mit genauer Zahl als Tooltip, Antippen schaltet um', async ({ page }) => {
  // 1.000.000 Credits (researchTreeSession)
  await loadSession(page, researchTreeSession().session);
  const credits = page.locator('.statusbar .stat').filter({ hasText: 'Credits' }).locator('.value .num-short');
  await expect(credits).toHaveText('1 M');
  await expect(credits).toHaveAttribute('title', 'Genau: 1.000.000');
  await credits.click();
  await expect(credits).toHaveText('1.000.000');
  await credits.press('Enter');
  await expect(credits).toHaveText('1 M');
  // Kleine Zahlen bleiben genau und ohne Umschalter
  await expect(page.locator('.statusbar .stat').filter({ hasText: 'Titanium' }).locator('.value .num-short')).toHaveCount(0);
});

test('Forschung als Baum: Linien zeigen erfüllte und offene Voraussetzungen, Auswahl startet Forschung', async ({ page }) => {
  await loadSession(page, researchTreeSession().session);
  await openTab(page, 'Forschung');
  const views = page.getByRole('group', { name: 'Ansicht' });
  await expect(views.getByRole('button', { name: 'Tabelle' })).toHaveAttribute('aria-pressed', 'true');
  await views.getByRole('button', { name: 'Baum' }).click();

  const tree = page.getByRole('group', { name: 'Forschungsbaum' });
  for (const tier of ['Ebene 1', 'Ebene 2', 'Ebene 3']) await expect(tree.getByRole('heading', { name: tier })).toBeVisible();
  // 24 Voraussetzungen (Phase 89: Tiefenbohrer 3 → Nexium-Synthese, Phase 92: Nexium-Synthese 2 → Sonderprojekte): erfüllt sind Tiefenbohrer 2 (dreimal) und Wirtschaftsentwicklung 2 (Siedlungslogistik)
  await expect(tree.locator('path.research-edge')).toHaveCount(24);
  await expect(tree.locator('path.research-edge.met')).toHaveCount(4);
  for (const edge of ['deepDrilling>modularShipyards', 'deepDrilling>extendedCapacity', 'deepDrilling>dockExtension', 'economicDevelopment>settlementLogistics']) {
    await expect(tree.locator(`path[data-edge="${edge}"]`)).toHaveClass(/met/);
  }
  await expect(tree.locator('path[data-edge="modularShipyards>hyperdrive"]')).not.toHaveClass(/met/);
  await expect(tree.locator('path[data-edge="settlementLogistics>pioneerProgram"]')).not.toHaveClass(/met/);
  await expect(tree.locator('path[data-edge="settlementLogistics>colonialAdministration"]')).not.toHaveClass(/met/);
  // Phase 58: Die Ebene-2-Sackgassen führen jetzt zu neuen Ebene-3-Forschungen
  for (const edge of [
    'reinforcedShields>planetaryBulwarks', 'extendedCapacity>planetaryBulwarks', 'reinforcedShields>salvageTeams', 'weaponTech>salvageTeams',
    'dockExtension>carrierDocks', 'extendedCapacity>carrierDocks', 'weaponTech>invasionDoctrine', 'reinforcedShields>invasionDoctrine',
  ]) {
    await expect(tree.locator(`path[data-edge="${edge}"]`)).not.toHaveClass(/met/);
  }

  const node = (name: string) => tree.getByRole('button', { name: new RegExp(`^${name}`) });
  await expect(node('Hyperraumantrieb')).toHaveClass(/locked/);
  for (const name of ['Planetare Bollwerke', 'Bergungsteams', 'Orbitale Trägerdocks', 'Invasionsdoktrin']) await expect(node(name)).toHaveClass(/locked/);
  await expect(node('Modulare Werften')).toHaveClass(/open/);
  await expect(node('Modulare Werften')).toContainText('1 / 10');
  // Kosten der nächsten Stufe stehen im Knoten, auch bei gesperrten Forschungen
  // ab 100.000 abgekürzt (0.61.1), z. B. „187,5 k Cr“
  await expect(node('Modulare Werften').locator('.research-node-cost')).toHaveText(/^[\d.,]+(\s[kMBTQ])? Cr$/);
  await expect(node('Hyperraumantrieb').locator('.research-node-cost')).toHaveText(/^[\d.,]+(\s[kMBTQ])? Cr$/);

  // Auswahl zeigt die Zeile mit Kosten und Knöpfen darunter
  await node('Hyperraumantrieb').click();
  const selected = page.locator('table.research-selected tbody tr');
  await expect(selected.locator('td').first()).toHaveText('Hyperraumantrieb');
  await expect(selected.locator('td[data-label="Voraussetzung"]')).toHaveText('Modulare Werften 3');
  await expect(selected.getByRole('button', { name: 'Erforschen' })).toBeDisabled();
  await node('Modulare Werften').click();
  await selected.getByRole('button', { name: 'Erforschen' }).click();
  await expect(node('Modulare Werften')).toHaveClass(/running/);
  await page.screenshot({ path: 'e2e-screenshots/61-forschungsbaum.png', fullPage: true });

  // Die Wahl der Ansicht bleibt nach dem Neuladen erhalten
  await page.reload();
  await openTab(page, 'Forschung');
  await expect(page.getByRole('group', { name: 'Forschungsbaum' })).toBeVisible();
});

test('Aufträge: Tutorial-Auftrag erfüllen, Belohnung und nächster Auftrag', async ({ page }) => {
  await startGame(page);
  const quest = page.locator('.panel', { hasText: /Aufträge · \d+ von \d+ erledigt/ });
  await expect(quest.getByRole('heading')).toHaveText(/Aufträge · 0 von \d+ erledigt/);
  await expect(quest).toContainText('Tutorial');
  await expect(quest).toContainText('Baue 5 weitere Weltraumhäfen');
  await expect(quest).toContainText('0 / 5');
  await page.screenshot({ path: 'e2e-screenshots/07-auftrag.png', fullPage: true });

  // „Hingehen“ öffnet die passende Ansicht
  await quest.getByRole('button', { name: 'Hingehen' }).click();
  await expect(tab(page, 'Quadranten')).toHaveAttribute('aria-current', 'page');
  const row = page.getByRole('row', { name: /Weltraumhafen/ });
  await row.getByLabel('Anzahl Weltraumhafen', { exact: true }).fill('5');
  await row.getByRole('button', { name: 'Bauen' }).click();

  await ticks(page, 20); // Bauzeit Weltraumhafen (STANDARD_BUILD_TICKS)
  await openTab(page, 'Kommandozentrale');
  await expect(quest.getByRole('heading')).toHaveText(/Aufträge · 1 von \d+ erledigt/);
  await expect(quest.locator('.quest')).toHaveCount(1);
  await expect(quest).toContainText('Baue 3 weitere Titanium-Minen');
  await expect(page.locator('main').getByText('Neuer Auftrag: Baue 3 weitere Titanium-Minen')).toBeVisible();
  await expect(page.locator('main').getByText(/Auftrag erfüllt: Baue 5 weitere Weltraumhäfen – Belohnung 15\.000 Cr/)).toBeVisible();
});

test('Neue Tutorial-Aufträge: Warteschlange, Markt und Verteidigung (Phase 55)', async ({ page }) => {
  await loadSession(page, missionSession('queueOrder').session);
  const quest = page.locator('.panel', { hasText: /Aufträge · \d+ von \d+ erledigt/ });
  await expect(quest.getByRole('heading')).toHaveText('Aufträge · 2 von 22 erledigt');
  await expect(quest).toContainText('Reihe einen Auftrag in eine Warteschlange ein');
  await quest.getByRole('button', { name: 'Hingehen' }).click();
  await expect(tab(page, 'Quadranten')).toHaveAttribute('aria-current', 'page');
  await page.getByRole('row', { name: /^Dock/ }).getByRole('button', { name: 'Einreihen' }).click();
  await nextTick(page);
  await openTab(page, 'Kommandozentrale');
  await expect(page.getByText(/Auftrag erfüllt: Reihe einen Auftrag in eine Warteschlange ein – Belohnung 5\.000 Cr/)).toBeVisible();
  await expect(quest).toContainText('Annektiere 10 weitere Quadranten');

  // Markt-Auftrag führt zum Markt
  await loadSession(page, missionSession('firstTrade').session);
  await expect(quest).toContainText('Handle am Markt');
  await quest.getByRole('button', { name: 'Hingehen' }).click();
  await expect(tab(page, 'Markt')).toHaveAttribute('aria-current', 'page');

  // Verteidigung: Fortschritt zeigt die aktuelle Verteidigungskraft, Hingehen führt zur Werft
  await loadSession(page, missionSession('defendEmpire').session);
  await expect(quest).toContainText('Erreiche eine Verteidigungskraft von 5.000');
  await expect(quest).toContainText(/[\d.]+ \/ 5.000/);
  await expect(quest).toContainText('170.000 Cr');
  await page.screenshot({ path: 'e2e-screenshots/62-auftrag-verteidigung.png', fullPage: true });
  await quest.getByRole('button', { name: 'Hingehen' }).click();
  await expect(tab(page, 'Werft & Flotte')).toHaveAttribute('aria-current', 'page');
});

test('Mehrere Aufträge nach dem Tutorial, neue Auftragsziele und Statistik (Phase 56)', async ({ page }) => {
  await loadSession(page, missionSession('reach100Quadrants').session);
  const quest = page.locator('.panel', { hasText: /Aufträge · \d+ von \d+ erledigt/ });
  await expect(quest.getByRole('heading')).toHaveText('Aufträge · 11 von 22 erledigt');
  await expect(quest).not.toContainText('Tutorial');
  // Fünf offen, aber nur einer sichtbar: ‹ und › blättern, am Ende geht es von vorn los (0.60.3)
  const items = quest.locator('.quest');
  const position = quest.getByRole('group', { name: 'Aufträge durchblättern' });
  const next = position.getByRole('button', { name: 'Nächster Auftrag' });
  await expect(items).toHaveCount(1);
  await expect(position).toContainText('Auftrag 1 von 5');
  await expect(items).toContainText('Erreiche 100 Quadranten');
  await next.click();
  await expect(position).toContainText('Auftrag 2 von 5');
  await expect(items).toContainText('Baue 3 Nanitenfabriken');
  await expect(items).toContainText('20.000 Cr');
  await page.screenshot({ path: 'e2e-screenshots/63-mehrere-auftraege.png', fullPage: true });
  await position.getByRole('button', { name: 'Vorheriger Auftrag' }).click();
  await position.getByRole('button', { name: 'Vorheriger Auftrag' }).click();
  await expect(position).toContainText('Auftrag 5 von 5');
  await expect(items).toContainText('Wehre einen Angriff ab');
  await next.click();
  await expect(position).toContainText('Auftrag 1 von 5');
  await position.getByRole('button', { name: 'Vorheriger Auftrag' }).click();

  // Jeder Auftrag führt in seine Ansicht: Abwehr in die Berichte mit der Statistik
  await items.getByRole('button', { name: 'Hingehen' }).click();
  await expect(tab(page, 'Berichte')).toHaveAttribute('aria-current', 'page');
  const stats = page.locator('.panel', { hasText: 'Statistik' });
  await expect(stats.getByRole('columnheader')).toHaveText(['Art', 'Gesamt', 'Für dich erfolgreich', 'Für dich verloren']);
  await expect(stats.getByRole('row', { name: /^Deine Angriffe 0 0 0$/ })).toBeVisible();
  await expect(stats.getByRole('row', { name: /^Spionage gegen dich \(bemerkt\) 0 0 0$/ })).toBeVisible();

  // Später: Spionageabwehr in der Werft
  await loadSession(page, missionSession('spyDefense').session);
  const spy = items.filter({ hasText: 'Erreiche eine Spionageabwehr von 2.500' });
  for (let i = 0; i < 6 && !(await spy.isVisible()); i++) await next.click();
  await expect(spy).toContainText(/[\d.]+ \/ 2.500/);
  await spy.getByRole('button', { name: 'Hingehen' }).click();
  await expect(tab(page, 'Werft & Flotte')).toHaveAttribute('aria-current', 'page');
});

test('Werft erklärt effektive Schiffswerte, Hilfe zeigt Formeln und eigene Dauern', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Werft & Flotte');
  const row = page.getByRole('row', { name: /Klauenjäger/ });
  // Seit 0.60.4: kein ⓘ am Namen, jeder Wert erklärt sich selbst (Überfahren, Klick, Tastatur)
  await expect(row.getByRole('button', { name: /^Effektive Werte/ })).toHaveCount(0);
  const tip = page.getByRole('tooltip');
  const attack = row.getByRole('button', { name: /^Angriff Klauenjäger: [\d.,]+ – Herkunft anzeigen$/ });
  await attack.hover();
  await expect(tip).toContainText(/Angriff: [\d.,]+ → [\d.,]+/);
  await expect(tip).toContainText('Boni werden multipliziert');
  // Die Zelle zeigt den endgültigen Wert, wie im Tooltip
  const shown = (await attack.innerText()).trim();
  await expect(tip).toContainText(`→ ${shown}`);
  await tip.screenshot({ path: 'e2e-screenshots/65-schiffswerte.png' });
  await row.getByRole('button', { name: /^Verteidigung Klauenjäger: / }).hover();
  await expect(tip).toHaveCount(1);
  await expect(tip).toContainText('Verteidigung:');
  await row.getByRole('button', { name: /^Kosten je Stück Klauenjäger: / }).hover();
  await expect(tip).toContainText('Kosten:');
  await page.mouse.move(0, 0);
  await expect(tip).toHaveCount(0);
  const time = row.getByRole('button', { name: /^Bauzeit Klauenjäger: / });
  await time.focus();
  await page.keyboard.press('Enter');
  await expect(tip).toContainText('Bauzeit:');
  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);

  await openTab(page, 'Hilfe');
  const formulas = page.locator('#help-formulas');
  await expect(formulas).toContainText('Formeln & Zeiten');
  await expect(formulas).toContainText(/Angriffsflotte \d+ Ticks je Richtung/);
  await expect(formulas).toContainText('Punkte: Quadranten × 10');
  await formulas.screenshot({ path: 'e2e-screenshots/66-formeln.png' });
});

test('Benachrichtigungen: Hinweis zum Kampf, Bericht öffnen, Einstellungen', async ({ page }) => {
  const { session } = fleetSession();
  await loadSession(page, session);
  const toasts = page.getByRole('status', { name: 'Hinweise' });
  const battle = toasts.locator('.toast', { hasText: 'Kampf' });
  // Die Flotte ist unterwegs: Ticks auslösen, bis der Kampf gemeldet wird
  for (let i = 0; i < 20 && !(await battle.isVisible()); i++) await nextTick(page);
  await expect(battle).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/67-hinweis.png' });
  await battle.getByRole('button', { name: 'Bericht' }).click();
  await expect(tab(page, 'Berichte')).toHaveAttribute('aria-current', 'page');
  await expect(battle).toHaveCount(0);

  // Einstellungen: Text für Kämpfe aus, Fertigmeldungen an – bleibt nach dem Neuladen
  await openMenu(page);
  await openTab(page, 'Einstellungen');
  const kampf = page.getByRole('button', { name: 'Text bei: Kampf', exact: true });
  await expect(kampf).toHaveAttribute('aria-pressed', 'true');
  await kampf.click();
  await page.getByRole('button', { name: 'Text bei: Fertig' }).click();
  // Klang je Art (0.63.2): Auswahl mit „Automatisch“ als Voreinstellung, Probehören
  const angriffKlang = page.getByRole('combobox', { name: 'Klang bei: Angriff auf dich' });
  await expect(angriffKlang).toHaveValue('auto');
  await angriffKlang.selectOption({ label: 'Sirene' });
  await expect(page.getByRole('button', { name: 'Klang probehören: Angriff auf dich' })).toBeEnabled();
  await page.getByRole('button', { name: 'Klang probehören: Angriff auf dich' }).click();
  await page.getByRole('button', { name: 'Alle Töne stumm' }).click();
  await expect(page.getByRole('button', { name: 'Ton testen' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Klang probehören: Angriff auf dich' })).toBeDisabled();
  await page.screenshot({ path: 'e2e-screenshots/68-einstellungen.png', fullPage: true });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Text bei: Kampf', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: 'Text bei: Fertig' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('combobox', { name: 'Klang bei: Angriff auf dich' })).toHaveValue('siren');
});

test('Fenster im Hintergrund: System-Benachrichtigung zum Kampf und Zahl auf dem App-Symbol', async ({ page }) => {
  // Browser-Schnittstellen nachgebildet: Erlaubnis erteilt, Benachrichtigungen und Zähler werden mitgeschrieben,
  // die Sichtbarkeit des Fensters steuert der Test
  await page.addInitScript(() => {
    type Note = { title: string; body: string; hash: string; tag: string };
    const w = window as unknown as { notes: Note[]; badge: number[]; lastNote?: { onclick: (() => void) | null }; setHidden: (h: boolean) => void };
    w.notes = [];
    w.badge = [];
    class FakeNotification {
      static permission = 'granted';
      static requestPermission = async () => 'granted';
      onclick: (() => void) | null = null;
      constructor(title: string, options: NotificationOptions) {
        w.notes.push({ title, body: options.body ?? '', hash: (options.data as { hash: string }).hash, tag: options.tag ?? '' });
        w.lastNote = this;
      }
      close() {}
    }
    (window as unknown as { Notification: unknown }).Notification = FakeNotification;
    const nav = navigator as unknown as { setAppBadge: (n: number) => Promise<void>; clearAppBadge: () => Promise<void> };
    nav.setAppBadge = async (n) => void w.badge.push(n);
    nav.clearAppBadge = async () => void w.badge.push(0);
    let hidden = false;
    Object.defineProperty(document, 'visibilityState', { get: () => (hidden ? 'hidden' : 'visible') });
    w.setHidden = (h) => {
      hidden = h;
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  await loadSession(page, fleetArrivingSession().session);
  const notes = () => page.evaluate(() => (window as unknown as { notes: { title: string; body: string; hash: string; tag: string }[] }).notes);
  const lastBadge = () => page.evaluate(() => (window as unknown as { badge: number[] }).badge.at(-1));

  // Fenster in den Hintergrund, dann Ticks bis zum Kampf
  await page.evaluate(() => (window as unknown as { setHidden: (h: boolean) => void }).setHidden(true));
  for (let i = 0; i < 5 && !(await notes()).some((n) => n.title === 'Kampf'); i++) await nextTick(page);
  const battle = (await notes()).find((n) => n.title === 'Kampf');
  expect(battle).toMatchObject({ tag: 'quadrant-reign-combat', hash: expect.stringMatching(/^#reports\/\d+$/) });
  expect(battle!.body.length).toBeGreaterThan(0);
  expect(await lastBadge()).toBeGreaterThan(0);

  // Antippen öffnet den Bericht; zurück im Fenster verschwindet die Zahl
  await page.evaluate(() => (window as unknown as { lastNote: { onclick: () => void } }).lastNote.onclick());
  await expect(tab(page, 'Berichte')).toHaveAttribute('aria-current', 'page');
  await page.evaluate(() => (window as unknown as { setHidden: (h: boolean) => void }).setHidden(false));
  await expect.poll(lastBadge).toBe(0);

  // Einstellungen zeigen die Erlaubnis
  await openMenu(page);
  await openTab(page, 'Einstellungen');
  await expect(page.locator('.notify-permission')).toContainText('System-Benachrichtigungen sind erlaubt.');
  await expect(page.getByRole('button', { name: 'System-Benachrichtigung bei: Kampf' })).toHaveAttribute('aria-pressed', 'true');
});

test('Hilfe: Themen und Suche', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Hilfe');
  const topics = page.locator('.help-topic');
  const all = await topics.count();
  expect(all).toBeGreaterThan(5);
  // Zahlen kommen aus den Konstanten
  await expect(page.locator('#help-protection')).toContainText(`Die ersten ${NEWBIE_PROTECTION_TICKS} Ticks`);

  const search = page.getByLabel('Hilfe durchsuchen');
  await search.fill('Sabotage');
  await expect(page.locator('main').getByRole('status')).toHaveText(/Thema\/Themen gefunden/);
  expect(await topics.count()).toBeLessThan(all);
  await expect(page.locator('#help-espionage')).toBeVisible();
  await expect(page.locator('#help-espionage mark').first()).toHaveText('Sabotage');
  await page.screenshot({ path: 'e2e-screenshots/08-hilfe-suche.png', fullPage: true });

  // Rassen: auch Schiffsnamen in den Tabellen sind durchsuchbar
  await search.fill('Klauenjäger');
  const races = page.locator('#help-races');
  await expect(races).toBeVisible();
  await expect(races.getByRole('row', { name: /Klauenjäger/ })).toContainText('54');
  await expect(races.locator('mark').first()).toHaveText('Klauenjäger');
  await search.fill('');
  await races.screenshot({ path: 'e2e-screenshots/17-hilfe-rassen.png' });

  await search.fill('xyz-gibt-es-nicht');
  await expect(page.locator('main').getByRole('status')).toHaveText('Nichts gefunden für „xyz-gibt-es-nicht“.');
  await expect(topics).toHaveCount(0);
});

test('Markt: Angebot einstellen, Preisgrenzen, zurückziehen, Kursgraph und Berichte', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Markt');
  await expect(page.getByTestId('market-price')).toHaveText('4,00 Cr');
  await expect(page.getByText('Erlaubte Preise: 2,00 bis 6,00 Credits')).toBeVisible();
  const num = async (label: string) => Number((await stat(page, label).innerText()).replace(/\D/g, ''));
  const form = panel(page, 'Handeln');
  const preview = page.getByTestId('market-preview');

  // Ohne fremde Angebote: Kaufen ohne Rest geht nicht
  await expect(form.getByRole('button', { name: 'Kaufen', exact: true }).first()).toHaveAttribute('aria-pressed', 'true');
  await form.getByRole('button', { name: /Rest als Angebot einstellen/ }).click();
  await expect(preview).toContainText('Kein passendes Angebot zum sofortigen Handel');
  await expect(preview).toContainText('Ohne Angebot: 1.000 Titanium werden nicht gehandelt');
  await expect(form.locator('.reason')).toHaveText('Kein passendes Angebot');
  await form.getByRole('button', { name: /Rest als Angebot einstellen/ }).click();

  // Verkaufsangebot: Titanium wird reserviert
  await form.getByRole('button', { name: 'Verkaufen', exact: true }).first().click();
  await form.getByLabel('Mindestpreis je Titanium').fill('7');
  await expect(form.locator('.reason')).toHaveText('Preis außerhalb des erlaubten Bereichs');
  await form.getByLabel('Mindestpreis je Titanium').fill('5,25');
  await expect(preview).toContainText('Als Angebot: 1.000 Titanium zu 5,25 (reserviert 1.000 Ti)');
  const titanium = await num('Titanium');
  await form.locator('.action').getByRole('button', { name: 'Verkaufen', exact: true }).click();
  await expect.poll(() => num('Titanium')).toBe(titanium - 1000);
  const own = page.getByTestId('own-orders');
  await expect(own.getByRole('row').nth(1)).toContainText('Verkauf');
  await expect(own.getByRole('row').nth(1)).toContainText('5,25');
  await expect(own.getByRole('row').nth(1)).toContainText('1.000 Ti');

  // Zurückziehen: Titanium zurück
  await own.getByRole('button', { name: 'Verkaufsangebot zu 5,25 zurückziehen' }).click();
  await expect(page.getByText('Du hast keine offenen Angebote.')).toBeVisible();
  await expect.poll(() => num('Titanium')).toBe(titanium);

  // Kursgraph: ohne Handel flach beim Durchschnittspreis, Tooltip und Tabelle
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
  await chart.getByText('Werte als Tabelle').click();
  await expect(chart.locator('table tbody tr')).toHaveCount(4);

  // Berichte
  await openTab(page, 'Berichte');
  await expect(page.getByText('Verkaufsangebot über 1.000 Titanium zu 5,25 eingestellt')).toBeVisible();
  await expect(page.getByText('Verkaufsangebot über 1.000 Titanium zu 5,25 zurückgezogen – 1.000 Ti zurück')).toBeVisible();
});

test('Markt: sofort mit dem System handeln, zählt nicht zum Kurs', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Markt');
  const system = panel(page, 'Sofort mit dem System handeln');
  await expect(system).toContainText('Das System kauft dir Titanium zu 2,00 ab und verkauft es zu 6,00 Credits');
  const preview = page.getByTestId('system-preview');

  // Verkaufen (Vorauswahl): 1.000 Titanium für 2.000 Credits
  await expect(system.getByRole('button', { name: 'Verkaufen', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(preview).toHaveText('1.000 Titanium für 2.000 Cr verkaufen');
  // Start: 50.000 Credits, 10.000 Titanium
  await expect(stat(page, 'Credits')).toHaveText('50.000');
  await expect(stat(page, 'Titanium')).toHaveText('10.000');
  await system.getByRole('button', { name: 'An das System verkaufen' }).click();
  await expect(stat(page, 'Titanium')).toHaveText('9.000');
  await expect(stat(page, 'Credits')).toHaveText('52.000');

  // Kaufen: 500 Titanium für 3.000 Credits; zu viel geht nicht
  await system.getByRole('button', { name: 'Kaufen', exact: true }).click();
  const amount = system.getByRole('spinbutton', { name: 'Sofort mit dem System handeln: Menge Titanium' });
  await amount.fill('500');
  await expect(preview).toHaveText('500 Titanium für 3.000 Cr kaufen');
  await system.getByRole('button', { name: 'Vom System kaufen' }).click();
  await expect(stat(page, 'Titanium')).toHaveText('9.500');
  await expect(stat(page, 'Credits')).toHaveText('49.000');
  await amount.fill('100000000');
  await expect(system.locator('.reason')).toHaveText('Nicht genug Credits');
  await page.screenshot({ path: 'e2e-screenshots/12-markt-system.png', fullPage: true });

  // Kurs bleibt, Berichte unter „Wirtschaft“
  await ticks(page, 1);
  await expect(page.getByTestId('market-price')).toHaveText('4,00 Cr');
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Wirtschaft', exact: true }).click();
  await expect(page.getByText('1.000 Titanium an das System verkauft für 2.000 Credits (2,00 je Titanium)')).toBeVisible();
  await expect(page.getByText('500 Titanium vom System gekauft für 3.000 Credits (6,00 je Titanium)')).toBeVisible();
});

test('Markt: Angebotsliste zusammengefasst, Übernehmen und Teilkauf', async ({ page }) => {
  await loadSession(page, marketSession());
  await openTab(page, 'Markt');
  const num = async (label: string) => Number((await stat(page, label).innerText()).replace(/\D/g, ''));

  // Gleiche Preise zusammengefasst, günstigste Verkäufer und höchste Käufer zuerst, ohne Namen
  const sells = page.getByTestId('book-sell');
  await expect(sells.getByRole('row').nth(1)).toHaveText(/4,20\s*2\.500\s*2/);
  await expect(sells.getByRole('row').nth(2)).toHaveText(/4,50\s*800\s*1/);
  const buys = page.getByTestId('book-buy');
  await expect(buys.getByRole('row').nth(1)).toHaveText(/3,80\s*1\.200\s*1/);
  await expect(buys.getByRole('row').nth(2)).toHaveText(/3,60\s*500\s*1/);
  await expect(page.getByTestId('own-orders')).toContainText('5,00');
  await page.screenshot({ path: 'e2e-screenshots/09-markt.png', fullPage: true });

  // Übernehmen füllt das Formular: kaufen, ganze Menge der Zeile, ihr Preis
  await sells.getByRole('button', { name: 'Verkaufsangebote zu 4,20 übernehmen' }).click();
  const form = panel(page, 'Handeln');
  await expect(form.getByRole('button', { name: 'Kaufen', exact: true }).first()).toHaveAttribute('aria-pressed', 'true');
  await expect(form.getByLabel('Menge Titanium', { exact: true })).toHaveValue('2500');
  await expectFitsDigits(form.getByLabel('Menge Titanium', { exact: true }), 9);
  await expect(form.getByLabel('Höchstpreis je Titanium')).toHaveValue('4,20');
  await expect(page.getByTestId('market-preview')).toHaveText('Sofort: 2.500 Titanium für 10.500 Cr zzgl. 210 Cr Gebühr');

  // Teilkauf: 1.000 zu 4,20 plus 2 % Gebühr
  await form.getByLabel('Menge Titanium', { exact: true }).fill('1000');
  const credits = await num('Credits');
  const titanium = await num('Titanium');
  await form.locator('.action').getByRole('button', { name: 'Kaufen', exact: true }).click();
  await expect.poll(() => num('Credits')).toBe(credits - 4284);
  await expect.poll(() => num('Titanium')).toBe(titanium + 1000);
  await expect(sells.getByRole('row').nth(1)).toHaveText(/4,20\s*1\.500\s*2/);

  // Verkaufen an den Meistbietenden über Übernehmen
  await buys.getByRole('button', { name: 'Kaufgesuche zu 3,80 übernehmen' }).click();
  await expect(form.getByRole('button', { name: 'Verkaufen', exact: true }).first()).toHaveAttribute('aria-pressed', 'true');
  await expect(form.getByLabel('Mindestpreis je Titanium')).toHaveValue('3,80');
  await expect(page.getByTestId('market-preview')).toHaveText('Sofort: 1.200 Titanium für 4.560 Cr abzgl. 92 Cr Gebühr');

  await openTab(page, 'Berichte');
  await expect(page.getByText('1.000 Titanium für 4.200 Credits gekauft (zzgl. 84 Gebühr)')).toBeVisible();
});

test('Nexium: Raffinerien umwandeln und pausieren, eigener Markt mit Systemhandel (Phase 89)', async ({ page }) => {
  await loadSession(page, refinerySession());
  // Zwei Raffinerien mit Nexium-Synthese 1: 2 × 6 × 1,05 = 12 Nexium aus 100 Ti und 400 Cr je Tick
  await expect(stat(page, 'Nexium')).toHaveText('50');
  await openTab(page, 'Quadranten');
  const refineries = panel(page, 'Raffinerien');
  await expect(page.getByTestId('refinery-status')).toHaveText('Nächster Tick: −100 Ti und −400 Cr → +12 Nexium');
  await page.screenshot({ path: 'e2e-screenshots/40-raffinerien.png', fullPage: true });
  await ticks(page, 1);
  await expect(stat(page, 'Nexium')).toHaveText('62');

  // Pausiert: nichts wird umgewandelt
  await refineries.getByRole('button', { name: 'Raffinerien pausieren' }).click();
  await expect(page.getByTestId('refinery-status')).toHaveText('Pausiert: Titanium und Credits bleiben im Vorrat, es entsteht kein Nexium.');
  await ticks(page, 1);
  await expect(stat(page, 'Nexium')).toHaveText('62');
  await refineries.getByRole('button', { name: 'Raffinerien fortsetzen' }).click();
  await expect(refineries.getByRole('button', { name: 'Raffinerien pausieren' })).toBeVisible();

  // Eigener Markt: Startpreis 100, das System kauft zu 50 und verkauft zu 150
  await openTab(page, 'Markt');
  await panel(page, 'Markt').getByRole('button', { name: 'Nexium', exact: true }).click();
  await expect(page.getByText('Durchschnittspreis je Nexium:')).toBeVisible();
  await expect(page.getByTestId('market-price')).toHaveText('100,00 Cr');
  await expect(panel(page, 'Handeln').getByLabel('Höchstpreis je Nexium')).toHaveValue('100,00');
  const system = panel(page, 'Sofort mit dem System handeln');
  await expect(system).toContainText('Das System kauft dir Nexium zu 50,00 ab und verkauft es zu 150,00 Credits');
  await expect(page.getByTestId('system-preview')).toHaveText('40 Nexium für 2.000 Cr verkaufen');
  await page.screenshot({ path: 'e2e-screenshots/41-markt-nexium.png', fullPage: true });
  await system.getByRole('button', { name: 'An das System verkaufen' }).click();
  await expect(stat(page, 'Nexium')).toHaveText('22');

  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Wirtschaft', exact: true }).click();
  await expect(page.getByText('40 Nexium an das System verkauft für 2.000 Credits (50,00 je Nexium)')).toBeVisible();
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

test('Navigation: Gruppen mit Reitern, zuletzt offener Reiter je Gruppe, Menü rechts', async ({ page }) => {
  await startGame(page);
  const groups = nav(page).locator('.tab-groups button');
  await expect(groups).toHaveText(['Imperium', 'Militär', 'Handel', 'Gemeinschaft', /^Info/]);
  await expect(group(page, 'Imperium')).toHaveAttribute('aria-pressed', 'true');
  await expect(nav(page).locator('.tab-list button')).toHaveText(['Kommandozentrale', 'Quadranten', 'Werft & Flotte', 'Forschung']);

  // Gruppe öffnet ihren ersten Reiter; die zweite Zeile zeigt deren Reiter
  await group(page, 'Militär').click();
  await expect(page).toHaveURL(/#galaxy$/);
  await expect(nav(page).locator('.tab-list button')).toHaveText(['Galaxie', 'Kampfrechner', 'Berichte']);
  await tab(page, 'Kampfrechner').click();
  // Zurück in eine Gruppe: dort der zuletzt offene Reiter
  await group(page, 'Imperium').click();
  await expect(tab(page, 'Kommandozentrale')).toHaveAttribute('aria-current', 'page');
  await group(page, 'Militär').click();
  await expect(tab(page, 'Kampfrechner')).toHaveAttribute('aria-current', 'page');

  // Menü: Sprache, Theme und Neues Spiel; schließt mit Escape und bei Klick außerhalb
  const menu = nav(page).getByRole('button', { name: 'Menü', exact: true });
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByLabel('Theme')).toHaveCount(0);
  await menu.click();
  await expect(page.getByLabel('Sprache')).toBeVisible();
  await expect(page.getByLabel('Theme')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Neues Spiel' })).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/73-menue.png' });
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Theme')).toHaveCount(0);
  await menu.click();
  await page.locator('main').click({ position: { x: 5, y: 5 } });
  await expect(page.getByLabel('Theme')).toHaveCount(0);
  // Feedback bleibt direkt erreichbar
  await expect(nav(page).getByRole('button', { name: 'Feedback' })).toBeVisible();
});

test('Neuigkeiten: Hinweis bis zum Öffnen, Versionen neueste zuerst', async ({ page }) => {
  await startGame(page);
  const newsTab = tab(page, 'Neuigkeiten');
  // Hinweis an der geschlossenen Gruppe „Info“ und am Reiter darin
  await expect(group(page, 'Info').locator('.badge')).toHaveText('neu');
  // Chat gibt es nur online: die Gruppe „Gemeinschaft“ hat nur die Rangliste
  await openTab(page, 'Rangliste');
  await expect(tab(page, 'Chat')).toHaveCount(0);

  await group(page, 'Info').click();
  await expect(newsTab.locator('.badge')).toHaveText('neu');
  await newsTab.click();
  const entries = page.locator('.news-entry');
  // 0.80.1: zehn Versionen je Seite, Blättern mit „Vorherige“/„Nächste“
  await expect(entries).toHaveCount(10);
  await expect(entries.first()).toContainText('aktuell');
  // Datum und Uhrzeit des Commits, in der Zeitzone des Browsers
  await expect(entries.first()).toContainText(/Version \d+\.\d+\.\d+ · \d{1,2}\.\d{1,2}\.\d{4}, \d{1,2}:\d{2}/);
  expect(await page.locator('.news-item').count()).toBe(await page.locator('.news-kind').count());
  await expect(newsTab.locator('.badge')).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/10-neuigkeiten.png', fullPage: true });

  // Blättern: erste Seite ohne „Vorherige“, zweite Seite mit älteren Versionen und ohne „aktuell“
  const pager = page.getByRole('navigation', { name: 'Seiten der Neuigkeiten' }).first();
  await expect(pager.getByRole('button', { name: /Vorherige/ })).toBeDisabled();
  await expect(pager).toContainText(/Seite 1 von \d+/);
  const newest = (await entries.first().locator('h2').textContent())!;
  await pager.getByRole('button', { name: /Nächste/ }).click();
  await expect(pager).toContainText(/Seite 2 von \d+/);
  await expect(entries.first().locator('h2')).not.toHaveText(newest);
  await expect(page.locator('.news-entry .badge')).toHaveCount(0);
  await pager.getByRole('button', { name: /Vorherige/ }).click();
  await expect(entries.first().locator('h2')).toHaveText(newest);
  // bis zur letzten Seite: dort die älteste Version, „Nächste“ gesperrt
  const next = pager.getByRole('button', { name: /Nächste/ });
  while (await next.isEnabled()) await next.click();
  await expect(entries.last()).toContainText('Version 0.1.0');
  // Jeder Punkt mit Art; 0.8.0: erst „Neu“, dann „Geändert“ (per Adresse, die Seite hängt von der Zahl der Versionen ab)
  await page.goto('/#news/0.8.0');
  const v08 = page.locator('[id="news-0.8.0"]').locator('xpath=ancestor::section[1]');
  await expect(v08.locator('.news-kind')).toHaveText(['Neu', 'Geändert', 'Geändert']);

  // Gelesen bleibt gelesen
  await page.reload();
  await expect(tab(page, 'Neuigkeiten').locator('.badge')).toHaveCount(0);
  await expect(group(page, 'Info').locator('.badge')).toHaveCount(0);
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
  await openMenu(page);
  await page.getByRole('button', { name: 'Neues Spiel' }).click();
  await expect(page.getByRole('button', { name: 'Spiel starten' })).toBeVisible();
});

test('Spionage, Angriff und Kampfbericht', async ({ page }) => {
  await startGame(page);

  // Aufrüsten: Spione und Jäger – Kampf- und Spionageschiffe stehen in getrennten Tabellen
  await openTab(page, 'Werft & Flotte');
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
  await openTab(page, 'Galaxie');
  const targetsPanel = page.locator('.panel', { hasText: 'Erreichbare Ziele' });
  const blockedPanel = page.locator('.panel', { hasText: 'Derzeit nicht erreichbar' });
  await expect(targetsPanel).toContainText(`Du stehst bis Tick ${NEWBIE_PROTECTION_TICKS} unter Anfängerschutz`);
  await expect(targetsPanel).toContainText(/Eigene Quadranten: [\d.,]+ · erreichbar: ab [\d.,]+ Quadranten/);
  await expect(blockedPanel.locator('tbody tr')).toHaveCount(3);
  await expect(blockedPanel.getByRole('button')).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/12-galaxie-schutz.png', fullPage: true });

  // Anfängerschutz abwarten: jetzt stehen Gegner unter den erreichbaren Zielen
  await ticks(page, NEWBIE_PROTECTION_TICKS);
  // 0.80.2: angreifbare Ziele haben eine leere Status-Spalte
  const target = targetsPanel.locator('tbody tr').filter({ has: page.locator('td[data-label="Status"]:empty') }).first();
  await expect(target).toBeVisible();
  await expect(targetsPanel.getByText('Ohne Eintrag unter „Status“ ist ein Ziel sofort angreifbar', { exact: false })).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/13-galaxie-ziele.png', fullPage: true });
  const targetName = (await target.getByRole('cell').first().textContent())!.trim(); // Wappen-SVG davor (Phase 67)

  // Aufklärung
  await target.getByRole('button', { name: 'Spionage' }).click();
  // Sprung zum Eingabefeld: sichtbar und fokussiert
  const spiesInput = page.getByLabel('Anzahl Nebelpirscher', { exact: true });
  await expect(spiesInput).toBeInViewport();
  await expect(spiesInput).toBeFocused();
  await expectFitsDigits(spiesInput, 7);
  // Zur Wahl stehen alle Spionageschiffe mit Spionageangriff; „Alle“ wählt die verfügbaren (5 gebaut)
  const spyForm = page.locator('.panel', { hasText: 'Mission starten' });
  await expect(spyForm.locator('table.spy-ships tbody tr')).toHaveCount(2); // Nebelpirscher und Hortwache
  await expect(spyForm.getByRole('row', { name: /Hortwache/ }).getByRole('button', { name: 'Alle' })).toBeDisabled();
  await spiesInput.fill('1');
  await spyForm.getByRole('row', { name: /Nebelpirscher/ }).getByRole('button', { name: 'Alle' }).click();
  await expect(spiesInput).toHaveValue('5');
  await expect(spyForm).toContainText('5 Spione ausgewählt');
  await spiesInput.fill('3');
  await expect(spyForm).toContainText('Die Spione brauchen 2 Ticks bis zum Ziel');
  await page.getByRole('button', { name: 'Mission starten' }).click();
  await page.screenshot({ path: 'e2e-screenshots/10-spionage.png', fullPage: true });

  // Angriff mit allen Jägern
  await page.getByRole('row').filter({ hasText: targetName }).getByRole('button', { name: 'Angriff' }).click();
  // Sprung zum Formular: das Feld der vorhandenen Jäger ist sichtbar und fokussiert
  await expect(page.getByLabel('Anzahl Klauenjäger')).toBeInViewport();
  await expect(page.getByLabel('Anzahl Klauenjäger')).toBeFocused();
  await expectFitsDigits(page.getByLabel('Anzahl Klauenjäger'), 7);
  await page.getByRole('row', { name: /Klauenjäger/ }).getByRole('button', { name: 'Alle' }).click();
  await page.screenshot({ path: 'e2e-screenshots/11-angriff.png', fullPage: true });
  await page.getByRole('button', { name: 'Flotte entsenden' }).click();
  // Flottenbewegungen auch in der Galaxie: Ziel, Ankunft und Schiffe – die Spione sind noch unterwegs (Phase 49)
  const movements = panel(page, 'Flottenbewegungen');
  await expect(movements.getByRole('listitem')).toHaveCount(2);
  const spyMove = movements.getByRole('listitem').filter({ hasText: 'Spione (Aufklärung)' });
  await expect(spyMove).toContainText(`→ ${targetName}`);
  await expect(spyMove).toContainText('Ankunft in 2 Tick(s)');
  await expect(spyMove).toContainText('Spionageschiffe: 3× Nebelpirscher');
  const attackMove = movements.getByRole('listitem').filter({ hasText: 'Klauenjäger' });
  await expect(attackMove).toContainText(`→ ${targetName}`);
  await expect(attackMove).toContainText('Ankunft in 10 Tick(s)');
  await expect(attackMove).toContainText('Kampfschiffe: 15× Klauenjäger');
  await movements.screenshot({ path: 'e2e-screenshots/56-galaxie-flottenbewegungen.png' });

  await openTab(page, 'Kommandozentrale');
  // Flotten und Heimatsektor nach Art getrennt
  await expect(page.locator('.list li', { hasText: `→ ${targetName}` }).filter({ hasText: 'Klauenjäger' })).toContainText('Kampfschiffe: 15× Klauenjäger');
  const home = page.getByTestId('home-ships');
  await expect(home.locator('li').first()).toHaveText(/^Kampfschiffe: keine$/);
  await expect(home.locator('li').nth(1)).toContainText(/^Spionageschiffe: \d+× Nebelpirscher/);
  await page.screenshot({ path: 'e2e-screenshots/12-flotte.png', fullPage: true });

  // Ankunft und Kampf nach 10 Ticks (Drakoniden: 20 − 10)
  await ticks(page, 10);
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Kampf', exact: true }).click();
  const combat = page.getByRole('button', { name: new RegExp(`Angriff auf ${targetName}`) });
  await expect(combat).toBeVisible();
  await combat.click();
  // Aufschlüsselung (Phase 49): eigene Boni einzeln; die Verteidigung nur als grobe Stufe (Phase 65)
  await expect(page.getByRole('row', { name: /^Angriffskraft [\d.]+ = Schiffe [\d.]+ · Boni [+±][\d,]+\s% \(Forschung ±0\s%, Späher-Stationen [+±][\d,]+\s%\) · Zufall ×[\d,]+$/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /^Verteidigungskraft / })).toHaveCount(0);
  await expect(page.getByRole('row', { name: /^Kräfteverhältnis Deine Flotte war (weit|deutlich|knapp) (überlegen|unterlegen)$/ })).toBeVisible();
  await expect(page.getByText('Die genaue Verteidigung des Ziels zeigt nur ein Aufklärungsbericht.')).toBeVisible();
  await expect(page.getByRole('row', { name: /^Deine Verlustquote [\d,]+\s% deiner beteiligten Kampfschiffe$/ })).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/14-kampfbericht-aufschluesselung.png', fullPage: true });
  await page.getByRole('button', { name: 'Spionage', exact: true }).click();
  await expect(page.getByRole('button', { name: new RegExp(`Aufklärung bei ${targetName}`) })).toBeVisible();
  await page.getByRole('button', { name: 'Alle', exact: true }).click();
  // Statistik (Phase 56): ein Angriff, mindestens eine Spionagemission – jeweils mit Ergebnis
  const stats = page.locator('table.statistics');
  await expect(stats.getByRole('row', { name: /^Deine Angriffe 1 (1 0|0 1)$/ })).toBeVisible();
  await expect(stats.getByRole('row', { name: /^Deine Spionagemissionen [1-9]\d* \d+ \d+$/ })).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/13-berichte.png', fullPage: true });
});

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
  // Rate 1 + 2 × 0,1, Obergrenze 2 + 5
  await expect(spyForm).toContainText('Spionageaktionen: 3 von 7 bereit, +1,2 je Tick');
  await page.screenshot({ path: 'e2e-screenshots/59-spionage-aktionspool.png', fullPage: true });
  for (const left of [2, 1, 0]) {
    await spyForm.getByLabel('Anzahl Nachtfalke', { exact: true }).fill('1');
    await spyForm.getByRole('button', { name: 'Mission starten' }).click();
    await expect(spyForm).toContainText(`Spionageaktionen: ${left} von 7 bereit`);
  }
  await expect(spyForm.getByRole('button', { name: 'Mission starten' })).toBeDisabled();

  await openTab(page, 'Forschung');
  await expect(researchRow(page, 'Schnelle Einsatzplanung')).toContainText('+0,1 Spionageaktionen pro Tick und Stufe');
  await expect(researchRow(page, 'Einsatzreserve')).toContainText('+5 gespeicherte Spionageaktionen pro Stufe');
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
  await expect(page.getByText(/Geheimdienstzentrale: \+2\s?% Spionageangriff und Spionageabwehr/)).toBeVisible();
});

test('Quadrantenzahl in Galaxie und Rangliste: öffentlich für alle Imperien, Korridor nach Quadranten (Phase 81)', async ({ page }) => {
  const { session } = reconSession();
  const own = session.state.empires[session.playerId]!;
  const others = Object.values(session.state.empires).filter((e) => e.id !== session.playerId);
  await loadSession(page, session);

  // Galaxie: jedes fremde Imperium mit genauer Zahl, ohne Aufklärung; Korridorzeile nach eigenen Quadranten
  await openTab(page, 'Galaxie');
  for (const e of others) {
    await expect(page.getByRole('row').filter({ hasText: e.name }).locator('td[data-label="Quadranten"]')).toHaveText(new Intl.NumberFormat('de-DE').format(e.quadrants));
  }
  await expect(page.locator('td[data-label="Quadranten"]', { hasText: '?' })).toHaveCount(0);
  await expect(page.locator('.panel', { hasText: 'Erreichbare Ziele' })).toContainText(
    `Eigene Quadranten: ${own.quadrants} · erreichbar: ab ${Math.ceil(own.quadrants / 2)} Quadranten`,
  );
  await expect(page.getByText(/Raumquadranten bestimmen den Größenkorridor/)).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/56-galaxie-quadranten.png', fullPage: true });

  // Rangliste: eigene und fremde Zahlen genau
  await openTab(page, 'Rangliste');
  const panel = page.locator('.panel', { hasText: 'Rangliste' });
  await expect(panel.locator('tbody tr[aria-current="true"] td[data-label="Quadranten"]')).toHaveText(String(own.quadrants));
  for (const e of others) {
    await expect(panel.getByRole('row').filter({ hasText: e.name }).locator('td[data-label="Quadranten"]')).toHaveText(new Intl.NumberFormat('de-DE').format(e.quadrants));
  }
  await expect(panel).toContainText('Die Quadrantenzahl bestimmt den Größenkorridor');
  await page.screenshot({ path: 'e2e-screenshots/57-rangliste-quadranten.png', fullPage: true });
});

test('Galaxie: Reihenfolge Flottenbewegungen, gewähltes Ziel, erreichbare und nicht erreichbare Ziele (0.76.1)', async ({ page }) => {
  const { session, enemyName } = reconSession();
  await loadSession(page, session);
  await openTab(page, 'Galaxie');
  const titles = async () => (await page.locator('main .panel-head h2').allTextContents()).map((s) => s.trim());
  // ohne gewähltes Ziel: Flottenbewegungen vor den Zielen
  expect((await titles())[0]).toBe('Flottenbewegungen');
  expect((await titles())[1]).toBe('Erreichbare Ziele');

  // Spionage gewählt: direkt nach den Flottenbewegungen, vor der Zieltabelle
  await page.locator('table.targets').getByRole('row').filter({ hasText: enemyName }).getByRole('button', { name: 'Spionage' }).click();
  await expect(page.locator('main .panel-head h2').nth(1)).toHaveText(`Spionage: ${enemyName}`);
  const withSpy = await titles();
  expect(withSpy.slice(0, 3)).toEqual(['Flottenbewegungen', `Spionage: ${enemyName}`, 'Erreichbare Ziele']);
  const blocked = withSpy.indexOf('Derzeit nicht erreichbar');
  if (blocked >= 0) expect(blocked).toBeGreaterThan(withSpy.indexOf('Erreichbare Ziele'));

  // Angriff gewählt: gleiche Stelle
  await page.locator('table.targets').getByRole('row').filter({ hasText: enemyName }).getByRole('button', { name: 'Angriff' }).click();
  await expect(page.locator('main .panel-head h2').nth(1)).toHaveText(`Angriff: ${enemyName}`);
  await page.screenshot({ path: 'e2e-screenshots/galaxie-reihenfolge.png', fullPage: true });
});

test('Galaxie: Angriffs-Status je Imperium, eigener Status und Kampfbericht', async ({ page }) => {
  const { session, names } = siegeSession();
  await loadSession(page, session);
  await openTab(page, 'Galaxie');
  const targetsPanel = page.locator('.panel', { hasText: 'Erreichbare Ziele' });
  // 0.81.1: keine eigene Spalte mehr, Schild mit Prozentwert am Namen, nur gelb/rot
  await expect(targetsPanel.getByRole('columnheader', { name: 'Angriffs-Status' })).toHaveCount(0);
  const status = (name: string) => targetsPanel.getByRole('row').filter({ hasText: name }).locator('td').first().locator('.siege');
  await expect(status(names.red)).toHaveText(/25\s%/);
  await expect(status(names.red)).toHaveClass(/siege-red/);
  await expect(status(names.yellow)).toHaveText(/50\s%/);
  await expect(status(names.yellow)).toHaveClass(/siege-yellow/);
  await expect(status(names.white)).toHaveCount(0);
  await expect(status(names.yellow)).toHaveAttribute('title', /nur 50\s%/);
  // 0.84.1: auch der Name in der Farbe des Angriffs-Status (gleiche Farbe wie das Schild)
  const nameOf = (name: string) => targetsPanel.getByRole('row').filter({ hasText: name }).locator('td').first().getByText(name, { exact: true });
  await expect(nameOf(names.red)).toHaveClass('siege-red');
  await expect(nameOf(names.yellow)).toHaveClass('siege-yellow');
  expect(await nameOf(names.red).evaluate((el) => getComputedStyle(el).color)).toBe(await status(names.red).evaluate((el) => getComputedStyle(el).color));
  await expect(nameOf(names.white)).not.toHaveClass(/siege-/);
  // 0.81.1: Quadranten vor den Punkten
  const headers = await targetsPanel.getByRole('columnheader').allTextContents();
  expect(headers.indexOf('Punkte')).toBe(headers.indexOf('Quadranten') + 1);
  // auch in der Rangliste
  await openTab(page, 'Rangliste');
  const ranking = page.locator('.panel', { hasText: 'Rangliste' });
  await expect(ranking.getByRole('row').filter({ hasText: names.red }).locator('td').nth(1).locator('.siege')).toHaveText(/25\s%/);
  await expect(ranking.getByRole('row').filter({ hasText: names.yellow }).locator('td').nth(1).locator('.siege')).toHaveText(/50\s%/);
  await expect(ranking.getByRole('row').filter({ hasText: names.white }).locator('.siege')).toHaveCount(0);
  await expect(ranking.getByRole('row').filter({ hasText: names.red }).locator('td').nth(1).getByText(names.red, { exact: true })).toHaveClass('siege-red');
  const rankingHeaders = await ranking.getByRole('columnheader').allTextContents();
  expect(rankingHeaders.indexOf('Punkte')).toBe(rankingHeaders.indexOf('Quadranten') + 1);
  await openTab(page, 'Galaxie');
  // eigener Status (vor dem Kampf gelb, durch den Kampf gelb oder rot) mit Ende
  await expect(targetsPanel.locator('.own-siege')).toContainText(/Dein Angriffs-Status:\s+(50|25)\s% wieder 100\s% ab Tick \d+/);
  await expect(targetsPanel).toContainText(/einer verlorenen Verteidigung in den letzten \d+ Ticks 50\s%, nach mehreren 25\s%; ohne Schild voll/);
  await page.screenshot({ path: 'e2e-screenshots/15-galaxie-angriffs-status.png', fullPage: true });

  // Kampfbericht: der Spieler war als Verteidiger gelb
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Kampf', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(names.white) }).first().click();
  const row = page.getByRole('row', { name: /Angriffs-Status Verteidiger/ });
  await expect(row).toContainText('Gelb');
  await expect(row).toContainText('Verluste nur 50 %');
  await page.screenshot({ path: 'e2e-screenshots/16-kampfbericht-angriffs-status.png', fullPage: true });
});

test('Zeitpunkte und Erklärungen: Ankunft bei Annexion und Angriff, Info-Knöpfe', async ({ page }) => {
  const { session, names } = siegeSession();
  await loadSession(page, session);

  // Annexion: Dauer und Ziel-Tick aus game-core (mit Rassenbonus)
  await openTab(page, 'Quadranten');
  const annex = page.locator('.panel', { hasText: 'Quadranten annektieren' });
  const eta = /in (\d+) Tick\(s\), bei Tick ([\d.]+)/;
  const tickOf = (s: string) => Number(s.replace(/\D/g, ''));
  const tickText = (n: number) => n.toLocaleString('de-DE');
  await expect(annex).toContainText(/Ankunft der Quadranten: in \d+ Tick\(s\), bei Tick [\d.]+/);
  const [, annexTicks, annexAt] = (await annex.textContent())!.match(eta)!;
  await expect(annex).toContainText(`kommen nach ${annexTicks} Ticks dazu`);
  await nextTick(page);
  await expect(annex).toContainText(`in ${annexTicks} Tick(s), bei Tick ${tickText(tickOf(annexAt!) + 1)}`);

  // Angriff: Ankunft nach der Flugzeit, Rückkehr nach der doppelten
  await openTab(page, 'Galaxie');
  const targetsPanel = page.locator('.panel', { hasText: 'Erreichbare Ziele' });
  await targetsPanel.getByRole('row').filter({ hasText: names.white }).getByRole('button', { name: 'Angriff' }).click();
  const attack = page.locator('.panel', { hasText: 'Flotte entsenden' });
  await expect(attack).toContainText(/Ankunft beim Ziel: in \d+ Tick\(s\), bei Tick [\d.]+/);
  const [, travel, arrival] = (await attack.textContent())!.match(new RegExp('Ankunft beim Ziel: ' + eta.source))!;
  const back = tickText(tickOf(arrival!) + Number(travel));
  await expect(attack).toContainText(`Rückkehr der Überlebenden: in ${2 * Number(travel)} Tick(s), bei Tick ${back}`);
  await expect(attack).toContainText(`Flugzeit ${travel} Ticks je Richtung`);
  await attack.screenshot({ path: 'e2e-screenshots/17-angriff-ankunft.png' });

  // Info-Knopf am Größenkorridor: auf- und zuklappen
  const corridor = page.getByRole('button', { name: 'Warum gibt es den Größenkorridor?' });
  await expect(corridor).toHaveAttribute('aria-expanded', 'false');
  await corridor.click();
  await expect(corridor).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('note')).toContainText('Racherecht');
  await targetsPanel.screenshot({ path: 'e2e-screenshots/18-info-korridor.png' });
  await corridor.click();
  await expect(page.getByRole('note')).toHaveCount(0);

  await openTab(page, 'Markt');
  await page.getByRole('button', { name: 'Für wen gilt der Markt?' }).click();
  await expect(page.getByRole('note')).toContainText('ganzen Partie');

  await openTab(page, 'Werft & Flotte');
  await page.getByRole('button', { name: 'Wozu Angriff und Verteidigung?' }).click();
  await expect(page.getByRole('note')).toContainText('Flotten unterwegs verteidigen nicht');
  await page.getByRole('button', { name: 'Warum zählt jedes Schiff gleich?' }).first().click();
  await expect(page.getByRole('note').filter({ hasText: 'egal wie groß' })).toContainText('ohne neue Docks');
});

test('Neue Einrichtungen: Wirkung in Quadranten, Hilfe und Kampfbericht mit Untergrundhangars', async ({ page }) => {
  const { session, enemyName } = hangarSession();
  await loadSession(page, session);
  await openTab(page, 'Quadranten');
  const effect = (name: string) => page.getByRole('row', { name: new RegExp(name) });
  await expect(effect('Nanitenfabrik')).toContainText(/Einrichtungen: aktuell −20\s?% Kosten, −4 Ticks Bauzeit/);
  await expect(effect('Ressourcenbunker')).toContainText(/Geschützt: aktuell [\d.]+ Cr, 3\.000 Ti und \d+ Nx/);
  await expect(effect('Untergrundhangar')).toContainText('Bei Verteidigung: aktuell 12 Schiffe weniger Verluste');
  // Bauzeit: 20 Ticks − 5 (Terraner) − 4 (Nanitenfabriken)
  await expect(effect('Weltraumhafen').locator('td[data-label="Bauzeit"]')).toHaveText('11 T');
  await page.screenshot({ path: 'e2e-screenshots/40-neue-einrichtungen.png', fullPage: true });

  await openTab(page, 'Hilfe');
  await expect(page.getByText(/Ressourcenbunker: Je Bunker sind 5\.000 Credits und 1\.500 Titanium geschützt/)).toBeVisible();

  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Kampf', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(enemyName) }).first().click();
  await expect(page.getByRole('row', { name: /Durch Untergrundhangars gerettet/ })).toContainText('12 Schiffe');
  // Als Verteidiger: eigene Boni einzeln, die des Angreifers nur zusammen (Phase 49)
  await expect(page.getByRole('row', { name: /^Verteidigungskraft / })).toContainText(/Boni [+±][\d,]+\s% \(Forschung/);
  await expect(page.getByRole('row', { name: /^Angriffskraft / })).not.toContainText('Rasse');
  await expect(page.getByRole('row', { name: /^Deine Verlustquote / })).toBeVisible();
  // Rückkehr der Flotte steht nur im Bericht des Angreifers (Phase 61)
  await expect(page.getByRole('row', { name: /^Rückkehr / })).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/41-kampfbericht-hangars.png', fullPage: true });
});

test('Kampfbericht des Angreifers: Überlebende und Rückkehr-Tick', async ({ page }) => {
  const { session, enemyName, returnTick } = lostAttackSession();
  await loadSession(page, session);
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Kampf', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(enemyName) }).first().click();
  await expect(page.getByRole('row', { name: /^Rückkehr / })).toContainText(
    new RegExp(`\\d+.+ – wieder daheim bei Tick ${returnTick.toLocaleString('de-DE')}$`),
  );
  // Verloren: keine Verteidigungskraft, nur die Stufe (Phase 65)
  await expect(page.getByRole('row', { name: /^Verteidigungskraft / })).toHaveCount(0);
  await expect(page.getByTestId('combat-ratio')).toHaveText(/^Deine Flotte war (weit|deutlich|knapp) unterlegen$/);
  await page.screenshot({ path: 'e2e-screenshots/62-kampfbericht-rueckkehr.png', fullPage: true });
});

test('Anfängerschutz vorzeitig beenden: Rückfrage, dann sofort Ziele', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Galaxie');
  const targetsPanel = page.locator('.panel', { hasText: 'Erreichbare Ziele' });
  await expect(stat(page, 'Schutz')).toContainText(`bis Tick ${NEWBIE_PROTECTION_TICKS}`);

  // Abbrechen lässt den Schutz bestehen
  await targetsPanel.getByRole('button', { name: 'Schutz jetzt beenden' }).click();
  await expect(targetsPanel.getByRole('alert')).toContainText('lässt sich nicht wieder einschalten');
  await page.screenshot({ path: 'e2e-screenshots/14-schutz-beenden.png', fullPage: true });
  await targetsPanel.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(targetsPanel.getByRole('alert')).toHaveCount(0);
  await expect(stat(page, 'Schutz')).toContainText(`bis Tick ${NEWBIE_PROTECTION_TICKS}`);

  // Bestätigen beendet ihn sofort
  await targetsPanel.getByRole('button', { name: 'Schutz jetzt beenden' }).click();
  await targetsPanel.getByRole('button', { name: 'Ja, Schutz endgültig beenden' }).click();
  await expect(stat(page, 'Schutz')).not.toContainText('bis Tick');
  await expect(targetsPanel).not.toContainText('unter Anfängerschutz');
  await expect(targetsPanel.getByRole('button', { name: 'Schutz jetzt beenden' })).toHaveCount(0);

  // Die KI-Gegner sind noch geschützt; Meldung in den Berichten
  await openTab(page, 'Berichte');
  await expect(page.getByText('Du hast deinen Anfängerschutz vorzeitig beendet')).toBeVisible();
});

test('Rangliste: Treemap mit Kachel je Imperium, eigenes umrandet, Tooltip und Legende', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Rangliste');
  const map = page.locator('.empire-treemap');
  const tiles = map.locator('g.tile');
  await expect(tiles).toHaveCount(4);
  await expect(map.getByRole('img')).toHaveAttribute('aria-label', /^Größe der 4 Imperien nach Punkten: .+ hat den größten Anteil mit [\d,]+\s%, dein Anteil beträgt [\d,]+\s%$/);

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

test('Aufklärungsbericht teilen: Knopf nur mit Web Share API, geteilt wird der Bericht als Text', async ({ page }) => {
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
  expect(shared[0]!.text).toMatch(/^\[QR-INTEL v1 /);
  await expect(page.getByRole('textbox', { name: 'Bericht als Text' })).toHaveCount(0);
});

test('Kampfbericht teilen und kopieren: Klartext mit Beteiligten und Verlusten, Ersatzfeld mehrzeilig', async ({ page }) => {
  const { session, enemyName } = lostAttackSession();
  // Teilen nachgebildet; Zwischenablage fehlt, damit das Ersatzfeld zum Selbstkopieren erscheint
  await page.addInitScript(() => {
    const shared: ShareData[] = [];
    Object.defineProperty(window, '__shared', { value: shared });
    Object.defineProperty(navigator, 'share', { configurable: true, value: (data: ShareData) => (shared.push(data), Promise.resolve()) });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
  });
  await loadSession(page, session);
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Kampf', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(enemyName) }).first().click();
  await page.getByRole('button', { name: 'Teilen' }).click();
  const shared = await page.evaluate(() => (window as unknown as { __shared: ShareData[] }).__shared);
  expect(shared).toHaveLength(1);
  expect(shared[0]!.title).toBe(`Kampf gegen ${enemyName}`);
  const text = shared[0]!.text!;
  const lines = text.split('\n');
  expect(lines[0]).toMatch(/^T\d+ /);
  expect(lines).toContain(`Verteidiger: ${enemyName}`);
  expect(lines.some((l) => /^Kräfteverhältnis: Deine Flotte war (weit|deutlich|knapp) unterlegen$/.test(l))).toBe(true);
  expect(lines.some((l) => l.startsWith('Verluste Angreifer: '))).toBe(true);

  await page.getByRole('button', { name: 'Bericht kopieren' }).click();
  const fallback = page.getByRole('textbox', { name: 'Bericht als Text' });
  await expect(fallback).toHaveValue(text);
  expect(await fallback.evaluate((el) => el.tagName)).toBe('TEXTAREA');
});

test('Kampfrechner: Gegner aus Bericht, Einfügen von Code und Text, Flotte bemessen', async ({ page }) => {
  const { session, enemyName, combat } = reconSession();
  const enemyRace = session.state.empires[Object.keys(session.state.empires).find((id) => session.state.empires[id]!.name === enemyName)!]!.race;
  await loadSession(page, session);

  // Bericht: Forschung, Kopieren und Link in den Rechner
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: new RegExp(`Aufklärung bei ${enemyName}`) }).click();
  const reportTable = page.locator('li[aria-current="true"] table.kv, .events table.kv').first();
  await expect(page.getByRole('row', { name: /^Forschung / })).toBeVisible();
  const reportText = await reportTable.innerText();
  await page.getByRole('button', { name: 'Bericht kopieren' }).click();
  // Je nach Browser landet der Bericht in der Zwischenablage oder in einem Feld zum Selbstkopieren
  const fallback = page.getByRole('textbox', { name: 'Bericht als Text' });
  await expect(page.getByText('Bericht in die Zwischenablage kopiert.').or(fallback)).toBeVisible();
  await page.getByRole('link', { name: 'Im Kampfrechner öffnen' }).click();
  await expect(page).toHaveURL(/#calculator\/\d+$/);

  // Gegner aus dem Bericht übernommen
  await expect(page.locator('main').getByRole('status').filter({ hasText: `Übernommen: Bericht über ${enemyName}` })).toBeVisible();
  const enemyPanel = page.locator('.panel', { hasText: 'Gegner' }).first();
  await expect(enemyPanel.getByRole('spinbutton').first()).toBeVisible();
  const enemyShips = page.locator('table.calc-enemy-ships');
  await expect(enemyShips.getByRole('spinbutton').first()).toHaveValue('12');
  const defense = page.locator('table.calc-defense').getByRole('row').first();
  await expect(defense).toContainText(/\d/);
  const defenseBefore = await defense.innerText();

  // Die eigene Flotte startet leer und zeigt nur Schiffe mit Angriff (keine Geleitfregatte)
  await expect(page.getByText('Wähle eigene Schiffe oder „Mindestflotte“, um die Siegchance zu sehen.')).toBeVisible();
  const fleet = page.locator('table.calc-fleet');
  await expect(fleet.getByRole('spinbutton', { name: 'Anzahl Geleitfregatte' })).toHaveCount(0);
  await expect(fleet.getByRole('spinbutton', { name: 'Anzahl Patrouillenjäger' })).toHaveValue('0');
  // Mindestflotte: sicherer Sieg mit Schiffen von daheim oder Hinweis, dass sie nicht reichen
  await page.getByRole('button', { name: 'Mindestflotte' }).click();
  await expect(
    page.locator('.calc-verdict', { hasText: 'Sicherer Sieg' }).or(page.getByText('Die Schiffe daheim reichen nicht für einen sicheren Sieg')),
  ).toBeVisible();
  await expect(page.getByText('Mehr Schiffe als daheim – nur zum Ausprobieren.')).toHaveCount(0);

  // Ohne eigene Schiffe noch kein Ergebnis; „+n“ macht den Sieg sicher
  await page.getByRole('button', { name: 'Flotte leeren' }).click();
  await expect(page.getByText('Wähle eigene Schiffe oder „Mindestflotte“, um die Siegchance zu sehen.')).toBeVisible();
  await fleet.getByRole('spinbutton').first().fill('1');
  await expect(page.locator('.calc-verdict')).toContainText(/Kein Sieg möglich|Sieg unwahrscheinlich/);
  await fleet.getByRole('button', { name: /weitere .* einplanen/ }).first().click();
  await expect(page.locator('.calc-verdict')).toContainText('Sicherer Sieg · Siegchance 100 %');
  await expect(fleet.getByText('sicher').first()).toBeVisible();
  await expect(page.getByText('Mehr Schiffe als daheim – nur zum Ausprobieren.')).toBeVisible();
  await expect(page.locator('table.calc-expected')).toContainText('Eroberte Quadranten');
  await page.screenshot({ path: 'e2e-screenshots/60-kampfrechner.png', fullPage: true });

  // Mehr Verteidigungsgürtel → höhere Verteidigung
  await page.getByRole('spinbutton', { name: 'Verteidigungsgürtel (Stufe)' }).fill('5');
  await expect(defense).not.toHaveText(defenseBefore);

  // Gegner leeren und den angezeigten Berichtstext einfügen
  await page.getByRole('button', { name: 'Gegner leeren' }).click();
  await expect(enemyShips.getByRole('spinbutton').first()).toHaveValue('0');
  await page.getByPlaceholder(/Bericht oder markierten Berichtstext/).fill(`Aufklärung bei ${enemyName}\n${reportText}`);
  await page.getByRole('button', { name: 'Übernehmen', exact: true }).click();
  await expect(page.locator('main').getByRole('status')).toContainText('Aus dem Text übernommen: Rasse, Quadranten, Schiffe, Einrichtungen');
  await expect(page.getByRole('combobox', { name: 'Rasse' })).toHaveValue(enemyRace);
  await expect(page.getByRole('combobox', { name: 'Ziel' })).toHaveValue(session.state.empires[Object.keys(session.state.empires).find((id) => session.state.empires[id]!.name === enemyName)!]!.id);
  await expect(page.getByRole('spinbutton', { name: `Anzahl ${await page.locator('table.calc-enemy-ships td').first().innerText()}` })).toHaveValue('12');
  await expect(page.getByRole('spinbutton', { name: 'Verteidigungsgürtel (Stufe)' })).toHaveValue('0');

  // Austauschformat (z. B. aus dem Chat) einfügen
  await page.getByRole('button', { name: 'Gegner leeren' }).click();
  await page.getByPlaceholder(/Bericht oder markierten Berichtstext/).fill(`[12:00] Cap: schau mal [QR-INTEL v1 race=${enemyRace} q=77 b=scoutStation:7 s=${combat}:40 r=defenseBelt:2] danke`);
  await page.getByRole('button', { name: 'Übernehmen', exact: true }).click();
  await expect(page.locator('main').getByRole('status')).toContainText('Übernommen: kopierter Bericht.');
  await expect(enemyShips.getByRole('spinbutton').first()).toHaveValue('40');
  await expect(page.getByRole('spinbutton', { name: 'Verteidigungsgürtel (Stufe)' })).toHaveValue('2');
  await expect(page.getByRole('spinbutton', { name: 'Quadranten' })).toHaveValue('77');

  // Unlesbares
  await page.getByPlaceholder(/Bericht oder markierten Berichtstext/).fill('nur Gerede');
  await page.getByRole('button', { name: 'Übernehmen', exact: true }).click();
  await expect(page.locator('main').getByRole('status')).toContainText('kein Aufklärungsbericht erkannt');

  // Stand bleibt beim Reiterwechsel erhalten
  await openTab(page, 'Galaxie');
  await openTab(page, 'Kampfrechner');
  await expect(enemyShips.getByRole('spinbutton').first()).toHaveValue('40');

  // Flotte ins Angriffsformular übernehmen: erst mit Ziel möglich, höchstens die Schiffe daheim
  const toAttack = page.getByRole('button', { name: 'Ins Angriffsformular übernehmen' });
  await expect(toAttack).toBeDisabled();
  await expect(page.getByText('Zum Übernehmen ein Ziel wählen.')).toBeVisible();
  await page.getByRole('combobox', { name: 'Ziel' }).selectOption({ label: enemyName });
  await expect(toAttack).toBeEnabled();
  await page.getByRole('button', { name: 'Alle Schiffe daheim' }).click();
  await fleet.getByRole('spinbutton', { name: 'Anzahl Linienkreuzer' }).fill('20');
  await toAttack.click();
  await expect(page).toHaveURL(/#galaxy\/attack-[\w-]+$/);
  const attackPanel = page.locator('.panel', { hasText: `Angriff: ${enemyName}` });
  await expect(attackPanel.getByRole('spinbutton', { name: 'Anzahl Linienkreuzer' })).toHaveValue('20');
  await expect(attackPanel.getByRole('spinbutton', { name: 'Anzahl Patrouillenjäger' })).toHaveValue('0');
  await page.screenshot({ path: 'e2e-screenshots/61-kampfrechner-angriff.png', fullPage: true });
  // Schließen räumt die Adresse auf; erneutes Öffnen startet leer
  await attackPanel.getByRole('button', { name: 'Schließen' }).click();
  await expect(page).toHaveURL(/#galaxy$/);
});

test('Schiffe entlassen: nur im Heimatsektor, mit Rückfrage, 40 % Erstattung (Phase 73)', async ({ page }) => {
  const { session } = fleetSession();
  await loadSession(page, session);
  await openTab(page, 'Werft & Flotte');
  const cruiser = page.getByRole('row', { name: /Linienkreuzer/ });
  const warden = page.getByRole('row', { name: /Signalwacht/ });
  // Alle Linienkreuzer sind in der Flotte unterwegs: nichts zu entlassen
  await expect(cruiser.locator('td[data-label="Heimat"]')).toHaveText('0');
  await expect(cruiser.getByRole('button', { name: 'Entlassen' })).toBeDisabled();

  await expect(warden.locator('td[data-label="Heimat"]')).toHaveText('8');
  const credits = await stat(page, 'Credits').textContent();
  await warden.getByLabel('Anzahl Signalwacht', { exact: true }).fill('3');
  await warden.getByRole('button', { name: 'Entlassen' }).click();
  // Signalwacht 600 Cr + 75 Ti, 3 × 40 % = 720 Cr + 90 Ti
  await expect(warden.getByRole('alert')).toHaveText('3× Signalwacht endgültig entlassen? Du bekommst 720 Credits und 90 Titanium zurück.');
  await page.screenshot({ path: 'e2e-screenshots/60-schiffe-entlassen.png', fullPage: true });
  // Abbrechen lässt alles, wie es war
  await warden.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(warden.getByRole('alert')).toHaveCount(0);
  await expect(warden.locator('td[data-label="Heimat"]')).toHaveText('8');

  await warden.getByRole('button', { name: 'Entlassen' }).click();
  await warden.getByRole('button', { name: 'Ja, entlassen' }).click();
  await expect(warden.locator('td[data-label="Heimat"]')).toHaveText('5');
  await expect(warden.getByRole('button', { name: 'Bauen' })).toBeVisible();
  await expect(stat(page, 'Credits')).toHaveText((Number(credits!.replace(/\./g, '')) + 720).toLocaleString('de-DE'));

  // Mehr als daheim: Knopf gesperrt
  await warden.getByLabel('Anzahl Signalwacht', { exact: true }).fill('6');
  await expect(warden.getByRole('button', { name: 'Entlassen' })).toBeDisabled();

  await openTab(page, 'Kommandozentrale');
  await expect(page.getByText('3× Signalwacht entlassen, 720 Credits und 90 Titanium erstattet')).toBeVisible();
});

test('Über der Kapazität: Warnung in Werft und Statusleiste, Verfall je Tick (Phase 77)', async ({ page }) => {
  const { session } = overCapacitySession();
  await loadSession(page, session);
  const excess = page.getByTestId('over-capacity');
  await expect(excess).toHaveText('25 zu viel');
  await expect(stat(page, 'Kapazität')).toHaveClass(/bad/);
  await openTab(page, 'Werft & Flotte');
  const warning = page.getByTestId('over-capacity-warning');
  await expect(warning).toContainText('Deine Flotte liegt 25 Schiffe über der Kapazität.');
  await expect(warning).toContainText('(jetzt 3)');
  await page.screenshot({ path: 'e2e-screenshots/77-ueber-kapazitaet.png', fullPage: true });

  await nextTick(page);
  await expect(excess).toHaveText('22 zu viel');
  await expect(warning).toContainText('Deine Flotte liegt 22 Schiffe über der Kapazität.');
  await openTab(page, 'Kommandozentrale');
  await expect(page.getByText('Über der Schiffskapazität (25 zu viel): 3× Patrouillenjäger verfallen')).toBeVisible();
});

test('Icons: Statusleiste, Menügruppen, Kosten und Kennzahl-Spalten (0.63.3)', async ({ page }) => {
  await startGame(page);
  // Statusleiste: Icon statt Beschriftung, der Name bleibt zugänglich und erscheint beim Überfahren
  const labels = page.locator('.statusbar .stat .label');
  await expect(labels).toHaveCount(6);
  await expect(labels.locator('svg.qr-icon')).toHaveCount(6);
  await expect(labels.first()).toHaveAttribute('title', 'Tick');
  await expect(stat(page, 'Credits')).toBeVisible();
  // Menügruppen, Feedback und Menü: Icon vor dem Text, Name unverändert
  for (const name of ['Imperium', 'Militär', 'Handel', 'Gemeinschaft', 'Info', 'Feedback', 'Menü']) {
    await expect(group(page, name).locator('svg.qr-icon')).toBeVisible();
  }
  // Kosten: Zahl mit Ressourcen-Icon statt „Cr“/„Ti“, „Cr“ bleibt als unsichtbarer Text
  await openTab(page, 'Werft & Flotte');
  const cost = page.locator('table.data .cost').first();
  await expect(cost.locator('.amount .icon-glyph[title="Credits"]')).toBeVisible();
  await expect(cost).toContainText('Cr');
  // Kennzahl-Spalten: Icon im Kopf, Kürzel als zugänglicher Name, voller Name als Hinweis
  const head = page.locator('table.data').first().locator('thead');
  await expect(head.locator('.icon-glyph[title="Angriff"]')).toBeVisible();
  await expect(head.locator('.icon-glyph[title="Verteidigung"]')).toBeVisible();
  await expect(head.getByText('Bauzeit')).toBeAttached();
  await page.screenshot({ path: 'e2e-screenshots/63-icons-werft.png' });
});

test('Icons für Ereignisarten, Ausgang ✓/✗ und Berichtsfilter (0.63.4)', async ({ page }) => {
  const { session, enemyName } = lostAttackSession();
  await loadSession(page, session);
  // Kommandozentrale: jedes Ereignis hat ein Art-Icon; der verlorene Angriff ein ✗ mit zugänglichem Namen
  const recent = page.locator('.panel', { hasText: 'Letzte Ereignisse' }).locator('li');
  await expect(recent.first().locator('.event-icons svg.qr-icon').first()).toBeVisible();
  const lost = recent.filter({ hasText: enemyName }).filter({ has: page.locator('.event-outcome') }).first();
  await expect(lost.locator('.event-outcome.bad')).toBeVisible();
  await expect(lost).toContainText('Für dich verloren');
  // Berichte: Filter mit Icon, Name bleibt; die Liste zeigt dieselben Icons
  await openTab(page, 'Berichte');
  const combat = page.getByRole('button', { name: 'Kampf', exact: true });
  await expect(combat.locator('svg.qr-icon')).toBeVisible();
  await combat.click();
  const items = page.locator('ul.events > li');
  await expect(items.first().locator('.event-icons')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Alle', exact: true }).locator('svg')).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/63-icons-berichte.png' });
});

test('Gebäude-Icons in Kommandozentrale und Quadranten (0.63.4)', async ({ page }) => {
  await startGame(page);
  const empire = page.locator('table.empire-kv');
  // Gruppen: Ressourcen, Gebiet (mit freien Quadranten), Einrichtungen
  await expect(page.getByRole('table', { name: 'Ressourcen' }).getByRole('row')).toHaveCount(2);
  await expect(page.getByRole('table', { name: 'Gebiet' })).toContainText(/Quadranten\s*50\s*\d+ frei/);
  await expect(page.getByRole('table', { name: 'Einrichtungen' }).getByRole('row')).toHaveCount(10);
  for (const name of ['Weltraumhafen', 'Konstruktionshalle', 'Geheimdienstzentrale']) {
    await expect(empire.getByRole('row', { name: new RegExp(`^${name}`) }).locator('svg.qr-icon')).toBeVisible();
  }
  // 0.71.1: Anteil an den Quadranten hinter jedem Gebäude
  await expect(empire.getByRole('row', { name: /^Weltraumhafen/ }).locator('td').last()).toHaveText(/^\d+(,\d+)?\s%$/);
  await expect(empire.getByRole('button', { name: /^Anteil .+ an deinen Quadranten: / })).toHaveCount(10);
  // Tooltip: genauer Anteil, bei Prozent-Einrichtungen die Gebäude bis zur vollen Wirkung
  const tip = page.getByRole('tooltip');
  await empire.getByRole('button', { name: /^Anteil Weltraumhafen an deinen Quadranten: / }).hover();
  await expect(tip).toHaveText(/^[\d,]+\s% = \d+ von 50 Quadranten$/);
  await openTab(page, 'Quadranten');
  const rows = page.locator('table.data tbody tr');
  await expect(rows.first().locator('td').first().locator('svg.qr-icon')).toBeVisible();
  await expect(rows.locator('td:first-child svg.qr-icon')).toHaveCount(10);
  await page.screenshot({ path: 'e2e-screenshots/63-icons-gebaeude.png' });
  // Konstruktionshalle: volle Wirkung ab 15 % = 8 von 50 Quadranten
  await page.getByRole('row', { name: /^Konstruktionshalle/ }).getByRole('button', { name: /^Anteil Konstruktionshalle an deinen Quadranten: / }).hover();
  await expect(tip).toContainText(/von 50 Quadranten/);
  await expect(tip).toContainText(/Volle Wirkung ab 15\s% = 8 Gebäude(Es fehlen noch \d+|Volle Wirkung erreicht)$/);
  await tip.screenshot({ path: 'e2e-screenshots/77-gebaeudeanteil.png' });
});

test('Werft & Flotte: zeigt die eigenen Flottenbewegungen mit Angriffs- und Spionageflotte (Feedback #26, 0.78.1)', async ({ page }) => {
  const { session, enemyName } = fleetAndSpiesSession();
  await loadSession(page, session);
  await openTab(page, 'Werft & Flotte');
  const movements = page.locator('.panel', { has: page.getByRole('heading', { name: 'Flottenbewegungen', exact: true }) });
  await expect(movements.getByRole('listitem')).toHaveCount(2);
  // 0.80.1: ganz oben, vor den Schiffen im Bau
  await expect(page.locator('main .panel h2').first()).toHaveText('Flottenbewegungen');
  await expect(movements.getByRole('listitem').filter({ hasText: 'Spione (Aufklärung)' })).toContainText(`→ ${enemyName}`);
  await expect(movements.getByRole('listitem').filter({ hasText: 'Spione (Aufklärung)' })).toContainText('5× Nachtfalke');
  await expect(movements.getByRole('listitem').filter({ hasText: 'Linienkreuzer' })).toContainText('30× Linienkreuzer');
});

test('Werft zeigt die Schiffsbrut des Tech-Kollektivs je Schiffstyp und ruht bei voller Kapazität (Phase 84)', async ({ page }) => {
  await loadSession(page, broodSession().session);
  await openTab(page, 'Werft & Flotte');
  const note = page.getByTestId('ship-brood');
  await expect(note).toContainText('Schiffsbrut: +3 Schiffe pro Tick');
  await expect(note).toContainText('deiner 100 Quadranten');
  await expect(note).not.toContainText('ruht');
  const combat = page.locator('.panel', { has: page.getByRole('heading', { name: 'Kampfschiffe', exact: true }) });
  await expect(combat.getByRole('columnheader', { name: 'Brut/Tick' })).toBeVisible();
  await expect(combat.getByRole('row').filter({ hasText: 'Sprengdrohne' }).locator('td[data-label="Brut/Tick"]')).toHaveText('+2,25');
  await expect(combat.getByRole('row').filter({ hasText: 'Schutzdrohne' }).locator('td[data-label="Brut/Tick"]')).toHaveText('+0,75');

  await loadSession(page, broodSession(true).session);
  await openTab(page, 'Werft & Flotte');
  await expect(page.getByTestId('ship-brood')).toContainText('Die Brut ruht');
});

test('Werft: Spezialschiff mit Fähigkeit, Freischaltung und Höchstzahl (Phase 92)', async ({ page }) => {
  await loadSession(page, specialShipSession(false).session);
  await openTab(page, 'Werft & Flotte');
  const panel = page.getByTestId('special-ship');
  await expect(panel.getByRole('row').filter({ hasText: 'Leitstern' })).toBeVisible();
  await expect(panel).toContainText('Angriff und Verteidigung der Flotte');
  await expect(page.getByTestId('special-ship-limit')).toContainText('0 von höchstens 2 Spezialschiffen');
  await expect(page.getByTestId('special-ship-locked')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Bauen' })).toBeDisabled();
  // Nicht in der Tabelle der normalen Kampfschiffe
  const combat = page.locator('.panel', { has: page.getByRole('heading', { name: 'Kampfschiffe', exact: true }) });
  await expect(combat.getByRole('row').filter({ hasText: 'Leitstern' })).toHaveCount(0);

  await loadSession(page, specialShipSession().session);
  await openTab(page, 'Werft & Flotte');
  await expect(page.getByTestId('special-ship-locked')).toHaveCount(0);
  await page.getByTestId('special-ship').getByRole('button', { name: 'Bauen' }).click();
  await expect(page.getByTestId('special-ship-limit')).toContainText('1 von höchstens 2 Spezialschiffen');
  await page.screenshot({ path: 'e2e-screenshots/92-spezialschiff.png', fullPage: true });
});

test('Werft: auch Terraner haben seit Phase 93 ihr Spezialschiff', async ({ page }) => {
  await loadSession(page, overCapacitySession().session);
  await openTab(page, 'Werft & Flotte');
  const panel = page.getByTestId('special-ship');
  await expect(panel.getByRole('row').filter({ hasText: 'Bergungsträger' })).toBeVisible();
  await expect(panel).toContainText('höchstens 15 % der Verluste');
  await expect(page.getByTestId('special-ship-locked')).toBeVisible();
});

test('Tiefenbohrschiff: Förderung in der Kommandozentrale, Entlassen nennt Nexium (0.87.1)', async ({ page }) => {
  const { session } = specialShipSession(true, 'korund');
  const state = updateEmpire(session.state, session.playerId, (e) => ({ ...e, ships: { korundDeepDriller: 2 } }));
  await loadSession(page, { ...session, state });
  await expect(page.getByTestId('ship-production')).toHaveText('davon Tiefenbohrschiffe: +40 Titanium und +2 Nexium je Tick');
  await openTab(page, 'Werft & Flotte');
  await page.getByTestId('special-ship').getByRole('button', { name: 'Entlassen' }).click();
  await expect(page.getByTestId('special-ship')).toContainText(/Du bekommst [\d.]+ Credits, [\d.]+ Titanium und [\d.]+ Nexium zurück\./);
});

test('Kampfbericht nennt die Beute des Hortplünderers (Phase 93)', async ({ page }) => {
  const { session, enemyName } = plunderSession();
  await loadSession(page, session);
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Kampf', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(enemyName) }).first().click();
  await expect(page.getByRole('row', { name: /Geplündert \(Hortplünderer\)/ })).toContainText('Nexium');
  await page.screenshot({ path: 'e2e-screenshots/93-kampfbericht-pluenderung.png', fullPage: true });
});

test('Werft zeigt ohne Schiffsbrut keine Brut-Spalte', async ({ page }) => {
  await loadSession(page, overCapacitySession().session);
  await openTab(page, 'Werft & Flotte');
  await expect(page.getByRole('columnheader', { name: 'Brut/Tick' })).toHaveCount(0);
  await expect(page.getByTestId('ship-brood')).toHaveCount(0);
});
