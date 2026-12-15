import { expect, test } from '../test';
import { BUILDING_IDS, formatIntelCode, NEWBIE_PROTECTION_TICKS, RESEARCH_IDS, SHIP_TYPE_IDS } from '@quadrant-reign/game-core';
import { basicReconSession, loadSession, lostAttackSession, outboundFleetSession, reconSession, returningFleetSession, revengeExpiringSession, siegeSession, plunderSession, raiderHomeSession } from '../fixtures';
import { nextTick, openTab } from '../nav';
import { startGame, stat, expectFitsDigits, ticks, panel } from './helpers';

// Einzelspiel: Galaxie, Angriff, Kampfberichte und Kampfrechner
// Rein lokale Tests (eigene Seite, eigener localStorage, kein Server): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker und bestimmte die Dauer des Chromium-Jobs in CI.
test.describe.configure({ mode: 'parallel' });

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
  // 0.97.1: angreifbare Ziele haben kein Etikett „Wartezeit“/„Racherecht“ am Namen, eine Spalte „Status“ gibt es nicht mehr
  const target = targetsPanel.locator('tbody tr').filter({ hasNot: page.locator('.tag.cooldown, .tag.revenge') }).first();
  await expect(target).toBeVisible();
  await expect(targetsPanel.getByRole('columnheader', { name: 'Status' })).toHaveCount(0);
  await expect(targetsPanel.getByText('Ziele ohne Etikett am Namen sind sofort angreifbar', { exact: false })).toBeVisible();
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
  await expect(page.getByText(/Quadranten bestimmen den Größenkorridor/)).toBeVisible();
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
  expect(headers.indexOf('Punkte')).toBe(headers.indexOf('Q') + 1);
  // auch in der Rangliste
  await openTab(page, 'Rangliste');
  const ranking = page.locator('.panel', { hasText: 'Rangliste' });
  await expect(ranking.getByRole('row').filter({ hasText: names.red }).locator('td').nth(1).locator('.siege')).toHaveText(/25\s%/);
  await expect(ranking.getByRole('row').filter({ hasText: names.yellow }).locator('td').nth(1).locator('.siege')).toHaveText(/50\s%/);
  await expect(ranking.getByRole('row').filter({ hasText: names.white }).locator('.siege')).toHaveCount(0);
  await expect(ranking.getByRole('row').filter({ hasText: names.red }).locator('td').nth(1).getByText(names.red, { exact: true })).toHaveClass('siege-red');
  const rankingHeaders = await ranking.getByRole('columnheader').allTextContents();
  expect(rankingHeaders.indexOf('Punkte')).toBe(rankingHeaders.indexOf('Q') + 1);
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

