import { WORLD_PATH } from './paths';
import { expect, test } from './test';
import type { Page } from '@playwright/test';
import { OPENING_TO_BE_ANNOUNCED, SPY_TRAVEL_TICKS } from '@quadrant-reign/game-core';
import { registerOnline, routeWorldOpening } from './online-helpers';
import { adminSection, empireTab, group, openMenu, openTab, resetStorage, tab } from './nav';

// Teilt sich Zustand des Admin-Testservers (Imperien, Ticks, Einstellungen): nacheinander in einem Worker.
test.describe.configure({ mode: 'default' });

/** Admin-Testserver (playwright.config.ts): jedes beitretende Imperium ist dort Admin. */
const ADMIN_SERVER = 'ws://localhost:8789';
/** Löst auf dem Admin-Testserver sofort einen Tick aus (TEST_TICK_ENDPOINT in playwright.config.ts). */
async function tickNow(page: Page) {
  const res = await page.request.post(`${ADMIN_SERVER.replace('ws://', 'http://')}/test/tick`);
  expect(res.ok()).toBe(true);
}

const stat = (page: Page, label: string) =>
  page.locator('.stat').filter({ has: page.locator('.label', { hasText: new RegExp('^' + label + '$') }) }).locator('.value');
const num = (text: string | null) => Number(text!.replace(/\./g, ''));

async function joinAdminServer(page: Page, name: string): Promise<string> {
  await resetStorage(page);
  return registerOnline(page, { empire: name, server: ADMIN_SERVER });
}

