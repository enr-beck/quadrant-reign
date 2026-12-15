import { expect, test } from './test';
import { openTab, resetStorage } from './nav';
import { loadSession, lostAttackSession, reconSession } from './fixtures';
import { SETTINGS_KEY } from '../src/settings';

// Kleine Datei, bisher nacheinander geprüft: bleibt in einem Worker (fullyParallel gilt sonst überall).
test.describe.configure({ mode: 'default' });

/** Phase 67: Wappen im Startbildschirm gestalten und in der Rangliste sehen. */
test('Wappen gestalten, würfeln und in der Rangliste sehen', async ({ page }, info) => {
  await resetStorage(page);
  const editor = page.getByRole('group', { name: 'Wappen' });
  await expect(editor).toBeVisible();
  await expect(editor.getByRole('img', { name: 'Wappen' })).toBeVisible();

  // Form, Muster und Symbol wählen
  await editor.getByRole('button', { name: 'Sechseck', exact: true }).click();
  await editor.getByRole('button', { name: 'Kreuz', exact: true }).click();
  await editor.getByRole('button', { name: 'Krone', exact: true }).click();
  await expect(editor.getByRole('button', { name: 'Sechseck', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(editor.getByRole('button', { name: 'Krone', exact: true })).toHaveAttribute('aria-pressed', 'true');

  // Feldfarbe Rot: Symbol und Muster in Rot sind dann nicht wählbar
  await editor.getByRole('button', { name: 'Feldfarbe: Rot' }).click();
  await expect(editor.getByRole('button', { name: 'Symbolfarbe: Rot' })).toBeDisabled();
  await expect(editor.getByRole('button', { name: 'Musterfarbe: Rot' })).toBeDisabled();
  // 0.99.0: auch kontrastarme Farben (Magenta, Orange auf Rot) sind gesperrt, deutlich andere wie Dunkelgrün nicht
  for (const slot of ['Symbolfarbe', 'Musterfarbe']) {
    await expect(editor.getByRole('button', { name: `${slot}: Magenta` })).toBeDisabled();
    await expect(editor.getByRole('button', { name: `${slot}: Orange` })).toBeDisabled();
    await expect(editor.getByRole('button', { name: `${slot}: Dunkelgrün` })).toBeEnabled();
  }
  await editor.getByRole('button', { name: 'Symbolfarbe: Gold' }).click();
  await page.screenshot({ path: `e2e-screenshots/emblem-editor-${info.project.name}.png`, fullPage: true });

  // Würfeln ändert etwas (mehrere Versuche, falls zufällig dieselbe Form kommt)
  const before = await editor.getByRole('img', { name: 'Wappen' }).innerHTML();
  let changed = false;
  for (let i = 0; i < 5 && !changed; i++) {
    await editor.getByRole('button', { name: '🎲 Zufall' }).click();
    changed = (await editor.getByRole('img', { name: 'Wappen' }).innerHTML()) !== before;
  }
  expect(changed).toBe(true);
  const chosen = (await editor.getByRole('img', { name: 'Wappen' }).innerHTML()).replace(/id="[^"]*"|url\(#[^)]*\)/g, '');

  await page.getByPlaceholder('zufällig').fill('7');
  await page.getByRole('button', { name: 'Spiel starten' }).click();
  await expect(page.getByRole('button', { name: /Nächster Tick/ })).toBeVisible();

  await openTab(page, 'Rangliste');
  const own = page.locator('tr[aria-current="true"]');
  await expect(own.locator('svg.emblem')).toHaveCount(1);
  // Gleiches Bild wie im Editor (ohne die zufälligen IDs des Ausschnitts)
  const shown = (await own.locator('svg.emblem').innerHTML()).replace(/id="[^"]*"|url\(#[^)]*\)/g, '');
  expect(shown).toBe(chosen);
  // Auch die KI-Imperien haben Wappen
  expect(await page.locator('tbody tr svg.emblem').count()).toBeGreaterThan(1);
});

test('Galaxie zeigt die Wappen der Ziele', async ({ page }) => {
  await resetStorage(page);
  await page.getByPlaceholder('zufällig').fill('7');
  await page.getByRole('button', { name: 'Spiel starten' }).click();
  await openTab(page, 'Galaxie');
  await expect(page.locator('table tbody tr svg.emblem').first()).toBeVisible();
});

test('Kommandozentrale zeigt das eigene Wappen', async ({ page }) => {
  await resetStorage(page);
  await page.getByPlaceholder('zufällig').fill('7');
  await page.getByRole('button', { name: 'Spiel starten' }).click();
  await expect(page.getByRole('img', { name: 'Wappen' })).toBeVisible();
});

test('Kampf- und Spionagebericht zeigen die Wappen', async ({ page }) => {
  const combat = lostAttackSession();
  await loadSession(page, combat.session);
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Kampf', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(combat.enemyName) }).first().click();
  await expect(page.getByRole('row', { name: /^Angreifer / }).locator('svg.emblem')).toHaveCount(1);
  await expect(page.getByRole('row', { name: new RegExp(`^Verteidiger .*${combat.enemyName}`) }).locator('svg.emblem')).toHaveCount(1);

  const recon = reconSession();
  await loadSession(page, recon.session);
  await openTab(page, 'Berichte');
  await page.getByRole('button', { name: 'Spionage', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(recon.enemyName) }).first().click();
  await expect(page.getByRole('row', { name: new RegExp(`^Ziel .*${recon.enemyName}`) }).locator('svg.emblem')).toHaveCount(1);
});

test('Alle Formen im hellen Theme (Screenshots)', async ({ page }) => {
  await resetStorage(page);
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ language: 'de', theme: 'light' })), SETTINGS_KEY);
  await page.reload();
  const editor = page.getByRole('group', { name: 'Wappen' });
  // Weißes Feld mit Muster: der Rand in Themefarbe muss das Wappen auch auf hellem Grund abgrenzen
  // Das Startwappen ist zufällig: erst ein Muster wählen, dann erscheint die Musterfarbe sicher
  await editor.getByRole('button', { name: 'Schräg geteilt', exact: true }).click();
  await editor.getByRole('button', { name: 'Mond', exact: true }).click();
  await editor.getByRole('button', { name: 'Feldfarbe: Weiß' }).click();
  await editor.getByRole('button', { name: 'Musterfarbe: Marineblau' }).click();
  await editor.getByRole('button', { name: 'Symbolfarbe: Rot' }).click();
  for (const shape of ['Schild', 'Kreis', 'Sechseck', 'Raute', 'Banner']) {
    await editor.getByRole('button', { name: shape, exact: true }).click();
    await expect(editor.getByRole('button', { name: shape, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await editor.locator('.emblem-preview').screenshot({ path: `e2e-screenshots/emblem-light-${shape}.png` });
  }
  await editor.screenshot({ path: 'e2e-screenshots/emblem-light-editor.png' });
});