test('Galaxie: Eroberung bei einem Sieg je Ziel, mit Angriffs-Status im Tooltip (0.90.0)', async ({ page }) => {
  const { session, names } = siegeSession();
  await loadSession(page, session);
  await openTab(page, 'Galaxie');
  const targetsPanel = page.locator('.panel', { hasText: 'Erreichbare Ziele' });
  await expect(targetsPanel.getByRole('columnheader', { name: 'Bei Sieg' })).toBeVisible();
  const conquest = (name: string) => targetsPanel.getByRole('button', { name: new RegExp(`^Eroberung bei einem Sieg über ${name}: etwa \\d+ Quadrant(en)?`) });
  // Rotes Ziel: nur noch 25 % – im Tooltip aufgeschlüsselt
  await expect(conquest(names.red)).toHaveText(/^≈ \d+$/);
  await conquest(names.red).click();
  const tip = page.getByRole('tooltip');
  await expect(tip).toContainText(/Grundanteil: 10\s% von \d+ Quadranten/);
  await expect(tip).toContainText(/Angriffs-Status des Ziels: 25\s%/);
  await expect(tip).toContainText(/Bei einem Sieg ≈ \d+ Quadrant(en)?/);
  await expect(tip).toContainText(/Schiffsverluste des Ziels: 25\s% der üblichen/);
  await page.screenshot({ path: 'e2e-screenshots/galaxie-eroberung.png' });
  await page.keyboard.press('Escape');
  // Weißes Ziel: keine Zeile zum Angriffs-Status
  await conquest(names.white).click();
  await expect(page.getByRole('tooltip')).not.toContainText('Angriffs-Status des Ziels');
  await page.keyboard.press('Escape');
  // Dieselbe Zahl im Angriffsformular
  const count = (await conquest(names.yellow).textContent())!;
  await targetsPanel.getByRole('row').filter({ hasText: names.yellow }).getByRole('button', { name: 'Angriff' }).click();
  const form = page.locator('.panel', { hasText: `Angriff: ${names.yellow}` });
  await expect(form.getByText('Eroberung bei einem Sieg:')).toBeVisible();
  await expect(form.getByRole('button', { name: /^Eroberung bei einem Sieg über/ })).toHaveText(count);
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

  // Forschungsstufen über dem Maximum werden begrenzt, beim Einfügen und bei der Eingabe (0.93.1)
  const belt = page.getByRole('spinbutton', { name: 'Verteidigungsgürtel (Stufe)' });
  await page.getByPlaceholder(/Bericht oder markierten Berichtstext/).fill(`[QR-INTEL v1 race=${enemyRace} q=77 b=scoutStation:7 s=${combat}:40 r=defenseBelt:99]`);
  await page.getByRole('button', { name: 'Übernehmen', exact: true }).click();
  await expect(belt).toHaveValue('10');
  await belt.fill('25');
  await expect(belt).toHaveValue('10');
  await expect(belt).toHaveAttribute('max', '10');

  // Unlesbares
  await page.getByPlaceholder(/Bericht oder markierten Berichtstext/).fill('nur Gerede');
  await page.getByRole('button', { name: 'Übernehmen', exact: true }).click();
  await expect(page.locator('main').getByRole('status')).toContainText('kein Aufklärungsbericht erkannt');

  // Stand bleibt beim Reiterwechsel erhalten
  await openTab(page, 'Galaxie');
  await openTab(page, 'Kampfrechner');
  await expect(enemyShips.getByRole('spinbutton').first()).toHaveValue('40');
  // Den Umschalter Gegner / Eigene Flotte gibt es nur auf dem Smartphone (0.90.1)
  await expect(page.getByRole('group', { name: 'Eingabe' })).toBeHidden();
  await expect(page.locator('table.calc-fleet')).toBeVisible();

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

test('Kampfrechner zeigt die Beute des Hortplünderers, ohne Vorräte als unbekannt (Phase 103)', async ({ page }) => {
  const { session } = raiderHomeSession();
  await loadSession(page, session);
  await openTab(page, 'Kampfrechner');
  await page.getByPlaceholder(/Bericht oder markierten Berichtstext/).fill('[QR-INTEL v1 race=terran q=40 cr=300000 ti=80000 nx=2000 b=scoutStation:0 s=terranPatrolFighter:5]');
  await page.getByRole('button', { name: 'Übernehmen', exact: true }).click();
  await expect(page.locator('main').getByRole('status')).toContainText('Übernommen: kopierter Bericht.');
  await page.getByRole('button', { name: 'Alle Schiffe daheim' }).click();
  await expect(page.locator('.calc-verdict')).toContainText('Sicherer Sieg');
  const loot = page.locator('table.calc-expected tr.calc-plundered');
  await expect(loot).toContainText('Beute (Hortplünderer)');
  // 15 % der Vorräte, Credits und Titanium durch den Laderaum begrenzt, Nexium ohne Grenze
  await expect(loot).toContainText('300 Nx');
  await page.screenshot({ path: 'e2e-screenshots/103-kampfrechner-beute.png', fullPage: true });
  // Ohne Bericht sind die Vorräte unbekannt
  await page.getByRole('button', { name: 'Gegner leeren' }).click();
  await expect(loot).toContainText('unbekannt');
});

test('Kampfrechner: nicht aufgeklärte Schiffe und Forschung gelten als unbekannt (Phase 105)', async ({ page }) => {
  const { session, enemyName } = basicReconSession();
  await loadSession(page, session);
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: new RegExp(`Aufklärung bei ${enemyName}`) }).click();
  await page.getByRole('link', { name: 'Im Kampfrechner öffnen' }).click();
  await expect(page.locator('main').getByRole('status')).toContainText('als unbekannt markiert');
  await expect(page.locator('.calc-ships-unknown')).toContainText('Schiffe unbekannt');
  await expect(page.locator('.calc-research-unknown')).toContainText('Forschung unbekannt');
  await expect(page.locator('.calc-defense-unknown')).toContainText('Untergrenze');
  await page.screenshot({ path: 'e2e-screenshots/105-kampfrechner-unbekannt.png', fullPage: true });
  // Eigene Eingabe ersetzt das Unbekannte
  await page.locator('table.calc-enemy-ships').getByRole('spinbutton').first().fill('5');
  await expect(page.locator('.calc-ships-unknown')).toHaveCount(0);
  await expect(page.locator('.calc-research-unknown')).toBeVisible();
  await page.getByRole('spinbutton', { name: 'Verteidigungsgürtel (Stufe)' }).fill('1');
  await expect(page.locator('.calc-defense-unknown')).toHaveCount(0);

  // Markierter Text eines Basisberichts: „nicht aufgeklärt“ wird erkannt, nicht als 0 Schiffe gelesen
  await page.getByRole('button', { name: 'Gegner leeren' }).click();
  await page
    .getByPlaceholder(/Bericht oder markierten Berichtstext/)
    .fill(`Aufklärung bei ${enemyName}\nQuadranten\t1.234\nSchiffe\tnicht aufgeklärt – Spionage nicht überlegen genug\nForschung\tnicht aufgeklärt – Spionage nicht überlegen genug`);
  await page.getByRole('button', { name: 'Übernehmen', exact: true }).click();
  await expect(page.locator('main').getByRole('status')).toContainText('als unbekannt markiert');
  await expect(page.locator('.calc-ships-unknown')).toBeVisible();
  await expect(page.locator('.calc-research-unknown')).toBeVisible();
  await expect(page.getByRole('spinbutton', { name: 'Quadranten' })).toHaveValue('1234');
  // Leeren hebt die Markierung auf
  await page.getByRole('button', { name: 'Gegner leeren' }).click();
  await expect(page.locator('.calc-unknown')).toHaveCount(0);

  // Größenschutz nach Quadranten (Phase 116): halb so viele wie die eigenen → 25 %, gleich viele → keiner
  const own = session.state.empires[session.playerId]!.quadrants;
  const sizeRow = page.locator('table.calc-defense').getByRole('row', { name: /Größenschutz/ });
  await page.getByRole('spinbutton', { name: 'Quadranten' }).fill(String(own / 2));
  await expect(sizeRow).toContainText(new RegExp(`Gegner verliert nur 25\\s%\\s\\(Quadranten: deine ${own}, seine ${own / 2}\\)`));
  await page.getByRole('spinbutton', { name: 'Quadranten' }).fill(String(own));
  await expect(sizeRow).toContainText(`keiner – du hast nicht mehr Quadranten (deine ${own}, seine ${own})`);
});

