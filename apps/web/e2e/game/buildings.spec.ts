import { expect, test } from '../test';
import type { Locator, Page } from '@playwright/test';
import { hangarSession, loadSession, pioneerSession, upgradeSession } from '../fixtures';
import { nextTick, openMenu, openTab } from '../nav';
import { startGame, stat, ticks, panel, researchRow, pickMax, expectNoMax } from './helpers';

// Einzelspiel: Einrichtungen, Quadranten und Warteschlangen
// Rein lokale Tests (eigene Seite, eigener localStorage, kein Server): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker und bestimmte die Dauer des Chromium-Jobs in CI.
test.describe.configure({ mode: 'parallel' });

test('Gebäude bauen: Auftrag, Kosten, Fertigstellung', async ({ page }) => {
  await startGame(page);
  await expect(stat(page, 'Credits')).toHaveText('50.000');

  await openTab(page, 'Quadranten');
  // Den Umschalter der Einrichtungen gibt es nur auf dem Smartphone (0.90.1); am Desktop stehen alle in einer Tabelle
  await expect(page.getByRole('group', { name: 'Gruppe', exact: true })).toBeHidden();
  await expect(page.getByRole('row', { name: /Geheimdienstzentrale/ })).toBeVisible();
  const row = page.getByRole('row', { name: /Weltraumhafen/ });
  await row.getByLabel('Anzahl Weltraumhafen', { exact: true }).fill('2');
  await row.getByRole('button', { name: 'Bauen' }).click();
  // 2 × 2.400 Credits, Einrichtungen kosten seit Phase 73 kein Titanium
  await expect(stat(page, 'Credits')).toHaveText('45.200');
  await expect(stat(page, 'Titanium')).toHaveText('10.000');
  await expect(row.getByRole('cell').nth(3)).toHaveText('2'); // Im Bau

  // 0.97.1: Panel „Imperium“ zeigt die laufenden Aufträge hinter der Anzahl, abschaltbar in den Einstellungen
  await page.getByLabel('Anzahl Quadranten', { exact: true }).fill('3');
  await page.locator('.panel', { hasText: 'Quadranten annektieren' }).getByRole('button', { name: 'Annektieren' }).click();
  await openTab(page, 'Kommandozentrale');
  const empire = page.locator('.overview-slot[data-panel="empire"]');
  await expect(empire.getByRole('row', { name: /^Weltraumhafen/ })).toContainText('10 +2 im Bau');
  await expect(empire.getByRole('row', { name: /^Quadranten/ })).toContainText('50 +3 im Bau');
  await expect(empire.getByRole('row', { name: /^Dock/ })).not.toContainText('im Bau');
  await empire.getByRole('button', { name: /^Einstellungen: / }).click();
  await empire.getByRole('button', { name: 'Im Bau befindliche Einrichtungen und Quadranten anzeigen' }).click();
  await expect(empire).not.toContainText('im Bau');
  await empire.getByRole('button', { name: 'Im Bau befindliche Einrichtungen und Quadranten anzeigen' }).click();
  await empire.getByRole('button', { name: 'Schließen' }).click();
  await expect(empire.getByRole('row', { name: /^Weltraumhafen/ })).toContainText('+2 im Bau');
  await openTab(page, 'Quadranten');

  await ticks(page, 20); // Bauzeit Weltraumhafen (STANDARD_BUILD_TICKS)
  await expect(row.getByRole('cell').nth(2)).toHaveText('12'); // Bestand
  await openTab(page, 'Kommandozentrale');
  await expect(page.getByText('2× Weltraumhafen fertiggestellt')).toBeVisible();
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
  await expect(buildings.getByRole('listitem')).toHaveText(['1× Dock noch 18 Tick(s) Abbrechen', '1 Quadrant(en) noch 19 Tick(s) Abbrechen', '2× Weltraumhafen noch 19 Tick(s) Abbrechen']);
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
  await expect(ships.getByRole('listitem')).toHaveText([/^1× Klauenjäger noch \d+ Tick\(s\) Abbrechen$/]);
  await page.screenshot({ path: 'e2e-screenshots/35-im-bau-werft.png', fullPage: true });

  await ticks(page, 20); // alle Bauaufträge und der Quadrantenkauf fertig, genug Credits für die Forschung
  await openTab(page, 'Forschung');
  await researchRow(page, 'Tiefenbohrer').getByRole('button', { name: 'Erforschen' }).click();
  await nextTick(page);
  await expect(page.locator('.in-progress li')).toHaveText(['Tiefenbohrer, Stufe 1 noch 15 Tick(s) Abbrechen']);
  await page.locator('.panel').first().screenshot({ path: 'e2e-screenshots/36-in-arbeit-forschung.png' });

  // Fertige Aufträge verschwinden aus der Liste; der gekaufte Quadrant ist angekommen
  await openTab(page, 'Quadranten');
  await expect(buildings).toContainText('Keine Einrichtungen im Bau und keine Quadrantenkäufe unterwegs.');
  await openTab(page, 'Kommandozentrale');
  await expect(page.getByText('1 neue(r) Quadrant(en) gehören jetzt zu deinem Imperium')).toBeVisible();
});

