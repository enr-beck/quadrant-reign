import { expect, test } from '../test';
import { updateEmpire } from '@quadrant-reign/game-core';
import { broodSession, fleetAndSpiesSession, fleetSession, loadSession, overCapacitySession, specialShipSession } from '../fixtures';
import { nextTick, openTab } from '../nav';
import { startGame, stat, panel } from './helpers';

// Einzelspiel: Werft, Schiffe, Spezialschiffe und Kapazität
// Rein lokale Tests (eigene Seite, eigener localStorage, kein Server): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker und bestimmte die Dauer des Chromium-Jobs in CI.
test.describe.configure({ mode: 'parallel' });

test('Schiffe einreihen: Knopf bleibt stehen, Warteschlange und Bauliste einklappbar', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Werft & Flotte');
  // Den Umschalter der Schiffsarten gibt es nur auf dem Smartphone (0.90.1)
  await expect(page.getByRole('group', { name: 'Schiffsart' })).toBeHidden();
  await expect(page.locator('.panel h2', { hasText: 'Spionageschiffe' })).toBeVisible();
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
  await page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Formeln & Zeiten', exact: true }).click();
  const formulas = page.locator('#help-formulas');
  await expect(formulas).toContainText('Formeln & Zeiten');
  await expect(formulas).toContainText(/Angriffsflotte \d+ Ticks je Richtung/);
  await expect(formulas).toContainText('Punkte: Quadranten × 10');
  await formulas.screenshot({ path: 'e2e-screenshots/66-formeln.png' });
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
  await expect(panel).toContainText('höchstens 30 % der Verluste');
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

test('Werft zeigt ohne Schiffsbrut keine Brut-Spalte', async ({ page }) => {
  await loadSession(page, overCapacitySession().session);
  await openTab(page, 'Werft & Flotte');
  await expect(page.getByRole('columnheader', { name: 'Brut/Tick' })).toHaveCount(0);
  await expect(page.getByTestId('ship-brood')).toHaveCount(0);
});