test('Admin: Übersicht aller Imperien, Quadranten setzen, Ereignis beim Imperium', async ({ page }) => {
  const username = await joinAdminServer(page, 'Spielleitung');
  await openTab(page, 'Admin');
  await expect(page.getByRole('heading', { level: 1, name: 'Admin' })).toHaveCount(1);
  await expect(page).toHaveURL(/#admin$/);
  const table = page.locator('table.admin-table');
  await expect(table.getByRole('row')).toHaveCount(await table.locator('tbody tr').count() + 1);
  await expect(table.getByRole('link', { name: 'Spielleitung' })).toBeVisible();
  await expect(table.getByText('KI').first()).toBeVisible();
  // Benutzername je Imperium (Phase 147)
  await expect(table.getByRole('row').filter({ has: page.getByRole('link', { name: 'Spielleitung' }) }).locator('td[data-label="Konto"]')).toHaveText(username);
  await page.screenshot({ path: 'e2e-screenshots/60-admin-uebersicht.png', fullPage: true });

  // Suche nach Konto und Filter „Nur Spieler“ (0.107.0)
  const search = page.getByLabel('Suche (Imperium, Konto)');
  await search.fill(username.toUpperCase());
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await expect(table.getByRole('link', { name: 'Spielleitung' })).toBeVisible();
  await search.fill('');
  await page.getByRole('button', { name: 'Nur Spieler' }).click();
  await expect(table.locator('.tag', { hasText: 'KI' })).toHaveCount(0);
  // Sortieren über den Spaltenkopf: erst absteigend, dann aufsteigend
  const pointsHeader = table.getByRole('columnheader', { name: 'Punkte' });
  await pointsHeader.getByRole('button').click();
  await expect(pointsHeader).toHaveAttribute('aria-sort', 'descending');
  const points = (await table.locator('td[data-label="Punkte"]').allTextContents()).map(num);
  expect(points).toEqual([...points].sort((a, b) => b - a));
  await pointsHeader.getByRole('button').click();
  await expect(pointsHeader).toHaveAttribute('aria-sort', 'ascending');
  // Filter und Sortierung bleiben nach dem Besuch eines Imperiums
  await table.getByRole('link', { name: 'Spielleitung' }).click();
  await page.getByRole('link', { name: 'Alle Imperien' }).click();
  await expect(page.getByRole('button', { name: 'Nur Spieler' })).toHaveAttribute('aria-pressed', 'true');
  await expect(pointsHeader).toHaveAttribute('aria-sort', 'ascending');
  await expect(table.getByRole('link', { name: 'Spielleitung' })).toBeVisible();

  // Eigenes Imperium bearbeiten: +1.000 Quadranten
  await table.getByRole('link', { name: 'Spielleitung' }).click();
  await expect(page).toHaveURL(/#admin\/empire-\d+$/);
  await expect(page.getByRole('heading', { name: 'Admin: Spielleitung' })).toBeVisible();
  await expect(page.getByText(`Konto: ${username}`)).toBeVisible();
  // Standard ist die Übersicht; Bearbeiten als eigener Untertab mit Adresse
  await expect(page.getByRole('heading', { name: 'Übersicht: Spielleitung' })).toBeVisible();
  await empireTab(page, 'Bearbeiten').click();
  await expect(page).toHaveURL(/#admin\/empire-\d+\/edit$/);
  const quadrants = page.getByLabel('Quadranten', { exact: true });
  const before = num(await quadrants.inputValue());
  expect(num(await stat(page, 'Quadranten').textContent())).toBe(before);
  const save = page.getByRole('button', { name: 'Änderungen speichern' });
  await expect(save).toBeDisabled();
  // Zuschlag mit Vorschau; ungültige Eingabe wird angezeigt
  await page.getByLabel('Titanium', { exact: true }).fill('12x');
  await expect(page.getByText('Zahl, +Zahl oder -Zahl')).toBeVisible();
  await page.getByLabel('Titanium', { exact: true }).fill('-1000');
  await quadrants.fill('+1000');
  await expect(page.getByText(`→ ${(before + 1000).toLocaleString('de-DE')}`)).toBeVisible();
  await expect(save).toBeEnabled();
  // Entwurf bleibt beim Wechsel der Untertabs erhalten und ist am Untertab markiert
  await expect(empireTab(page, 'Bearbeiten')).toContainText('•');
  await empireTab(page, 'Flotte').click();
  await expect(quadrants).toHaveCount(0);
  await empireTab(page, 'Bearbeiten').click();
  await expect(quadrants).toHaveValue('+1000');
  await page.screenshot({ path: 'e2e-screenshots/61-admin-editor.png', fullPage: true });
  await save.click();
  await expect(page.getByRole('status').filter({ hasText: 'Gespeichert.' })).toBeVisible();
  await expect(stat(page, 'Quadranten')).toHaveText((before + 1000).toLocaleString('de-DE'));
  // Das Feld zeigt nun den neuen Wert als aktuellen
  await expect(quadrants).toHaveValue(String(before + 1000));
  await expect(save).toBeDisabled();
  await expect(empireTab(page, 'Bearbeiten')).not.toContainText('•');
  // Protokoll dieses Imperiums mit altem und neuem Wert (Untertab „Änderungen“)
  await empireTab(page, 'Änderungen').click();
  await expect(page).toHaveURL(/#admin\/empire-\d+\/log$/);
  const log = page.locator('table.admin-log');
  await expect(log).toContainText(`Quadranten: ${before.toLocaleString('de-DE')} → ${(before + 1000).toLocaleString('de-DE')}`);
  // Ausgangswert hängt davon ab, ob schon ein Tick Produktion gebracht hat; der Abzug ist immer 1.000
  const titanium = (await log.getByText(/^Titanium: /).textContent())!.match(/^Titanium: ([\d.]+) → ([\d.]+)$/);
  expect(titanium).not.toBeNull();
  expect(num(titanium![1]!) - num(titanium![2]!)).toBe(1000);
  await page.screenshot({ path: 'e2e-screenshots/62-admin-protokoll.png', fullPage: true });

  // Abgelehnt vom Server: zu viele Einrichtungen für die Quadranten
  await empireTab(page, 'Bearbeiten').click();
  await page.getByLabel('Dock', { exact: true }).fill('999999999');
  await save.click();
  await expect(page.getByRole('status').filter({ hasText: 'Nicht genug freie Quadranten' })).toBeVisible();
  await page.getByRole('button', { name: 'Zurücksetzen', exact: true }).click();
  await expect(page.getByLabel('Dock', { exact: true })).not.toHaveValue('999999999');

  // Zurück zur Übersicht, dort der neue Wert; das Imperium hat ein Ereignis bekommen
  await page.getByRole('link', { name: 'Alle Imperien' }).click();
  await expect(page).toHaveURL(/#admin$/);
  await expect(table.getByRole('row', { name: /Spielleitung/ })).toContainText((before + 1000).toLocaleString('de-DE'));
  // Gesamtprotokoll als eigener Untertab, mit Link zum Imperium
  await adminSection(page, 'Änderungsprotokoll').click();
  await expect(page).toHaveURL(/#admin\/log$/);
  await expect(page.getByRole('heading', { name: 'Änderungsprotokoll' })).toBeVisible();
  await expect(page.locator('table.admin-log').getByRole('link', { name: 'Spielleitung' })).toBeVisible();
  await openTab(page, 'Kommandozentrale');
  await expect(page.getByText('Die Spielleitung hat dein Imperium angepasst').first()).toBeVisible();

  // Unbekanntes Imperium in der Adresse
  await page.evaluate(() => (location.hash = '#admin/empire-99'));
  await expect(page.getByText('Dieses Imperium gibt es nicht.')).toBeVisible();
});

test('Admin: alle Details eines Imperiums mit Forschung, Aufträgen, Flotten und Chat', async ({ page }) => {
  const name = `Detail ${Date.now().toString(36).slice(-4)}`;
  await joinAdminServer(page, name);
  // Credits per Admin-Editor, dann Forschung starten und im allgemeinen Chat schreiben
  await openTab(page, 'Admin');
  await page.locator('table.admin-table').getByRole('link', { name }).click();
  await empireTab(page, 'Bearbeiten').click();
  await page.getByLabel('Credits', { exact: true }).fill('+200000');
  await page.getByRole('button', { name: 'Änderungen speichern' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Gespeichert.' })).toBeVisible();
  await openTab(page, 'Forschung');
  await page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Waffentechnologie', exact: true }) }).getByRole('button', { name: 'Erforschen' }).click();
  await openTab(page, 'Chat');
  await page.getByLabel('Nachricht', { exact: true }).fill('Grüße an alle');
  await page.getByRole('button', { name: 'Senden' }).click();
  await expect(page.getByRole('log', { name: 'Chatnachrichten' })).toContainText('Grüße an alle');

  await openTab(page, 'Admin');
  await page.locator('table.admin-table').getByRole('link', { name }).click();
  const details = page.locator('.panel', { has: page.getByRole('heading', { name: `Übersicht: ${name}` }) });
  await expect(details).toContainText('Produktion');
  await expect(details).toContainText(/Anfängerschutz\s*bis Tick \d+/);
  await expect(details).toContainText('Angriffs-Status');
  await empireTab(page, 'Bau & Forschung').click();
  await expect(page).toHaveURL(/#admin\/empire-\d+\/build$/);
  const research = page.locator('.panel', { has: page.getByRole('heading', { name: 'Forschung', exact: true }) });
  await expect(research).toContainText(/Läuft: Waffentechnologie Stufe 1, noch \d+ Tick/);
  await expect(research.locator('table.admin-research tr')).not.toHaveCount(0);
  await expect(page.locator('.panel', { has: page.getByRole('heading', { name: 'In Arbeit', exact: true }) })).toContainText(/Forschung: Waffentechnologie – noch \d+ Tick/);
  await page.screenshot({ path: 'e2e-screenshots/63-admin-details.png', fullPage: true });
  await empireTab(page, 'Flotte').click();
  await expect(page.locator('.panel', { has: page.getByRole('heading', { name: 'Flottenbewegungen', exact: true }) })).toContainText('Keine Flotten unterwegs.');
  // Direkt über die Adresse: Untertab Chat
  await page.evaluate(() => (location.hash = location.hash.replace(/\/fleet$/, '/chat')));
  await expect(empireTab(page, 'Chat')).toHaveAttribute('aria-current', 'page');
  const chat = page.locator('.panel', { has: page.getByRole('heading', { name: 'Letzte Nachrichten im allgemeinen Chat' }) });
  await expect(chat).toContainText('Grüße an alle');
  await expect(chat).toContainText('Räume und Direktnachrichten bleiben privat');
});

test('Admin-Etikett am Imperiumsnamen in Rangliste und Chat (Phase 86)', async ({ page }) => {
  await joinAdminServer(page, 'Etikett-Admin');
  await openTab(page, 'Rangliste');
  const ranking = page.locator('table.ranking');
  const own = ranking.locator('tbody tr[aria-current="true"]');
  await expect(own.locator('.admin-tag')).toHaveText('Admin');
  await expect(own.locator('.admin-tag')).toHaveAttribute('title', /Spielleitung/);
  // KI-Imperien haben kein Konto und damit kein Etikett
  await expect(ranking.locator('tbody tr').filter({ hasText: 'KI' }).locator('.admin-tag')).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/61-admin-etikett-rangliste.png', fullPage: true });

  // Chat: eigene Nachricht trägt das Etikett
  await openTab(page, 'Chat');
  await page.getByLabel('Nachricht', { exact: true }).fill('Hallo von der Spielleitung');
  await page.getByRole('button', { name: 'Senden' }).click();
  const msg = page.locator('.chat-msg').filter({ hasText: 'Hallo von der Spielleitung' });
  await expect(msg.locator('.admin-tag')).toHaveText('Admin');
});

test('Admin-Reiter fehlt ohne Admin-Recht und im Einzelspiel', async ({ page }) => {
  await resetStorage(page);
  await registerOnline(page, { empire: 'Ohne Recht' });
  await openTab(page, 'Chat');
  await expect(tab(page, 'Chat')).toHaveAttribute('aria-current', 'page');
  await openMenu(page);
  await expect(tab(page, 'Konto')).toBeVisible();
  await expect(tab(page, 'Admin')).toHaveCount(0);
  // Direkter Aufruf fällt auf die Kommandozentrale zurück
  await page.evaluate(() => (location.hash = '#admin'));
  await expect(page.getByRole('heading', { name: /Ohne Recht/ })).toBeVisible();
  // Phase 86: ohne Admin-Konto kein Admin-Etikett in der Rangliste
  await openTab(page, 'Rangliste');
  await expect(page.locator('table.ranking tbody tr')).not.toHaveCount(0);
  await expect(page.locator('table.ranking .admin-tag')).toHaveCount(0);

  await openMenu(page);
  await page.getByRole('button', { name: 'Zur Weltauswahl' }).click();
  await page.getByTestId('solo-card').click();
  await page.getByRole('link', { name: 'Zum Einzelspieler' }).click();
  await page.getByRole('button', { name: 'Spiel starten' }).click();
  await expect(tab(page, 'Kommandozentrale')).toBeVisible();
  await openMenu(page);
  await expect(tab(page, 'Admin')).toHaveCount(0);
});

test('Admin: Angriffe & Spionage – Protokoll mit Täter und Ziel, anfliegende Flotten, Filter', async ({ page }) => {
  // Ziel: beendet seinen Anfängerschutz und verlässt die Partie (das Imperium bleibt)
  const targetName = `Ziel ${Date.now().toString(36).slice(-4)}`;
  const actorName = `Spion ${Date.now().toString(36).slice(-4)}`;
  await joinAdminServer(page, targetName);
  const endProtection = async () => {
    await openTab(page, 'Galaxie');
    const targets = page.locator('.panel', { hasText: 'Erreichbare Ziele' });
    await targets.getByRole('button', { name: 'Schutz jetzt beenden' }).click();
    await targets.getByRole('button', { name: 'Ja, Schutz endgültig beenden' }).click();
    await expect(targets.getByRole('button', { name: 'Schutz jetzt beenden' })).toHaveCount(0);
  };
  await endProtection();
  await openMenu(page);
  await page.getByRole('button', { name: 'Zur Weltauswahl' }).click();
  await expect(page.getByTestId('solo-card')).toBeVisible();

  // Täter: Schutz beenden, per Admin-Editor Spione und Jäger geben
  await joinAdminServer(page, actorName);
  await endProtection();
  await openTab(page, 'Admin');
  await page.locator('table.admin-table').getByRole('link', { name: actorName }).click();
  await empireTab(page, 'Bearbeiten').click();
  await page.getByLabel('Nachtfalke', { exact: true }).fill('60');
  await page.getByLabel('Patrouillenjäger', { exact: true }).fill('20');
  await page.getByRole('button', { name: 'Änderungen speichern' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Gespeichert.' })).toBeVisible();
  // Das ungeschützte Ziel vergrößern: KI-Angriffe könnten es sonst unter den Größenkorridor drücken
  await page.getByRole('link', { name: 'Alle Imperien' }).click();
  await page.locator('table.admin-table').getByRole('link', { name: targetName }).click();
  await empireTab(page, 'Bearbeiten').click();
  await page.getByLabel('Quadranten', { exact: true }).fill('+500');
  await page.getByRole('button', { name: 'Änderungen speichern' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Gespeichert.' })).toBeVisible();

  // Ressourcenraub und Angriff auf das Ziel
  await openTab(page, 'Galaxie');
  const row = page.locator('table.targets').getByRole('row').filter({ hasText: targetName });
  await row.getByRole('button', { name: 'Spionage' }).click();
  await page.getByLabel('Mission').selectOption('theft');
  await page.getByLabel('Anzahl Nachtfalke', { exact: true }).fill('60');
  await page.getByRole('button', { name: 'Mission starten' }).click();
  await row.getByRole('button', { name: 'Angriff' }).click();
  await page.getByRole('row', { name: /Patrouillenjäger/ }).getByRole('button', { name: 'Alle' }).click();
  await page.getByRole('button', { name: 'Flotte entsenden' }).click();

  // Untertab „Angriffe & Spionage“: Raub mit Täter und Ziel, Flotte im Anflug
  await openTab(page, 'Admin');
  await adminSection(page, 'Angriffe & Spionage').click();
  await expect(page).toHaveURL(/#admin\/hostility$/);
  await expect(page.getByText(/\d+ im Anflug/)).toBeVisible();
  const log = page.locator('table.hostile-log');
  const theft = log.getByRole('row').filter({ hasText: 'Ressourcenraub' }).filter({ hasText: actorName });
  // Die Spione fliegen zwei Ticks (Phase 49): erst im Anflug, nach Ankunft im Protokoll
  const fleets = page.locator('table.hostile-fleets');
  await expect(fleets.getByRole('row').filter({ hasText: 'Spione (Ressourcenraub)' }).filter({ hasText: actorName })).toContainText('60× Nachtfalke');
  for (let i = 0; i < SPY_TRAVEL_TICKS; i++) await tickNow(page);
  await expect(theft).toContainText(targetName);
  await expect(theft).toContainText(/60 Spione geschickt/);
  const attackRow = fleets.getByRole('row').filter({ hasText: actorName }).filter({ hasText: 'Patrouillenjäger' });
  await expect(attackRow).toContainText(targetName);
  await expect(attackRow).toContainText('20× Patrouillenjäger');
  await page.screenshot({ path: 'e2e-screenshots/63-admin-angriffe.png', fullPage: true });

  // Filter: Ziel passt, Art „Angriff“ hat (noch) keinen Eintrag – der Kampf kommt erst bei Ankunft
  await page.getByLabel('Ziel').selectOption({ label: targetName });
  await expect(theft).toBeVisible();
  await expect(fleets.getByRole('row')).toHaveCount(2);
  await page.getByLabel('Art').selectOption('attack');
  await expect(page.getByText('Keine passenden Einträge.')).toBeVisible();

  // Editor des Ziels: Abschnitt mit dem Raub, Link zur gefilterten Seite
  await adminSection(page, 'Imperien').click();
  await page.locator('table.admin-table').getByRole('link', { name: targetName }).click();
  await empireTab(page, 'Angriffe & Spionage').click();
  await expect(page.getByRole('heading', { name: `Angriffe & Spionage: ${targetName}` })).toBeVisible();
  await expect(page.locator('table.hostile-log').getByRole('row').filter({ hasText: actorName })).toContainText('Ressourcenraub');
  await page.getByRole('link', { name: `Alle Angriffe und Spionage gegen ${targetName}` }).click();
  await expect(page).toHaveURL(/#admin\/hostility\/empire-\d+$/);
  await expect(page.getByLabel('Ziel')).toHaveValue(/empire-\d+/);
  await expect(page.locator('table.hostile-log').getByRole('row').filter({ hasText: actorName })).toBeVisible();
});

test('Admin: Seasons – laufende Partie, Zwischenstand archivieren, Rangliste und Verlauf (Phase 70)', async ({ page }) => {
  await joinAdminServer(page, 'Seasonleitung');
  // zwei Messpunkte (SEASON_SAMPLE_TICKS=1 auf dem Admin-Testserver), damit der Verlauf ein Diagramm zeigt
  await tickNow(page);
  await tickNow(page);
  await openTab(page, 'Admin');
  await adminSection(page, 'Seasons').click();
  await expect(page).toHaveURL(/#admin\/seasons$/);
  await expect(page.getByRole('heading', { name: 'Laufende Partie' })).toBeVisible();
  const facts = page.locator('table.season-current');
  await expect(facts).toContainText('Tickzeit');
  await expect(facts).toContainText(/neuester bei Tick [\d.]+/);

  await page.getByRole('button', { name: 'Zwischenstand archivieren' }).click();
  await expect(page.getByRole('status').filter({ hasText: /Zwischenstand bei Tick [\d.]+ archiviert\./ })).toBeVisible();
  const list = page.locator('table.season-list');
  await expect(list.locator('tbody tr').first()).toContainText('Zwischenstand');
  await expect(list.locator('tbody tr').first()).toContainText('läuft');
  await expect(facts).not.toContainText('noch keiner');

  // Details der laufenden Partie: Verlauf, Rassen-Auswertung, Rangliste
  await page.getByRole('link', { name: 'Rangliste und Verlauf' }).click();
  await expect(page).toHaveURL(/#admin\/seasons\/[0-9a-f-]+$/);
  await expect(page.getByText('Laufende Partie: Rangliste')).toBeVisible();
  await expect(page.locator('table.season-standings')).toContainText('Seasonleitung');
  await expect(page.locator('table.season-races tbody tr').first()).toBeVisible();
  await expect(page.locator('.season-chart svg')).toBeVisible();
  await page.getByRole('button', { name: 'Platz', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Platz', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'e2e-screenshots/admin-seasons-detail.png', fullPage: true });

  // zurück und über die Archiv-Liste wieder hinein
  await page.getByRole('link', { name: /Zurück zu den Seasons/ }).click();
  await expect(page).toHaveURL(/#admin\/seasons$/);
  await page.screenshot({ path: 'e2e-screenshots/admin-seasons.png', fullPage: true });
  await list.locator('tbody tr').first().getByRole('link').click();
  await expect(page.locator('table.season-standings')).toBeVisible();
  // Phase 71: das Archiv speichert das Wappen jedes Imperiums
  const archivedRows = page.locator('table.season-standings tbody tr');
  await expect(archivedRows.filter({ hasText: 'Seasonleitung' }).locator('svg.emblem')).toBeVisible();
  expect(await page.locator('table.season-standings svg.emblem').count()).toBe(await archivedRows.count());
});

test('Admin: Chat-Meldung ansehen und als erledigt markieren', async ({ browser }) => {
  const reporter = await (await browser.newContext()).newPage();
  await joinAdminServer(reporter, 'Melderin');
  const admin = await (await browser.newContext()).newPage();
  await joinAdminServer(admin, 'Leitstelle');

  // Die Leitstelle schreibt etwas, die Melderin meldet sie per Befehl
  await openTab(admin, 'Chat');
  await admin.getByLabel('Nachricht', { exact: true }).fill('Etwas Unfreundliches');
  await admin.getByLabel('Nachricht', { exact: true }).press('Enter');
  await openTab(reporter, 'Chat');
  await expect(reporter.getByRole('log', { name: 'Chatnachrichten' })).toContainText('Etwas Unfreundliches');
  await reporter.getByLabel('Nachricht', { exact: true }).fill('/report Leitstelle war unfreundlich');
  await reporter.getByLabel('Nachricht', { exact: true }).press('Enter');
  await expect(reporter.getByRole('status').filter({ hasText: 'Die Meldung über Leitstelle ist abgeschickt. Danke!' })).toBeVisible();

  // Zähler am Menü und am Admin-Reiter darin, Meldung mit Kontext
  await expect(group(admin, 'Menü').locator('.badge')).toHaveText('1');
  await openMenu(admin);
  await expect(tab(admin, 'Admin').locator('.badge')).toHaveText('1');
  await openTab(admin, 'Admin');
  // Zähler auch am Untertab „Chat-Meldungen“
  await expect(adminSection(admin, 'Chat-Meldungen').locator('.badge')).toHaveText('1');
  await adminSection(admin, 'Chat-Meldungen').click();
  await expect(admin).toHaveURL(/#admin\/chat-reports$/);
  const panel = admin.locator('.panel').filter({ has: admin.getByRole('heading', { name: 'Chat-Meldungen' }) });
  await expect(panel).toContainText('Melderin meldet Leitstelle');
  await expect(panel).toContainText('war unfreundlich');
  await expect(panel.locator('.badge').first()).toHaveText('1 offen');
  await panel.getByText(/Letzte sichtbare Nachrichten des Gemeldeten/).click();
  await expect(panel).toContainText('Etwas Unfreundliches');
  await admin.screenshot({ path: 'e2e-screenshots/66-admin-chat-meldungen.png', fullPage: true });
  await panel.getByRole('button', { name: 'Erledigt' }).click();
  await expect(panel.getByRole('button', { name: 'Erledigt' })).toHaveCount(0);
  await expect(panel).toContainText('erledigt');
  await openMenu(admin);
  await expect(tab(admin, 'Admin').locator('.badge')).toHaveCount(0);
  for (const page of [reporter, admin]) await page.context().close();
});

test('Admin: Season-Ende ankündigen, im Spiel sehen und wieder aufheben (Phase 90)', async ({ page }) => {
  await joinAdminServer(page, 'Endleitung');
  await openTab(page, 'Admin');
  await adminSection(page, 'Seasons').click();
  await expect(page.getByRole('heading', { name: 'Ende der Season' })).toBeVisible();
  await expect(page.getByTestId('season-end-value')).toHaveText('nicht angekündigt');
  await expect(page.getByTestId('season-end-notice')).toHaveCount(0);

  // in drei Tagen um 18:00 Uhr Ortszeit
  const end = new Date();
  end.setDate(end.getDate() + 3);
  end.setHours(18, 0, 0, 0);
  const two = (n: number) => String(n).padStart(2, '0');
  const value = `${end.getFullYear()}-${two(end.getMonth() + 1)}-${two(end.getDate())}T18:00`;
  await page.getByLabel('Ende (deine Ortszeit)').fill(value);
  await page.getByRole('button', { name: 'Ende ankündigen' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Gespeichert.' })).toBeVisible();
  const notice = page.getByTestId('season-end-notice');
  await expect(notice).toContainText('Die Season endet am');
  await expect(notice).toContainText(/in [23] Tagen/);
  await expect(page.getByTestId('season-end-value')).toContainText('18:00');
  await page.screenshot({ path: 'e2e-screenshots/admin-season-end.png', fullPage: true });

  // im Spiel: Hinweis mit Weg zur Rangliste; in der Rangliste ohne Link
  await openTab(page, 'Kommandozentrale');
  await expect(notice.getByRole('link', { name: 'Zur Rangliste' })).toBeVisible();
  await notice.getByRole('link', { name: 'Zur Rangliste' }).click();
  await expect(page).toHaveURL(/#ranking$/);
  await expect(notice.getByRole('link')).toHaveCount(0);

  // Vergangenheit lehnt der Server ab; aufheben entfernt den Hinweis
  await openTab(page, 'Admin');
  await adminSection(page, 'Seasons').click();
  await page.getByLabel('Ende (deine Ortszeit)').fill('2020-01-01T12:00');
  await page.getByRole('button', { name: 'Ende verschieben' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Das Ende muss in der Zukunft liegen.' })).toBeVisible();
  await page.getByRole('button', { name: 'Ende aufheben' }).click();
  await expect(page.getByTestId('season-end-value')).toHaveText('nicht angekündigt');
  await expect(notice).toHaveCount(0);
});

test('Admin: Eröffnung der Welt – auf einer Welt mit laufender Season nur ein Hinweis (Phase 153, 166)', async ({ page }) => {
  await joinAdminServer(page, 'Eroeffnung');
  await tickNow(page);
  await openTab(page, 'Admin');
  await adminSection(page, 'Seasons').click();
  await expect(page.getByRole('heading', { name: 'Eröffnung der Welt' })).toBeVisible();
  await expect(page.getByText('Auf dieser Welt läuft schon eine Season')).toBeVisible();
  await expect(page.getByRole('form', { name: 'Eröffnung der Welt' })).toHaveCount(0);
});

test('Admin: Eröffnung der Welt auf „Termin folgt“ stellen und wieder planen (Phase 175)', async ({ page }) => {
  const { sent } = await routeWorldOpening(page, new Date(2027, 0, 10, 18, 0).getTime());
  await joinAdminServer(page, 'Termin folgt');
  await openTab(page, 'Admin');
  await adminSection(page, 'Seasons').click();
  const form = page.getByRole('form', { name: 'Eröffnung der Welt' });
  const field = form.getByLabel('Eröffnung (deine Ortszeit)');
  await expect(field).toHaveValue('2027-01-10T18:00');
  await form.getByRole('button', { name: 'Termin folgt' }).click();
  await expect(page.getByTestId('season-end-notice')).toContainText('Die Welt ist noch nicht eröffnet, der Termin folgt.');
  await expect(form.getByRole('status')).toContainText('Gespeichert.');
  await expect(field).toHaveValue('');
  await expect(form.getByRole('button', { name: 'Termin folgt' })).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/admin-opening-unannounced.png', fullPage: true });
  // später einen Termin planen
  await field.fill('2027-03-01T18:00');
  await form.getByRole('button', { name: 'Eröffnung planen' }).click();
  await expect(page.getByTestId('season-end-notice')).toContainText('Die Welt öffnet am 1.3.2027, 18:00');
  expect(sent).toEqual([OPENING_TO_BE_ANNOUNCED, new Date(2027, 2, 1, 18, 0).getTime()]);
});

test('Admin: Server-Einstellungen ändern, im Verlauf sehen und auf den Standard zurücksetzen (Phase 100)', async ({ page }) => {
  // Der Admin-Testserver wird geteilt: nur eine Grenze ändern, die kein anderer Test braucht, und am Ende zurücksetzen
  await joinAdminServer(page, 'Serverleitung');
  await openTab(page, 'Admin');
  await adminSection(page, 'Server').click();
  await expect(page).toHaveURL(/#admin\/server$/);
  await expect(page.getByRole('heading', { name: 'Server-Einstellungen' })).toBeVisible();
  const tick = page.locator('form[data-setting="tickSeconds"]');
  await expect(tick.getByLabel('Tickdauer (Sekunden)')).toHaveValue('10');
  await expect(tick).toContainText('Standard: 10');
  // Phase 127: Höchstgröße der KI-Allianzen mit Beschriftung und Standard aus der Konstante
  const aiAlliance = page.locator('form[data-setting="aiAllianceMaxMembers"]');
  await expect(aiAlliance.getByLabel('Höchstgröße einer KI-Allianz (Mitglieder)')).toHaveValue('3');
  await expect(aiAlliance).toContainText('Standard: 3');
  const aiShare = page.locator('form[data-setting="aiAllianceMaxShare"]');
  await expect(aiShare.getByLabel('Höchstanteil verbündeter KI in % (0 = keine KI-Allianzen)')).toHaveValue('50');
  await expect(aiShare).toContainText('Standard: 50');

  const rooms = page.locator('form[data-setting="chatRoomsPerPlayer"]');
  const input = rooms.getByLabel('Chaträume je Spieler');
  await expect(input).toHaveValue('10');
  // außerhalb der Grenzen: Hinweis, Speichern gesperrt
  await input.fill('0');
  await expect(rooms).toContainText('Ganze Zahl von 1 bis 100');
  await expect(rooms.getByRole('button', { name: 'Speichern' })).toBeDisabled();
  await input.fill('12');
  await rooms.getByRole('button', { name: 'Speichern' }).click();
  await expect(rooms.getByRole('status')).toHaveText('Gespeichert.');
  await expect(rooms.locator('.tag')).toHaveText('geändert');
  const history = page.locator('table.settings-history');
  await expect(history.locator('tbody tr').first()).toContainText('Chaträume je Spieler');
  await expect(history.locator('tbody tr').first()).toContainText('10 → 12');
  await page.screenshot({ path: 'e2e-screenshots/admin-server-settings.png', fullPage: true });

  // bleibt nach dem Neuladen (Server speichert die Überschreibung)
  await page.reload();
  await expect(page.locator('form[data-setting="chatRoomsPerPlayer"]').getByLabel('Chaträume je Spieler')).toHaveValue('12');
  await page.locator('form[data-setting="chatRoomsPerPlayer"]').getByRole('button', { name: 'Standard' }).click();
  await expect(page.locator('form[data-setting="chatRoomsPerPlayer"]').getByLabel('Chaträume je Spieler')).toHaveValue('10');
  await expect(page.locator('form[data-setting="chatRoomsPerPlayer"] .tag')).toHaveCount(0);
  await expect(history.locator('tbody tr').first()).toContainText('(auf Standard)');
});

test('Admin: Formulare sind nach einem Fehler im Server wieder frei (Phase 167)', async ({ page }) => {
  // Diese Route beantwortet die erste Anfrage zum Zurücksetzen so, wie der Server es bei einer Ausnahme tut
  let failed = 0;
  await page.routeWebSocket(/:8789/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((data) => {
      if (typeof data === 'string' && data.includes('"ADMIN_RESET_PASSWORD"') && failed === 0) {
        failed += 1;
        const { requestId } = JSON.parse(data) as { requestId: number };
        ws.send(JSON.stringify({ type: 'ERROR', code: 'SERVER_ERROR', requestId }));
      } else server.send(data);
    });
  });
  await joinAdminServer(page, 'Fehlerfall');
  await openTab(page, 'Admin');
  await adminSection(page, 'Server').click();
  const panel = page.locator('.panel', { has: page.getByRole('heading', { name: 'Passwort zurücksetzen' }) });
  await panel.getByLabel('Benutzername').fill('gibt-es-nicht');
  const submit = panel.getByRole('button', { name: 'Passwort zurücksetzen …' });
  await submit.click();
  await panel.getByRole('button', { name: 'Zurücksetzen', exact: true }).click();
  await expect(page.getByText('Unerwarteter Fehler im Server')).toBeVisible();
  await expect(submit).toBeEnabled();
  // Der zweite Versuch geht an den echten Server und bekommt seine Antwort
  await submit.click();
  await panel.getByRole('button', { name: 'Zurücksetzen', exact: true }).click();
  await expect(panel.getByTestId('password-reset-result')).toBeVisible();
});

test('Admin: Passwort zurücksetzen trennt den Spieler, das Übergangspasswort gilt (Phase 112)', async ({ page, browser }) => {
  const player = await (await browser.newContext()).newPage();
  await player.goto(WORLD_PATH);
  const username = await registerOnline(player, { empire: 'Vergessreich', server: ADMIN_SERVER });

  await joinAdminServer(page, 'Kontoleitung');
  await openTab(page, 'Admin');
  await adminSection(page, 'Server').click();
  const panel = page.locator('.panel', { has: page.getByRole('heading', { name: 'Passwort zurücksetzen' }) });
  await panel.getByLabel('Benutzername').fill('gibt-es-nicht');
  await panel.getByRole('button', { name: 'Passwort zurücksetzen …' }).click();
  await panel.getByRole('button', { name: 'Zurücksetzen', exact: true }).click();
  await expect(page.getByTestId('password-reset-result')).toHaveText('Ein Konto „gibt-es-nicht“ gibt es nicht.');

  // Vom Imperium aus (0.107.0): Formular ist mit dem Konto ausgefüllt
  await openTab(page, 'Admin');
  await page.getByLabel('Suche (Imperium, Konto)').fill(username);
  await page.locator('table.admin-table').getByRole('link', { name: 'Vergessreich' }).click();
  await page.getByRole('button', { name: 'Passwort zurücksetzen …' }).click();
  await expect(page).toHaveURL(/#admin\/server\/./);
  await expect(panel.getByLabel('Benutzername')).toHaveValue(username);
  await panel.getByRole('button', { name: 'Passwort zurücksetzen …' }).click();
  await expect(panel.getByRole('alert')).toContainText('wirklich zurücksetzen?');
  await panel.getByRole('button', { name: 'Zurücksetzen', exact: true }).click();
  const result = page.getByTestId('password-reset-result');
  await expect(result).toContainText(`Neues Übergangspasswort für „${username}“:`);
  const password = await result.locator('code').textContent();
  expect(password).toMatch(/^[\w-]{8,}$/);
  await page.screenshot({ path: 'e2e-screenshots/112-admin-passwort-zuruecksetzen.png', fullPage: true });

  // Der Spieler ist abgemeldet und kommt mit dem Übergangspasswort wieder hinein
  await expect(player.getByText('● online')).toHaveCount(0);
  const fresh = await (await browser.newContext()).newPage();
  await fresh.goto(WORLD_PATH);
  await fresh.getByLabel('Server').fill(ADMIN_SERVER);
  await fresh.getByLabel('Benutzername').fill(username);
  await fresh.getByLabel('Passwort').fill(password!);
  await fresh.locator('button[type="submit"]', { hasText: 'Anmelden' }).click();
  await expect(fresh.getByText('● online')).toBeVisible();
});