test('Laufende Aufträge abbrechen: Rückfrage, Erstattung nur bei Schiffen (Phase 111)', async ({ page }) => {
  await startGame(page);

  await openTab(page, 'Quadranten');
  const buildings = panel(page, 'Im Bau');
  await page.getByRole('row', { name: /^Dock/ }).getByRole('button', { name: 'Bauen' }).click();
  await buildings.getByRole('button', { name: '1× Dock abbrechen' }).click();
  await expect(buildings.getByRole('alert')).toHaveText('1× Dock abbrechen? Die Kosten werden nicht erstattet.');
  // Weiterlaufen lassen schließt die Rückfrage
  await buildings.getByRole('button', { name: 'Weiterlaufen lassen' }).click();
  await expect(buildings.getByRole('alert')).toHaveCount(0);
  await buildings.getByRole('button', { name: '1× Dock abbrechen' }).click();
  await buildings.screenshot({ path: 'e2e-screenshots/111-abbrechen-rueckfrage.png' });
  await buildings.getByRole('button', { name: 'Endgültig abbrechen' }).click();
  await expect(buildings).toContainText('Keine Einrichtungen im Bau und keine Quadrantenkäufe unterwegs.');

  await openTab(page, 'Werft & Flotte');
  const ships = panel(page, 'Schiffe im Bau');
  await page.getByRole('row', { name: /Klauenjäger/ }).getByRole('button', { name: 'Bauen' }).click();
  const credits = await stat(page, 'Credits').textContent();
  await ships.getByRole('button', { name: '1× Klauenjäger abbrechen' }).click();
  await expect(ships.getByRole('alert')).toHaveText(/^1× Klauenjäger abbrechen\? Erstattet werden [\d.]+ Credits und [\d.]+ Titanium \(wie beim Entlassen\)\.$/);
  await ships.getByRole('button', { name: 'Endgültig abbrechen' }).click();
  await expect(ships).toContainText('Keine Schiffe im Bau.');
  await expect(stat(page, 'Credits')).not.toHaveText(credits!);

  await ticks(page, 20); // genug für die Forschung (wie im Test oben)
  await openTab(page, 'Forschung');
  await researchRow(page, 'Tiefenbohrer').getByRole('button', { name: 'Erforschen' }).click();
  await page.getByRole('button', { name: 'Tiefenbohrer, Stufe 1 abbrechen' }).click();
  await page.getByRole('button', { name: 'Endgültig abbrechen' }).click();
  await expect(page.getByText('Gerade läuft keine Forschung.')).toBeVisible();

  await openTab(page, 'Berichte');
  await expect(page.getByText(/Laufender Auftrag abgebrochen: .*Klauenjäger, [\d.]+ Credits und [\d.]+ Titanium erstattet/)).toBeVisible();
});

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
  await expect(queue.getByRole('listitem').nth(1)).toContainText('startet mit dem nächsten Tick');
  await expect(stat(page, 'Credits')).toHaveText('50.000'); // bezahlt wird erst beim Start
  // Dauer und frühestes Ende auch bei Einrichtungen (0.97.1); sie laufen parallel, das Ende ist nicht kumuliert
  const buildTimes = queue.locator('.queue-time');
  await expect(buildTimes).toHaveCount(2);
  await expect(buildTimes.first()).toHaveText(/^Dauer \d+ Tick\(s\) · fertig frühestens in \d+ Tick\(s\)$/);
  await expect(buildTimes.nth(1)).toHaveText((await buildTimes.first().textContent())!);

  // Quadranten einreihen: eigene Warteschlange
  await page.getByLabel('Anzahl Quadranten', { exact: true }).fill('3');
  await page.locator('.panel').filter({ hasText: 'Quadranten annektieren' }).getByRole('button', { name: 'Einreihen' }).click();
  await expect(page.getByRole('list', { name: 'Warteschlange: Quadranten' })).toContainText('3 Quadrant(en)');
  await expect(page.getByRole('list', { name: 'Warteschlange: Quadranten' }).locator('.queue-time')).toHaveText(/^Dauer \d+ Tick\(s\)/);
  await page.screenshot({ path: 'e2e-screenshots/14-warteschlangen.png', fullPage: true });

  // Verschieben und Entfernen
  await expect(page.getByRole('button', { name: '2× Dock nach oben' })).toBeDisabled();
  await page.getByRole('button', { name: '1× Weltraumhafen nach oben' }).click();
  await expect(queue.getByRole('listitem').first()).toContainText('1× Weltraumhafen');
  // Ganz nach unten / oben, nur unter den Einträgen dieser Art (die Quadranten stehen dahinter)
  await expect(page.getByRole('button', { name: '2× Dock ganz nach unten' })).toBeDisabled();
  await page.getByRole('button', { name: '1× Weltraumhafen ganz nach unten' }).click();
  await expect(queue.getByRole('listitem').last()).toContainText('1× Weltraumhafen');
  await page.getByRole('button', { name: '1× Weltraumhafen ganz nach oben' }).click();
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
  // Dauer und frühestes Ende je Eintrag (0.90.3); das Ende des zweiten folgt auf das des ersten
  const times = research.locator('.queue-time');
  await expect(times.first()).toHaveText(/^Dauer \d+ Tick\(s\) · fertig frühestens in \d+ Tick\(s\)$/);
  const finish = async (i: number) => Number((await times.nth(i).textContent())!.match(/in (\d+) Tick/)![1]);
  expect(await finish(1)).toBeGreaterThan(await finish(0));
  await page.screenshot({ path: 'e2e-screenshots/15-warteschlange-forschung.png', fullPage: true });
});

test('Gemeinsame Warteschlange: alle Arten in einer Liste, ganz nach oben, Schalter streng / erstes machbares (Phase 126)', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Forschung');
  await page.getByRole('row', { name: /^Waffentechnologie/ }).getByRole('button', { name: 'Einreihen' }).click();
  await openTab(page, 'Quadranten');
  await page.getByRole('row', { name: /Weltraumhafen/ }).getByRole('button', { name: 'Einreihen' }).click();
  await page.locator('.panel').filter({ hasText: 'Quadranten annektieren' }).getByRole('button', { name: 'Einreihen' }).click();

  await openTab(page, 'Warteschlange');
  const list = page.getByRole('list', { name: 'Gemeinsame Warteschlange' });
  const items = list.getByRole('listitem');
  await expect(items).toHaveCount(3);
  await expect(items.first()).toContainText('Waffentechnologie, Stufe 1');
  await expect(items.first()).toContainText('wartet: Nicht genug Credits');
  // Streng: alles darunter wartet mit
  await expect(items.nth(1)).toContainText('1× Weltraumhafen');
  await expect(items.nth(1)).toContainText('wartet auf einen Eintrag darüber');
  const strict = page.getByRole('group', { name: 'Reihenfolge' }).getByRole('button', { name: 'Streng' });
  await expect(strict).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'e2e-screenshots/14b-gemeinsame-warteschlange.png', fullPage: true });

  // Ganz nach oben
  await expect(page.getByRole('button', { name: 'Waffentechnologie, Stufe 1 ganz nach oben' })).toBeDisabled();
  await page.getByRole('button', { name: '1 Quadrant(en) ganz nach oben' }).click();
  await expect(items.first()).toContainText('1 Quadrant(en)');
  // Ganz nach unten: an beiden anderen Einträgen vorbei
  await page.getByRole('button', { name: '1 Quadrant(en) ganz nach unten' }).click();
  await expect(items.last()).toContainText('1 Quadrant(en)');
  await expect(page.getByRole('button', { name: '1 Quadrant(en) ganz nach unten' })).toBeDisabled();
  await expect(items.first()).toContainText('Waffentechnologie, Stufe 1');

  // Erstes machbares: Hafen und Quadranten starten trotz wartender Forschung
  await page.getByRole('group', { name: 'Reihenfolge' }).getByRole('button', { name: 'Erstes machbares' }).click();
  await expect(strict).toHaveAttribute('aria-pressed', 'false');
  await expect(items.nth(1)).toContainText('startet mit dem nächsten Tick');
  await nextTick(page);
  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText('Waffentechnologie, Stufe 1');
  // „In Arbeit“ steht oben im selben Reiter
  await expect(page.getByRole('list', { name: 'Einrichtungen' })).toContainText('1× Weltraumhafen');
});

/** Zieht einen Eintrag mit der Maus am Griff vor bzw. hinter einen anderen; prüft unterwegs die Einfügemarke. */
async function dragEntry(page: Page, list: Locator, from: string, to: string, where: 'before' | 'after', shot?: string) {
  const handle = list.getByRole('button', { name: `${from} verschieben: ziehen oder Pfeiltasten` });
  // Liste in die Mitte des Fensters: am Rand würde die Seite beim Ziehen mitscrollen
  await list.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const h = (await handle.boundingBox())!;
  const t = (await list.getByRole('listitem').filter({ hasText: to }).boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2, where === 'before' ? t.y + 4 : t.y + t.height - 4, { steps: 8 });
  await expect(list.locator(where === 'before' ? '.queue-drop-before' : '.queue-drop-after')).toContainText(to);
  await expect(list.locator('.queue-dragging')).toContainText(from);
  if (shot) await page.screenshot({ path: `e2e-screenshots/${shot}.png` });
  await page.mouse.up();
  await expect(list.locator('.queue-dragging, .queue-drop-before, .queue-drop-after')).toHaveCount(0);
}

/** Reihenfolge der Liste: Eintrag i enthält names[i] */
async function expectOrder(list: Locator, names: string[]) {
  await expect(list.getByRole('listitem')).toHaveCount(names.length);
  for (const [i, name] of names.entries()) await expect(list.getByRole('listitem').nth(i)).toContainText(name);
}