test('Hinweis kurz vor Ablauf des Racherechts: Angriff öffnen, ausblenden (Phase 105)', async ({ page }) => {
  const { session, enemyName } = revengeExpiringSession();
  await loadSession(page, session);
  const notice = page.getByRole('status').filter({ has: page.getByRole('heading', { name: 'Racherecht läuft bald ab' }) });
  await expect(notice).toContainText(new RegExp(`Gegen ${enemyName}: endet in \\d+ Tick\\(s\\), bei Tick \\d+`));
  await page.screenshot({ path: 'e2e-screenshots/105-racherecht-hinweis.png', fullPage: true });
  await notice.getByRole('button', { name: 'Angreifen' }).click();
  await expect(page).toHaveURL(/#galaxy\/attack-[\w-]+$/);
  await expect(page.locator('.panel', { hasText: `Angriff: ${enemyName}` })).toBeVisible();
  // Ausblenden gilt auch nach dem Neuladen
  await notice.getByRole('button', { name: 'Ausblenden' }).click();
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Ansichten' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Racherecht läuft bald ab' })).toHaveCount(0);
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

test('Flotte auf dem Hinflug zurückrufen: Rückfrage, Rückkehr ohne Kampf (Phase 119)', async ({ page }) => {
  const { session, enemyName, returnTick } = outboundFleetSession();
  await loadSession(page, session);
  await openTab(page, 'Galaxie');
  const fleet = panel(page, 'Flottenbewegungen').getByTestId('fleet-1');
  await expect(fleet).toContainText(enemyName);
  await fleet.getByRole('button', { name: 'Flotte #1 zurückrufen' }).click();
  await expect(fleet.getByRole('alert')).toContainText('Rückkehr in 2 Tick(s)');
  await page.screenshot({ path: 'e2e-screenshots/119-flotte-zurueckrufen.png', fullPage: true });
  // Weiterfliegen schließt die Rückfrage, ohne etwas zu ändern
  await fleet.getByRole('button', { name: 'Weiterfliegen' }).click();
  await fleet.getByRole('button', { name: 'Flotte #1 zurückrufen' }).click();
  await fleet.getByRole('button', { name: 'Ja, zurückrufen' }).click();
  await expect(fleet).toContainText('Rückkehr in 2 Tick(s)');
  await expect(fleet.getByRole('button', { name: 'Flotte #1 zurückrufen' })).toHaveCount(0);
  await openTab(page, 'Berichte');
  await expect(page.getByText(`Flotte #1 auf dem Weg zu ${enemyName} zurückgerufen – Rückkehr Tick ${returnTick.toLocaleString('de-DE')}`)).toBeVisible();
  await nextTick(page);
  await nextTick(page);
  await expect(page.getByText(/Flotte #1 zurückgekehrt: 50× Geleitfregatte/)).toBeVisible();
  await page.getByRole('button', { name: 'Kampf', exact: true }).click();
  await expect(page.getByRole('button', { name: new RegExp(enemyName) })).toHaveCount(0);
});

test('Kampfrechner: heimkehrende Flotten aus dem vollständigen Bericht zählen bis zur Ankunft mit (Phase 135)', async ({ page }) => {
  const { session } = returningFleetSession();
  await loadSession(page, session);
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Spionage' }).click();
  await page.locator('ul.events li button.link').first().click();
  await page.getByRole('link', { name: 'Im Kampfrechner öffnen' }).click();
  const note = page.locator('.calc-returning');
  await expect(note).toContainText(/kehren 1 Flotte\(n\) mit bis zu 40 Schiffen heim/);
  const toggle = note.getByRole('button', { name: 'Heimkehrende Flotten einrechnen' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  const defense = page.locator('table.calc-defense').getByRole('row').first();
  const withFleet = await defense.innerText();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(defense).not.toHaveText(withFleet);
  await toggle.click();
  await page.screenshot({ path: 'e2e-screenshots/60b-kampfrechner-heimkehr.png', fullPage: true });
});

test('Spionagerechner: Chance, Berichtsstufe und nötige Spione aus dem Bericht (Phase 135)', async ({ page }) => {
  const { session, enemyName } = reconSession();
  await loadSession(page, session);
  await openTab(page, 'Kampfrechner');
  await page.getByRole('group', { name: 'Rechner' }).getByRole('button', { name: 'Spionage' }).click();
  await page.getByLabel('Aus eigenem Bericht übernehmen').selectOption({ index: 1 });
  await expect(page.locator('main').getByRole('status').filter({ hasText: `Übernommen: Bericht über ${enemyName}` })).toBeVisible();
  // Vorgabe: alle Spione daheim, Mission Aufklärung
  const spies = page.locator('table.calc-spies');
  await expect(spies.getByRole('spinbutton', { name: 'Anzahl Nachtfalke' })).not.toHaveValue('0');
  await expect(page.locator('.calc-spy-result .calc-verdict')).toContainText(/Erfolgschance: \d+/);
  await expect(page.locator('table.calc-spy-values')).toContainText('Berichtsstufe bei Erfolg');
  // „Für vollständig“ übernimmt die nötige Zahl
  await spies.getByRole('row').filter({ hasText: 'Nachtfalke' }).getByRole('button', { name: /^Nur \d+ Nachtfalke schicken$/ }).first().click();
  await expect(page.locator('table.calc-spy-values')).toContainText('Vollständig');
  // Diebstahl zeigt die Beute aus den Vorräten des Berichts
  await page.getByLabel('Mission').selectOption('theft');
  await expect(page.locator('table.calc-spy-values')).toContainText('Beute bei Erfolg');
  await expect(page.locator('table.calc-spy-values')).toContainText('Cr');
  await page.screenshot({ path: 'e2e-screenshots/60c-spionagerechner.png', fullPage: true });
  // Spione und Mission ins Spionageformular übernehmen
  await spies.getByRole('spinbutton', { name: 'Anzahl Nachtfalke' }).fill('7');
  await spies.getByRole('spinbutton', { name: 'Anzahl Signalwacht' }).fill('0');
  await page.getByRole('button', { name: 'Ins Spionageformular übernehmen' }).click();
  await expect(page).toHaveURL(/#galaxy\/spy-/);
  const form = page.locator('.panel', { hasText: `Spionage: ${enemyName}` }).first();
  await expect(form.getByLabel('Mission')).toHaveValue('theft');
  await expect(form.getByRole('spinbutton', { name: 'Anzahl Nachtfalke' })).toHaveValue('7');
});

test('Kurzer Aufklärungs-Code: Doppelklick markiert den ganzen Code, der Kampfrechner liest ihn (0.99.0)', async ({ page }) => {
  await startGame(page);
  const zeros = <K extends string>(ids: readonly K[]) => Object.fromEntries(ids.map((id) => [id, 0])) as Record<K, number>;
  const ship = SHIP_TYPE_IDS.find((id) => id.startsWith('terran'))!;
  const code = formatIntelCode({
    race: 'terran',
    tick: 1234,
    quadrants: 66,
    resources: { credits: 4_500_000, titanium: 120_000 },
    buildings: { ...zeros(BUILDING_IDS), scoutStation: 9 },
    ships: { [ship]: 33 },
    research: { ...zeros(RESEARCH_IDS), defenseBelt: 4 },
  });
  expect(code).toMatch(/^QRINTEL2_[A-Za-z0-9_]+$/);

  // Doppelklick mitten in den Code (wie im Chat: Text davor und danach, Satzzeichen direkt dahinter)
  await page.evaluate((c) => {
    const p = document.createElement('p');
    p.id = 'intel-probe';
    p.append('[12:00] Cap: schau mal ', Object.assign(document.createElement('span'), { textContent: c }), ', danke!');
    document.querySelector('main')!.prepend(p);
  }, code);
  await page.locator('#intel-probe span').dblclick();
  expect(await page.evaluate(() => window.getSelection()?.toString().trim())).toBe(code);
  await page.evaluate(() => document.getElementById('intel-probe')!.remove());

  await openTab(page, 'Kampfrechner');
  await page.getByPlaceholder(/Bericht oder markierten Berichtstext/).fill(`[12:00] Cap: schau mal ${code}, danke!`);
  await page.getByRole('button', { name: 'Übernehmen', exact: true }).click();
  await expect(page.locator('main').getByRole('status')).toContainText('Übernommen: kopierter Bericht.');
  await expect(page.getByRole('spinbutton', { name: 'Quadranten' })).toHaveValue('66');
  await expect(page.getByRole('spinbutton', { name: 'Verteidigungsgürtel (Stufe)' })).toHaveValue('4');
  await expect(page.locator('table.calc-enemy-ships').getByRole('spinbutton').first()).toHaveValue('33');
});