test('Warteschlange per Drag & Drop sortieren: Art-Panel nur unter derselben Art, Reiter in der ganzen Liste (Phase 126)', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Quadranten');
  await page.getByRole('row', { name: /^Dock/ }).getByRole('button', { name: 'Einreihen' }).click();
  await page.locator('.panel').filter({ hasText: 'Quadranten annektieren' }).getByRole('button', { name: 'Einreihen' }).click();
  await page.getByRole('row', { name: /Weltraumhafen/ }).getByRole('button', { name: 'Einreihen' }).click();
  await page.getByRole('row', { name: /Titanium-Mine/ }).getByRole('button', { name: 'Einreihen' }).click();
  const buildings = page.getByRole('list', { name: 'Warteschlange: Einrichtungen' });
  await expect(buildings.getByRole('listitem')).toHaveCount(3);
  // Griff: mindestens 40 px, Touch nur am Griff abgefangen
  const handle = buildings.getByRole('button', { name: '1× Dock verschieben: ziehen oder Pfeiltasten' });
  const box = (await handle.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(40);
  await expect(handle).toHaveCSS('touch-action', 'none');

  // Art-Panel: Mine vor das Dock ziehen; die Quadranten bleiben in der ganzen Liste hinter dem Dock
  await dragEntry(page, buildings, '1× Titanium-Mine', '1× Dock', 'before', '14c-warteschlange-ziehen-marke');
  await expect(buildings.getByRole('listitem').nth(0)).toContainText('1× Titanium-Mine');
  await expect(buildings.getByRole('listitem').nth(1)).toContainText('1× Dock');
  await expect(buildings.getByRole('listitem').nth(2)).toContainText('1× Weltraumhafen');
  await page.screenshot({ path: 'e2e-screenshots/14c-warteschlange-gezogen.png', fullPage: true });

  await openTab(page, 'Warteschlange');
  const list = page.getByRole('list', { name: 'Gemeinsame Warteschlange' });
  await expectOrder(list, ['1× Titanium-Mine', '1× Dock', '1 Quadrant(en)', '1× Weltraumhafen']);
  // Reiter: ganze Liste, die Mine hinter den Hafen ans Ende, die Quadranten nach oben
  await dragEntry(page, list, '1× Titanium-Mine', '1× Weltraumhafen', 'after');
  await expectOrder(list, ['1× Dock', '1 Quadrant(en)', '1× Weltraumhafen', '1× Titanium-Mine']);
  await dragEntry(page, list, '1 Quadrant(en)', '1× Dock', 'before');
  await expectOrder(list, ['1 Quadrant(en)', '1× Dock', '1× Weltraumhafen', '1× Titanium-Mine']);
  // Pfeiltasten am Griff verschieben um eine Stelle
  await list.getByRole('button', { name: '1× Dock verschieben: ziehen oder Pfeiltasten' }).focus();
  await page.keyboard.press('ArrowDown');
  await expectOrder(list, ['1 Quadrant(en)', '1× Weltraumhafen', '1× Dock', '1× Titanium-Mine']);
  await expect(list.getByRole('button', { name: '1× Dock verschieben: ziehen oder Pfeiltasten' })).toBeFocused();
  await page.screenshot({ path: 'e2e-screenshots/14d-gemeinsame-warteschlange-gezogen.png', fullPage: true });
});

test('Eingeklappte Panels zeigen eine Kurzfassung hinter dem Titel (0.97.1)', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Quadranten');
  const port = page.getByRole('row', { name: /Weltraumhafen/ });
  await port.getByRole('button', { name: 'Bauen' }).click();
  const dock = page.getByRole('row', { name: /^Dock/ });
  await dock.getByLabel('Anzahl Dock', { exact: true }).fill('2');
  await dock.getByRole('button', { name: 'Einreihen' }).click();
  const work = page.locator('.panel').filter({ has: page.getByRole('button', { name: 'Im Bau', exact: true }) });
  const queue = page.locator('.panel').filter({ has: page.getByRole('button', { name: 'Warteschlange: Einrichtungen', exact: true }) });
  // Aufgeklappt keine Kurzfassung
  await expect(work.locator('.panel-summary')).toHaveCount(0);
  await work.getByRole('button', { name: 'Im Bau', exact: true }).click();
  await expect(work.locator('.panel-summary')).toHaveText(/^1 in Arbeit · nächstes fertig in \d+ T$/);
  await queue.getByRole('button', { name: 'Warteschlange: Einrichtungen', exact: true }).click();
  await expect(queue.locator('.panel-summary')).toHaveText('1 eingereiht · zuerst: 2× Dock');
  await page.screenshot({ path: 'e2e-screenshots/97-eingeklappt-kurzfassung.png', fullPage: true });
  // Wieder aufklappen: Inhalt statt Kurzfassung
  await work.getByRole('button', { name: 'Im Bau', exact: true }).click();
  await expect(work.locator('.panel-summary')).toHaveCount(0);
  await queue.getByRole('button', { name: 'Warteschlange: Einrichtungen', exact: true }).click();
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

test('Ausbaustufen: gesperrt ohne Nexium-Synthese, Ausbau mit Kosten, Laufzeit, Wirkung und Aufschlag (Phase 146)', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Quadranten');
  await expect(page.getByTestId('upgrades-locked')).toHaveText('Ausbaustufen schaltest du mit der Forschung „Nexium-Synthese“ frei.');

  await loadSession(page, upgradeSession().session);
  await openTab(page, 'Quadranten');
  const upgrades = panel(page, 'Ausbaustufen');
  const scouts = upgrades.getByRole('row', { name: /^Späher-Station/ });
  await expect(scouts.getByRole('cell').nth(1)).toHaveText('1 / 3');
  await expect(scouts.getByRole('cell').nth(2)).toHaveText('Bonus ×1');
  await expect(scouts.getByRole('cell').nth(3)).toHaveText('Bonus ×1,5');
  // 60 Stationen × 100 Nexium; Aufschlag je späterem Neubau 100 Nexium
  await expect(scouts.getByRole('cell').nth(4)).toContainText('6.000');
  await expect(scouts.getByRole('cell').nth(5)).toContainText('100');
  await expect(upgrades.getByRole('row', { name: /^Dock/ }).getByRole('cell').nth(3)).toHaveText('24 Plätze je Dock');
  await expect(panel(page, 'Einrichtungen').getByRole('row', { name: /^Späher-Station/ }).getByRole('cell').nth(1)).toContainText(/\+20\s%/);

  await scouts.getByRole('button', { name: 'Ausbauen' }).click();
  await expect(stat(page, 'Nexium')).toHaveText('14.000');
  await expect(scouts).toContainText('Ausbau auf Stufe 2 läuft');
  // während des Ausbaus: Zielstufe als nächste, keine Kosten mehr
  await expect(scouts.getByRole('cell').nth(3)).toHaveText('Bonus ×1,5');
  await expect(scouts.getByRole('cell').nth(4)).toHaveText('–');
  await expect(panel(page, 'Im Bau')).toContainText('Ausbau Späher-Station → Stufe 2');
  // nur ein Ausbau gleichzeitig (Phase 151): Docks sind gesperrt und warten in der Warteschlange
  const docks = upgrades.getByRole('row', { name: /^Dock/ });
  await expect(docks.getByRole('button', { name: 'Ausbauen' })).toBeDisabled();
  await expect(docks).toContainText('Es läuft bereits ein Ausbau');
  await upgrades.getByRole('row', { name: /^Dock/ }).getByRole('button', { name: 'Einreihen' }).click();
  await expect(panel(page, 'Warteschlange: Ausbau')).toContainText('Ausbau Dock');

  await ticks(page, 24);
  await expect(docks).toContainText('Ausbau auf Stufe 2 läuft');
  await expect(scouts.getByRole('cell').nth(1)).toHaveText('2 / 3');
  await expect(scouts.getByRole('cell').nth(2)).toHaveText('Bonus ×1,5');
  // Neubau kostet jetzt zusätzlich Nexium, die Stufe steht am Namen
  const buildRow = panel(page, 'Einrichtungen').getByRole('row', { name: /^Späher-Station/ });
  await expect(buildRow.getByRole('cell').first()).toContainText('Stufe 2');
  await expect(buildRow.getByRole('cell').nth(5)).toContainText('100');
  // 0.110.2: der Anteil bleibt der wirklich bebaute, die Grenze für die volle Wirkung sinkt mit der Stufe
  await buildRow.getByRole('button', { name: /^Anteil Späher-Station an deinen Quadranten: / }).hover();
  await expect(page.getByRole('tooltip')).toHaveText(/^20\s% = 60 von 300 QuadrantenVolle Wirkung ab 26,7\s% = 80 GebäudeEs fehlen noch 20$/);
  await openTab(page, 'Kommandozentrale');
  await expect(page.getByText('Späher-Station auf Stufe 2 ausgebaut')).toBeVisible();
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
  await page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Einrichtungen', exact: true }).click();
  await page.locator('.help-details > summary').click();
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

test('Kommandozentrale auf dem Desktop: Auftrag oben, Imperium dreispaltig, Panels nebeneinander (0.90.4)', async ({ page }) => {
  await startGame(page);
  const box = async (sel: string) => (await page.locator(sel).first().boundingBox())!;
  const quest = await box('.quest-panel');
  const empire = await box('.empire-panel');
  // Auftrag steht ganz oben und ist so breit wie das Imperium
  expect(quest.y).toBeLessThan(empire.y);
  expect(Math.abs(quest.width - empire.width)).toBeLessThan(2);
  // Ressourcen in Spalte 1, Einrichtungen rechts daneben auf zwei Spalten (eine Tabelle mit 10 Zeilen)
  const resources = (await page.getByRole('table', { name: 'Ressourcen' }).boundingBox())!;
  const buildings = page.getByRole('table', { name: 'Einrichtungen' });
  const buildingsBox = (await buildings.boundingBox())!;
  expect(buildingsBox.x).toBeGreaterThan(resources.x + resources.width);
  const rows = buildings.getByRole('row');
  await expect(rows).toHaveCount(10);
  const first = (await rows.nth(0).boundingBox())!;
  const sixth = (await rows.nth(5).boundingBox())!;
  expect(Math.abs(first.y - sixth.y)).toBeLessThan(2);
  expect(sixth.x).toBeGreaterThan(first.x + first.width - 1);
  // Fortschritt, Flotten und Ereignisse nebeneinander
  const panels = await Promise.all(['In Arbeit', 'Flottenbewegungen', 'Letzte Ereignisse'].map((title) =>
    page.locator('section.panel').filter({ has: page.getByRole('heading', { name: title, exact: true }) }).boundingBox(),
  ));
  expect(panels[0]!.y).toBeGreaterThan(empire.y + empire.height);
  expect(Math.abs(panels[0]!.y - panels[1]!.y)).toBeLessThan(2);
  expect(Math.abs(panels[0]!.y - panels[2]!.y)).toBeLessThan(2);
  expect(panels[1]!.x).toBeGreaterThan(panels[0]!.x + panels[0]!.width);
  expect(panels[2]!.x).toBeGreaterThan(panels[1]!.x + panels[1]!.width);
  await page.screenshot({ path: 'e2e-screenshots/96-kommandozentrale-desktop.png', fullPage: true });
});

test('Kommandozentrale: Hilfe-Icon steht direkt hinter dem Panel-Titel (0.108.1)', async ({ page }) => {
  await startGame(page);
  const head = page.locator('.overview-slot[data-panel="quest"] .panel-head');
  const title = (await head.getByRole('heading').boundingBox())!;
  const help = (await head.locator('.help-link').boundingBox())!;
  expect(Math.abs(help.x - (title.x + title.width))).toBeLessThan(20);
});

test('Kommandozentrale anordnen: Reihenfolge und Spalten wählen, gemerkt, Standard; Logo führt zurück (0.91.1)', async ({ page }) => {
  await startGame(page);
  const slots = page.locator('.grid.overview > .overview-slot');
  const slot = (id: string) => page.locator(`.overview-slot[data-panel="${id}"]`);
  await page.getByRole('button', { name: 'Anordnen' }).click();
  // Im Bearbeiten-Modus beginnt die Anordnung mit der sichtbaren Standardanordnung (Auftrag oben)
  await expect(slots.first()).toHaveAttribute('data-panel', 'quest');
  await expect(page.getByRole('button', { name: 'Aufträge nach oben' })).toBeDisabled();
  // Letzte Ereignisse ganz nach oben schieben und über alle drei Spalten ziehen
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Letzte Ereignisse nach oben' }).click();
  await expect(slots.first()).toHaveAttribute('data-panel', 'recent');
  await slot('recent').getByRole('button', { name: '3 Spalte(n)' }).click();
  // Imperium nur auf zwei Spalten, Flotten daneben in der dritten
  await slot('empire').getByRole('button', { name: '2 Spalte(n)' }).click();
  await page.screenshot({ path: 'e2e-screenshots/96b-kommandozentrale-anordnen.png', fullPage: true });
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.locator('.overview-slot-controls')).toHaveCount(0);
  const recent = (await slot('recent').boundingBox())!;
  const empire = (await slot('empire').boundingBox())!;
  const quest = (await slot('quest').boundingBox())!;
  expect(recent.y).toBeLessThan(quest.y);
  expect(Math.abs(recent.width - quest.width)).toBeLessThan(2);
  expect(empire.width).toBeLessThan(quest.width * 0.75);
  expect(empire.width).toBeGreaterThan(quest.width * 0.55);
  // Im Platz über zwei Spalten stehen die Einrichtungen neben den Ressourcen, aber einspaltig (Container-Abfrage, 0.92.0)
  const resources = (await page.getByRole('table', { name: 'Ressourcen' }).boundingBox())!;
  const buildingsTable = page.getByRole('table', { name: 'Einrichtungen' });
  const buildings = (await buildingsTable.boundingBox())!;
  expect(buildings.x).toBeGreaterThan(resources.x + resources.width);
  const buildingRows = buildingsTable.getByRole('row');
  expect((await buildingRows.nth(5).boundingBox())!.y).toBeGreaterThan((await buildingRows.nth(0).boundingBox())!.y + 1);
  // Ereignisse über drei Spalten zweispaltig; Flotten in einer Spalte gestapelt (Heimatsektor unter den Bewegungen)
  await expect(slot('recent').locator('ul.events')).toHaveCSS('column-count', '2');
  const moving = (await slot('fleets').locator('.fleets-moving').boundingBox())!;
  const home = (await slot('fleets').locator('.fleets-home').boundingBox())!;
  expect(home.y).toBeGreaterThanOrEqual(moving.y + moving.height - 1);
  // Imperium auf einer Spalte: Ressourcen und Einrichtungen untereinander
  await page.getByRole('button', { name: 'Anordnen' }).click();
  await slot('empire').getByRole('button', { name: '1 Spalte(n)' }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  const narrowResources = (await page.getByRole('table', { name: 'Ressourcen' }).boundingBox())!;
  expect((await buildingsTable.boundingBox())!.y).toBeGreaterThan(narrowResources.y + narrowResources.height);
  // Nach dem Neuladen bleibt die Anordnung
  await page.reload();
  await expect(slots.first()).toHaveAttribute('data-panel', 'recent');
  // Name im Kopf führt aus einer anderen Ansicht zurück in die Kommandozentrale
  await openTab(page, 'Forschung');
  await page.getByRole('link', { name: 'QUADRANT REIGN' }).click();
  await expect(page).toHaveURL(/#overview$/);
  // Standard stellt die ursprüngliche Anordnung wieder her
  await page.getByRole('button', { name: 'Anordnen' }).click();
  await page.getByRole('button', { name: 'Standard' }).click();
  await expect(slots.first()).toHaveAttribute('data-panel', 'quest');
  expect(Math.abs((await slot('empire').boundingBox())!.width - quest.width)).toBeLessThan(2);
});

test('Kommandozentrale: Panels aus- und einblenden, gemerkt, Standard (0.92.2)', async ({ page }) => {
  await startGame(page);
  const slot = (id: string) => page.locator(`.overview-slot[data-panel="${id}"]`);
  await page.getByRole('button', { name: 'Anordnen' }).click();
  const show = page.getByRole('button', { name: 'Flottenbewegungen anzeigen' });
  await expect(show).toHaveAttribute('aria-pressed', 'true');
  await show.click();
  await expect(show).toHaveAttribute('aria-pressed', 'false');
  // Im Bearbeiten-Modus bleibt der Platz mit Hinweis stehen, damit es sich wieder einblenden lässt
  await expect(slot('fleets')).toContainText('Ausgeblendet');
  await expect(slot('fleets').getByRole('heading', { name: 'Flottenbewegungen' })).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/96c-kommandozentrale-ausblenden.png', fullPage: true });
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(slot('fleets')).toHaveCount(0);
  await expect(slot('recent')).toBeVisible();
  // Nach dem Neuladen bleibt es ausgeblendet
  await page.reload();
  await expect(slot('recent')).toBeVisible();
  await expect(slot('fleets')).toHaveCount(0);
  // Wieder einblenden
  await page.getByRole('button', { name: 'Anordnen' }).click();
  await show.click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(slot('fleets')).toBeVisible();
  // Alles aus: Hinweis statt leerer Seite; „Standard“ blendet alles wieder ein
  await page.getByRole('button', { name: 'Anordnen' }).click();
  for (const name of ['Imperium', 'Aufträge', 'Leerlauf', 'In Arbeit', 'Flottenbewegungen', 'Letzte Ereignisse', 'Verlauf']) await page.getByRole('button', { name: `${name} anzeigen` }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.locator('.overview-slot')).toHaveCount(0);
  await expect(page.getByText('Alle Panels sind ausgeblendet.')).toBeVisible();
  await page.getByRole('button', { name: 'Anordnen' }).click();
  await page.getByRole('button', { name: 'Standard' }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(slot('empire')).toBeVisible();
  await expect(slot('fleets')).toBeVisible();
});

test('Kommandozentrale: einzelne Leerlauf-Meldung nutzt die volle Breite (0.109.0)', async ({ page }) => {
  await startGame(page);
  const idle = page.locator('.overview-slot[data-panel="idle"]');
  await idle.getByRole('button', { name: 'Einstellungen: Leerlauf' }).click();
  const settings = idle.locator('.panel-settings');
  for (const name of ['Bau ruht', 'Forschung ruht']) await settings.getByRole('button', { name, exact: true }).click();
  await settings.getByRole('button', { name: 'Schließen' }).click();
  const item = idle.locator('li[data-warning]');
  await expect(item).toHaveCount(1);
  // Längste Meldung einsetzen: Sie passt in eine Zeile, der Knopf folgt direkt auf den Text
  const text = item.locator('span');
  await text.evaluate((el) => { el.textContent = 'Keine Einrichtung im Bau und alle Plätze belegt: Kaufe Quadranten.'; });
  await page.screenshot({ path: 'e2e-screenshots/109-leerlauf-einzeln.png' });
  const textBox = (await text.boundingBox())!;
  const button = (await item.getByRole('button').boundingBox())!;
  const list = (await idle.locator('.idle-list').boundingBox())!;
  expect(Math.abs((await item.boundingBox())!.width - list.width)).toBeLessThan(2);
  expect(textBox.height).toBeLessThan(button.height);
  expect(button.x - (textBox.x + textBox.width)).toBeLessThan(20);
});

test('Kommandozentrale: Leerlauf-Panel von Anfang an sichtbar, Warnungen führen in die Ansicht (Phase 120/121)', async ({ page }) => {
  await startGame(page);
  const idle = page.locator('.overview-slot[data-panel="idle"]');
  // Seit Phase 121 standardmäßig sichtbar, über die volle Breite
  await expect(idle.getByRole('heading', { name: 'Leerlauf' })).toBeVisible();
  const empire = (await page.locator('.overview-slot[data-panel="empire"]').boundingBox())!;
  expect(Math.abs((await idle.boundingBox())!.width - empire.width)).toBeLessThan(2);
  // Neues Imperium: Bauschleife, Forschung und Werft liegen brach
  await expect(idle.locator('li[data-warning]')).toHaveCount(3);
  await expect(idle.locator('li[data-warning="buildIdle"]')).toContainText('Plätze frei');
  await expect(idle.locator('li[data-warning="shipyardIdle"]')).toContainText('Werft untätig');
  await page.screenshot({ path: 'e2e-screenshots/96d-kommandozentrale-leerlauf.png', fullPage: true });
  await idle.getByRole('button', { name: 'Hingehen: Keine Forschung läuft.' }).click();
  await expect(page).toHaveURL(/#research$/);
  await page.goBack();
  await idle.locator('li[data-warning="buildIdle"]').getByRole('button').click();
  await expect(page).toHaveURL(/#quadrants$/);
});

test('Kommandozentrale: Schutz, Prognose, Rangliste, Markt und Notizen einblenden (Phase 120/121)', async ({ page }) => {
  await startGame(page);
  const slot = (id: string) => page.locator(`.overview-slot[data-panel="${id}"]`);
  for (const id of ['threats', 'forecast', 'ranking', 'market', 'notes']) await expect(slot(id)).toHaveCount(0);
  await page.getByRole('button', { name: 'Anordnen' }).click();
  for (const name of ['Schutz & Bedrohung', 'Ressourcen-Prognose', 'Rangliste', 'Markt', 'Notizen']) await page.getByRole('button', { name: `${name} anzeigen` }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  // Schutz & Bedrohung: zu Beginn läuft der Anfängerschutz, keine feindlichen Aktionen
  await expect(slot('threats')).toContainText('Anfängerschutz: noch');
  await expect(slot('threats')).toContainText('Keine feindlichen Aktionen.');
  // Prognose: ohne geplante Aufträge nur die Rohstoffe
  await expect(slot('forecast').getByRole('table', { name: 'Ressourcen-Prognose' }).getByRole('row')).toHaveCount(2);
  await expect(slot('forecast')).toContainText('Keine geplanten Aufträge');
  // Rangliste: eigene Zeile markiert
  await expect(slot('ranking').locator('tr[aria-current="true"]')).toContainText('du');
  // Markt: Kurs je Ware, ohne eigene Angebote, Sprung zum Markt
  await expect(slot('market').locator('.market-ticker')).toHaveCount(2);
  await expect(slot('market')).toContainText('Kurs (Ø)');
  await expect(slot('market')).toContainText('Keine eigenen Angebote.');
  // Notizen liegen am Imperium (Phase 121): gespeichert beim Verlassen des Felds, bleiben nach dem Neuladen
  const notes = slot('notes').getByRole('textbox', { name: 'Notizen' });
  await notes.fill('Spione zuerst ausbauen');
  await notes.blur();
  await page.screenshot({ path: 'e2e-screenshots/96e-kommandozentrale-optionale-panels.png', fullPage: true });
  await page.reload();
  await expect(notes).toHaveValue('Spione zuerst ausbauen');
  // Leer gespeichert, dann übernimmt das Panel Notizen aus 0.93.0, die nur im Browser lagen, und entfernt den alten Eintrag
  await notes.fill('');
  await notes.blur();
  await page.evaluate(() => localStorage.setItem('quadrant-reign.overview-notes', 'aus dem Browser'));
  await page.reload();
  await expect(notes).toHaveValue('aus dem Browser');
  expect(await page.evaluate(() => localStorage.getItem('quadrant-reign.overview-notes'))).toBeNull();
  await page.reload();
  await expect(notes).toHaveValue('aus dem Browser');
  // Checkliste (0.97.1): Zeilen „- [ ]“ erscheinen zum Abhaken; der Haken ändert den Text und ist sofort gespeichert
  await notes.fill('Plan:\n- [ ] Docks bauen\n- [x] Spion an Gamma');
  await notes.blur();
  const checklist = slot('notes').getByRole('list', { name: 'Checkliste aus den Notizen' });
  await expect(checklist.getByRole('checkbox')).toHaveCount(2);
  await expect(checklist.getByRole('checkbox', { name: 'Spion an Gamma' })).toBeChecked();
  await checklist.getByRole('checkbox', { name: 'Docks bauen' }).check();
  await expect(notes).toHaveValue('Plan:\n- [x] Docks bauen\n- [x] Spion an Gamma');
  await page.screenshot({ path: 'e2e-screenshots/96f-notizen-checkliste.png', fullPage: true });
  await page.reload();
  await expect(checklist.getByRole('checkbox', { name: 'Docks bauen' })).toBeChecked();
  await slot('market').getByRole('button', { name: 'Zum Markt' }).click();
  await expect(page).toHaveURL(/#market$/);
  await page.goBack();
  await slot('ranking').getByRole('button', { name: 'Zur Rangliste' }).click();
  await expect(page).toHaveURL(/#ranking$/);
});

test('Kommandozentrale: Einstellungen je Panel, Einklappen und Zurücksetzen, am Imperium gemerkt (Phase 122)', async ({ page }) => {
  await startGame(page);
  const slot = (id: string) => page.locator(`.overview-slot[data-panel="${id}"]`);
  // Anordnung aus dem Browser (bis Phase 121) wird einmalig ins Imperium übernommen und der alte Eintrag entfernt
  await page.evaluate(() => localStorage.setItem('quadrant-reign.overview-layout', JSON.stringify({ version: 2, panels: [{ id: 'recent', span: 1 }] })));
  await page.reload();
  await expect(page.locator('.overview-slot').first()).toHaveAttribute('data-panel', 'recent');
  expect(await page.evaluate(() => localStorage.getItem('quadrant-reign.overview-layout'))).toBeNull();
  await page.reload();
  await expect(page.locator('.overview-slot').first()).toHaveAttribute('data-panel', 'recent');

  const recent = slot('recent');
  const gear = recent.getByRole('button', { name: 'Einstellungen: Letzte Ereignisse' });
  await gear.click();
  await expect(gear).toHaveAttribute('aria-expanded', 'true');
  const settings = recent.locator('.panel-settings');
  // Einzelspiel: keine Uhrzeit
  await expect(settings.getByRole('button', { name: 'Uhrzeit', exact: true })).toHaveCount(0);
  await expect(settings).toContainText('Uhrzeit nur online');
  await expect(settings.getByRole('button', { name: 'Auf Standard zurücksetzen' })).toBeDisabled();
  await settings.getByRole('button', { name: 'Neue seit dem letzten Besuch hervorheben' }).click();
  await settings.getByRole('button', { name: 'vor X Ticks' }).click();
  await expect(settings.getByRole('button', { name: 'vor X Ticks' })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'e2e-screenshots/96f-kommandozentrale-einstellungen.png', fullPage: true });
  await settings.getByRole('button', { name: 'Schließen' }).click();
  await expect(settings).toHaveCount(0);

  // Neues Ereignis nach dem Besuch: markiert, Zeit als „vor X T.“
  await openTab(page, 'Quadranten');
  const row = page.getByRole('row', { name: /Weltraumhafen/ });
  await row.getByLabel('Anzahl Weltraumhafen', { exact: true }).fill('2');
  await row.getByRole('button', { name: 'Bauen' }).click();
  await openTab(page, 'Kommandozentrale');
  // In Arbeit: Fortschrittsbalken und Filter nach Gruppe
  const queue = slot('queue');
  await queue.getByRole('button', { name: 'Einstellungen: In Arbeit' }).click();
  await queue.getByRole('button', { name: 'Fortschrittsbalken' }).click();
  await expect(queue.getByRole('meter', { name: /Fortschritt: 2× Weltraumhafen/ })).toBeVisible();
  await queue.locator('.panel-settings').getByRole('button', { name: 'Einrichtungen' }).click();
  await expect(queue).toContainText('Nichts in Arbeit');
  await queue.locator('.panel-settings').getByRole('button', { name: 'Einrichtungen' }).click();
  await queue.getByRole('button', { name: 'Schließen' }).click();
  await openTab(page, 'Quadranten');
  await ticks(page, 20);
  await openTab(page, 'Kommandozentrale');
  const done = recent.locator('li', { hasText: '2× Weltraumhafen fertiggestellt' });
  await expect(done).toHaveClass(/event-new/);
  await expect(done.locator('.new-mark')).toHaveText('neu');
  await expect(done.locator('.tick')).toHaveText(/^vor \d+ T\.$/);
  // Filter nach Art: ohne „Bau“ verschwindet die Meldung
  await gear.click();
  await settings.getByRole('button', { name: 'Bau', exact: true }).click();
  await expect(done).toHaveCount(0);
  await settings.getByRole('button', { name: 'Auf Standard zurücksetzen' }).click();
  await expect(done).toBeVisible();
  await expect(done.locator('.tick')).toHaveText(/^T\d+$/);
  await settings.getByRole('button', { name: 'Schließen' }).click();

  // Leerlauf: kompakt, einzelne Warnung aus, ohne Warnung ausgeblendet
  const idle = slot('idle');
  await idle.getByRole('button', { name: 'Einstellungen: Leerlauf' }).click();
  const idleSettings = idle.locator('.panel-settings');
  await idleSettings.getByRole('button', { name: 'Kompakte Darstellung' }).click();
  await expect(idle.locator('.idle-chips li[data-warning="shipyardIdle"]')).toBeVisible();
  await idleSettings.getByRole('button', { name: 'Werft ruht' }).click();
  await expect(idle.locator('[data-warning="shipyardIdle"]')).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/96g-kommandozentrale-leerlauf-kompakt.png', fullPage: true });
  for (const name of ['Überkapazität', 'Bau ruht', 'Keine freien Plätze', 'Forschung ruht']) await idleSettings.getByRole('button', { name, exact: true }).click();
  await idleSettings.getByRole('button', { name: 'Ohne Warnung ausblenden' }).click();
  // Bei offenen Einstellungen bleibt das Panel stehen, erst danach verschwindet es (Phase 155)
  await expect(idleSettings).toBeVisible();
  await idleSettings.getByRole('button', { name: 'Schließen' }).click();
  await expect(idle).toHaveCount(0);

  // Einklappen über den Kopf: nur der Kopf bleibt
  const toggle = recent.getByRole('button', { name: 'Letzte Ereignisse', exact: true });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(recent.locator('ul.events')).toHaveCount(0);

  // Alles am Imperium gespeichert: nach dem Neuladen gleich
  await page.reload();
  await expect(recent.getByRole('button', { name: 'Letzte Ereignisse', exact: true })).toHaveAttribute('aria-expanded', 'false');
  await expect(slot('idle')).toHaveCount(0);
  const saved = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('overview-layout')));
  expect(saved).toEqual([]);

  // „Standard“ setzt das ganze Layout samt Einstellungen zurück
  await page.getByRole('button', { name: 'Anordnen' }).click();
  await page.getByRole('button', { name: 'Standard' }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(slot('idle').locator('li[data-warning]')).toHaveCount(3);
  await expect(recent.locator('ul.events')).toBeVisible();
});

test('Kommandozentrale: per Einstellung ausgeblendete Panels lassen sich unter „Anordnen“ zurückholen (Phase 155)', async ({ page }) => {
  await startGame(page);
  const slot = (id: string) => page.locator(`.overview-slot[data-panel="${id}"]`);
  const arrange = () => page.getByRole('button', { name: 'Anordnen' }).click();
  const done = () => page.getByRole('button', { name: 'Fertig' }).click();
  await arrange();
  await page.getByRole('button', { name: 'Schutz & Bedrohung anzeigen' }).click();
  await done();
  const cases = [
    { id: 'idle', name: 'Leerlauf', option: 'Ohne Warnung ausblenden', before: ['Überkapazität', 'Bau ruht', 'Keine freien Plätze', 'Forschung ruht', 'Werft ruht'] },
    { id: 'threats', name: 'Schutz & Bedrohung', option: 'Nur bei Gefahr zeigen', before: [] },
  ];
  for (const { id, name, option, before } of cases) {
    const settings = slot(id).locator('.panel-settings');
    await slot(id).getByRole('button', { name: `Einstellungen: ${name}` }).click();
    for (const b of before) await settings.getByRole('button', { name: b, exact: true }).click();
    await settings.getByRole('button', { name: option }).click();
    await settings.getByRole('button', { name: 'Schließen' }).click();
    await expect(slot(id)).toHaveCount(0);
    await page.reload();
    await expect(page.locator('.overview-slot').first()).toBeVisible();
    await expect(slot(id)).toHaveCount(0);
    // Unter „Anordnen“ steht das Panel mit Zahnrad und Hinweis da
    await arrange();
    await expect(slot(id)).toContainText('Nach den Einstellungen gerade ausgeblendet');
    await slot(id).getByRole('button', { name: `Einstellungen: ${name}` }).click();
    await settings.getByRole('button', { name: option }).click();
    await expect(slot(id)).not.toContainText('Nach den Einstellungen gerade ausgeblendet');
    await settings.getByRole('button', { name: 'Schließen' }).click();
    await done();
    await expect(slot(id)).toBeVisible();
  }
});

test('Kommandozentrale: Panels über mehrere Zeilen, Anordnung ABB/ACD (Phase 155)', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1000 });
  await startGame(page);
  const slot = (id: string) => page.locator(`.overview-slot[data-panel="${id}"]`);
  // A = Letzte Ereignisse (1 × 2), B = Imperium (2 Spalten), C = In Arbeit, D = Flotten
  await page.evaluate(() => localStorage.setItem('quadrant-reign.overview-layout', JSON.stringify({ version: 2, panels: [{ id: 'recent', span: 1 }, { id: 'empire', span: 2 }, { id: 'queue', span: 1 }, { id: 'fleets', span: 1 }, { id: 'quest', span: 3 }] })));
  await page.reload();
  await expect(page.locator('.overview-slot').first()).toHaveAttribute('data-panel', 'recent');
  await page.getByRole('button', { name: 'Anordnen' }).click();
  await slot('recent').getByRole('button', { name: '2 Zeile(n)' }).click();
  await expect(slot('recent').getByRole('button', { name: '2 Zeile(n)' })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'e2e-screenshots/155-kommandozentrale-zeilen-anordnen.png', fullPage: true });
  await page.getByRole('button', { name: 'Fertig' }).click();
  const box = async (id: string) => (await slot(id).boundingBox())!;
  const check = async () => {
    const [a, b, c, d] = [await box('recent'), await box('empire'), await box('queue'), await box('fleets')];
    expect(Math.abs(a.y - b.y)).toBeLessThan(2);
    expect(b.x).toBeGreaterThan(a.x + a.width);
    expect(Math.abs(c.x - b.x)).toBeLessThan(2);
    expect(Math.abs(c.y - d.y)).toBeLessThan(2);
    expect(c.y).toBeGreaterThan(b.y + b.height);
    expect(d.x).toBeGreaterThan(c.x + c.width);
    expect(Math.abs(a.y + a.height - (c.y + c.height))).toBeLessThan(2);
  };
  await check();
  await page.screenshot({ path: 'e2e-screenshots/155-kommandozentrale-zeilen.png', fullPage: true });
  await page.reload();
  await expect(slot('recent')).toBeVisible();
  await check();
  // Eingeklappt belegt das Panel nur eine Zeile: „In Arbeit“ rückt in die erste Spalte
  await slot('recent').getByRole('button', { name: 'Letzte Ereignisse', exact: true }).click();
  await expect.poll(async () => Math.abs((await box('queue')).x - (await box('recent')).x)).toBeLessThan(2);
  // Unter 1100 px ohne Wirkung und ohne Auswahl
  await page.setViewportSize({ width: 1000, height: 1000 });
  await page.getByRole('button', { name: 'Anordnen' }).click();
  await expect(slot('recent').getByRole('button', { name: '2 Spalte(n)' })).toBeVisible();
  await expect(slot('recent').getByRole('button', { name: '2 Zeile(n)' })).toBeHidden();
});

test('Kommandozentrale: Einstellungen der übrigen Panels, am Imperium gemerkt (Phase 123)', async ({ page }) => {
  await startGame(page);
  const slot = (id: string) => page.locator(`.overview-slot[data-panel="${id}"]`);
  const open = async (id: string, name: string) => {
    await slot(id).getByRole('button', { name: `Einstellungen: ${name}` }).click();
    return slot(id).locator('.panel-settings');
  };
  const close = (id: string) => slot(id).locator('.panel-settings').getByRole('button', { name: 'Schließen' }).click();
  await page.getByRole('button', { name: 'Anordnen' }).click();
  for (const name of ['Schutz & Bedrohung', 'Ressourcen-Prognose', 'Rangliste', 'Markt', 'Notizen']) await page.getByRole('button', { name: `${name} anzeigen` }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  await nextTick(page);

  // Imperium: Einrichtungen ausblenden, ohne Produktion je Tick und ohne Wappen
  let settings = await open('empire', 'Imperium');
  await expect(slot('empire')).toContainText('/ Tick');
  await settings.getByRole('button', { name: 'Einrichtungen', exact: true }).click();
  await settings.getByRole('button', { name: 'Produktion je Tick anzeigen' }).click();
  await settings.getByRole('button', { name: 'Wappen anzeigen' }).click();
  await expect(slot('empire').getByRole('table', { name: 'Einrichtungen' })).toHaveCount(0);
  await expect(slot('empire').getByRole('table', { name: 'Ressourcen' })).not.toContainText('/ Tick');
  await expect(slot('empire').locator('.panel-head svg, .panel-head img')).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/96h-kommandozentrale-imperium-einstellungen.png', fullPage: true });
  await close('empire');

  // Aufträge: ohne Belohnung
  settings = await open('quest', 'Aufträge');
  await settings.getByRole('button', { name: 'Belohnung anzeigen' }).click();
  await expect(slot('quest')).not.toContainText('Belohnung:');
  await close('quest');

  // Flotten: ohne Heimatflotte
  settings = await open('fleets', 'Flottenbewegungen');
  await settings.getByRole('button', { name: 'Heimatflotte anzeigen' }).click();
  await expect(slot('fleets').getByTestId('home-ships')).toHaveCount(0);
  await close('fleets');

  // Verlauf: Kennzahl wird gemerkt, Trend je Tick
  await slot('history').getByRole('button', { name: 'Platz', exact: true }).click();
  settings = await open('history', 'Verlauf');
  await expect(settings.getByRole('button', { name: 'Platz', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await settings.getByRole('button', { name: 'Trend je Tick anzeigen' }).click();
  await expect(slot('history').locator('.history-trend')).toContainText('je Tick');
  await close('history');

  // Schutz & Bedrohung: nur bei Gefahr – zu Beginn läuft der Anfängerschutz, also verschwindet das Panel
  settings = await open('threats', 'Schutz & Bedrohung');
  await settings.getByRole('button', { name: 'Racherechte' }).click();
  await settings.getByRole('button', { name: 'Nur bei Gefahr zeigen' }).click();
  // Bleibt bei offenen Einstellungen stehen (Phase 155)
  await close('threats');
  await expect(slot('threats')).toHaveCount(0);

  // Prognose: ohne Credits
  settings = await open('forecast', 'Ressourcen-Prognose');
  await settings.getByRole('button', { name: 'Credits', exact: true }).click();
  await expect(slot('forecast').getByRole('table', { name: 'Ressourcen-Prognose' })).not.toContainText('Credits');
  await close('forecast');

  // Rangliste: nach Quadranten, dann Allianzen (noch keine)
  settings = await open('ranking', 'Rangliste');
  await settings.getByRole('button', { name: 'Quadranten', exact: true }).click();
  await expect(slot('ranking').getByRole('columnheader', { name: 'Quadranten' })).toBeVisible();
  await settings.getByRole('button', { name: '±5' }).click();
  await settings.getByRole('button', { name: 'Allianzen', exact: true }).click();
  await expect(slot('ranking')).toContainText('Noch keine Allianzen.');
  await close('ranking');

  // Markt: nur Nexium, ohne eigene Angebote
  settings = await open('market', 'Markt');
  await settings.getByRole('button', { name: 'Titanium', exact: true }).click();
  await settings.getByRole('button', { name: 'Eigene Angebote mit Ablauf' }).click();
  await expect(slot('market').locator('.market-ticker')).toHaveCount(1);
  await expect(slot('market').locator('.market-ticker')).toHaveAttribute('data-good', 'nexium');
  await expect(slot('market')).not.toContainText('Keine eigenen Angebote.');
  await close('market');

  // Notizen: groß
  settings = await open('notes', 'Notizen');
  await settings.getByRole('button', { name: 'groß' }).click();
  await expect(slot('notes').getByRole('textbox', { name: 'Notizen' })).toHaveAttribute('rows', '12');
  await close('notes');
  await page.screenshot({ path: 'e2e-screenshots/96i-kommandozentrale-weitere-einstellungen.png', fullPage: true });

  // Alles am Imperium gespeichert
  await page.reload();
  await expect(slot('empire').getByRole('table', { name: 'Einrichtungen' })).toHaveCount(0);
  await expect(slot('history').getByRole('button', { name: 'Platz', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(slot('threats')).toHaveCount(0);
  await expect(slot('ranking')).toContainText('Noch keine Allianzen.');
  await expect(slot('notes').getByRole('textbox', { name: 'Notizen' })).toHaveAttribute('rows', '12');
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

test('Zusatzgrafiken für Gebäude und Schiffe: automatisch an, in den Einstellungen abschaltbar (0.90.0)', async ({ page }) => {
  await startGame(page);
  // 0.91.1: Muster der eigenen Rasse (Drakoniden) dezent im Hintergrund des Spiels
  const backdrop = page.getByTestId('race-backdrop');
  await expect(backdrop).toHaveClass(/race-drakonid/);
  expect(await backdrop.evaluate((el) => getComputedStyle(el).getPropertyValue('--race-pattern'))).toContain('data:image/svg+xml');
  await page.screenshot({ path: 'e2e-screenshots/90-rassenmuster-hintergrund.png' });
  // 0.91.3: auch hinter der fixierten Kopfzeile, nach dem Scrollen
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect(page.locator('.app-head-backdrop')).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/90-rassenmuster-kopfzeile.png' });
  await openTab(page, 'Quadranten');
  const arts = page.getByTestId('building-art');
  await expect(arts).toHaveCount(10);
  const table = page.locator('.panel', { has: page.getByRole('row', { name: /Weltraumhafen/ }) });
  await table.screenshot({ path: 'e2e-screenshots/90-gebaeude-grafiken.png' });
  // Werft: alle 7 Schiffe der Drakoniden mit Bild, auch das Spezialschiff in seiner Tafel
  await openTab(page, 'Werft & Flotte');
  const shipArts = page.getByTestId('ship-art');
  await expect(shipArts).toHaveCount(7);
  await page.screenshot({ path: 'e2e-screenshots/90-schiffe-grafiken.png', fullPage: true });

  await openMenu(page);
  await openTab(page, 'Einstellungen');
  const setting = page.getByTestId('illustrations-setting');
  await expect(setting.getByRole('button', { name: 'Automatisch' })).toHaveAttribute('aria-pressed', 'true');
  // 0.91.2: Rassenmuster im Hintergrund einzeln abschaltbar, bleibt nach dem Neuladen aus
  const pattern = page.getByTestId('race-pattern-setting');
  await expect(pattern.getByRole('button', { name: 'An' })).toHaveAttribute('aria-pressed', 'true');
  await pattern.getByRole('button', { name: 'Aus' }).click();
  await expect(backdrop).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('race-pattern-setting').getByRole('button', { name: 'Aus' })).toHaveAttribute('aria-pressed', 'true');
  await expect(backdrop).toHaveCount(0);
  await page.getByTestId('race-pattern-setting').getByRole('button', { name: 'An' }).click();
  await expect(backdrop).toHaveCount(1);
  await setting.getByRole('button', { name: 'Aus' }).click();
  await expect(setting.getByRole('button', { name: 'Aus' })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.panel', { has: setting }).screenshot({ path: 'e2e-screenshots/90-einstellung-darstellung.png' });

  // bleibt nach dem Neuladen gespeichert
  await page.reload();
  await openTab(page, 'Quadranten');
  await expect(page.getByRole('row', { name: /Weltraumhafen/ })).toBeVisible();
  await expect(arts).toHaveCount(0);
  await expect(backdrop).toHaveCount(0);
  await openTab(page, 'Werft & Flotte');
  await expect(page.getByRole('row', { name: /Klauenjäger/ })).toBeVisible();
  await expect(shipArts).toHaveCount(0);
});

test('Annektieren: Tooltip am Preis schlüsselt den nächsten Quadranten und die Dauer auf (0.90.0)', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Quadranten');
  const annexPanel = page.locator('.panel', { hasText: 'Quadranten annektieren' });
  const tip = page.getByRole('tooltip');
  const price = annexPanel.getByRole('button', { name: /^Preis [\d.]+ – Zusammensetzung anzeigen$/ });
  await price.hover();
  await expect(tip).toContainText(/Quadrant Nr\. [\d.]+: 1\.000 \+ 20 × [\d.]+ = [\d.]+ Credits/);
  await expect(tip).toContainText(/Nächster Quadrant: [\d.]+ Credits/);
  await expect(tip).toContainText(/Dauer: \d+ T/);
  await expect(tip).not.toContainText('zusammen');
  await page.mouse.move(0, 0);
  await annexPanel.locator('input').first().fill('3');
  await price.click();
  await expect(tip).toContainText(/3 Quadranten zusammen: [\d.]+ Credits/);
  await tip.screenshot({ path: 'e2e-screenshots/annex-tooltip.png' });
  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
});
