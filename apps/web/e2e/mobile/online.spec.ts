import { OPENING_TO_BE_ANNOUNCED } from '@quadrant-reign/game-core';
import { expect, test } from '../test';
import { E2E_PASSWORD, registerOnline, rememberOlderSeason, routeWorlds } from '../online-helpers';
import { openMenu, openTab, resetStorage } from '../nav';
import { OVERVIEW_PATH, WORLD_PATH } from '../paths';
import { expectMobileLayout, forEachWidth } from './helpers';

// Smartphone: Chat, Allianz und Konto (Online-Server)

// Die Tests sind unabhängig (eigene Seite, eigene Online-Namen): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker, und die Smartphone-Jobs in CI wären die langsamsten.
test.describe.configure({ mode: 'parallel' });

forEachWidth((width) => {
  test('Weltauswahl passt auf den Bildschirm (Phase 153)', async ({ page }) => {
    await routeWorlds(page);
    await resetStorage(page, OVERVIEW_PATH);
    const cards = page.getByTestId('world-card');
    // Einzelspiel als weitere Karte (Phase 165)
    await expect(page.getByTestId('solo-card')).toContainText('Einzelspieler');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText('Tick alle 60 min');
    await expect(cards.nth(1)).toContainText('Tick alle 2 s');
    await expectMobileLayout(page, width, 'Weltauswahl');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-43-welten.png`, fullPage: true });
    await cards.nth(1).tap();
    await expect(cards.nth(1)).toHaveClass(/selected/);
    await expect(page.getByRole('heading', { name: 'Season-Übersicht: Prisma' })).toBeVisible();
    await page.getByTestId('solo-card').tap();
    await expect(page.getByRole('link', { name: 'Zum Einzelspieler' })).toBeVisible();
    await expectMobileLayout(page, width, 'Weltauswahl mit Einzelspiel');
  });

  test('Weltauswahl mit „Termin folgt“ passt auf den Bildschirm (Phase 175)', async ({ page }) => {
    await routeWorlds(page, { vegaOpensAt: OPENING_TO_BE_ANNOUNCED });
    await resetStorage(page, OVERVIEW_PATH);
    // erst wenn die Antworten da sind, springt die Vorauswahl von Vega auf die geöffnete Welt
    await expect(page.getByTestId('world-card').nth(1)).toHaveClass(/selected/);
    await page.getByTestId('world-card').nth(0).tap();
    await expect(page.getByTestId('world-not-open')).toContainText('der Termin folgt');
    await expectMobileLayout(page, width, 'Weltauswahl, Termin folgt');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-43b-termin-folgt.png`, fullPage: true });
  });

  test('Erfolge passen auf den Bildschirm (Phase 170)', async ({ page }) => {
    await page.goto(WORLD_PATH);
    await registerOnline(page, { empire: `Erfolg ${width}`, touch: true });
    await openTab(page, 'Erfolge', 'tap');
    await expect(page.getByTestId('achievements-count')).toContainText('von 53');
    await expect(page.getByTestId('achievement-attackPower')).toContainText('10 M');
    await expectMobileLayout(page, width, 'Erfolge');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-170-erfolge.png`, fullPage: true });
  });

  test('Weltauswahl im Menü passt auf den Bildschirm (Phase 153, 165)', async ({ page }) => {
    await routeWorlds(page);
    await resetStorage(page, '/w/vega/');
    await registerOnline(page, { empire: `Wanderer ${width}`, touch: true });
    const worldSelect = page.getByRole('combobox', { name: 'Welt', exact: true });
    await expect(worldSelect).toHaveCount(0);
    await openMenu(page, 'tap');
    await expect(worldSelect.locator('option')).toHaveText(['Welt: Vega', 'Welt: Prisma', 'Einzelspieler', 'Zur Weltauswahl']);
    await expectMobileLayout(page, width, 'Weltauswahl im Spiel');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-43-welt-auswahl.png` });
    // Wechsel mit derselben Anmeldung
    await worldSelect.selectOption({ label: 'Welt: Prisma' });
    await expect(page).toHaveURL(/\/w\/prisma\/$/);
    await expect(page.getByRole('heading', { name: new RegExp(`Wanderer ${width}`) })).toBeVisible();
  });

  test('Chat passt auf den Bildschirm', async ({ page }) => {
    await resetStorage(page);
    await registerOnline(page, { empire: `Funk ${width}`, touch: true });
    await openTab(page, 'Chat', 'tap');
    const input = page.getByLabel('Nachricht', { exact: true });
    // Auf Touch-Geräten kein automatischer Fokus: die Bildschirmtastatur soll nicht ungefragt aufspringen
    await expect(input).toBeVisible();
    await expect(input).not.toBeFocused();
    await input.fill(`Grüße vom Smartphone mit ${width} px – eine etwas längere Nachricht, die umbrechen muss.`);
    await page.getByRole('button', { name: 'Senden' }).tap();
    await expect(page.getByRole('log', { name: 'Chatnachrichten' })).toContainText(`mit ${width} px`);
    await expect(page.getByRole('log', { name: 'Chatnachrichten' }).getByRole('separator', { name: 'Heute' })).toBeVisible();
    await page.getByRole('button', { name: 'Emoji einfügen' }).tap();
    await page.getByRole('group', { name: 'Emojis' }).getByRole('button', { name: '👍' }).tap();
    await expect(input).toHaveValue('👍');
    await expectMobileLayout(page, width, 'Chat mit Emojis');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-33-chat.png` });
    await page.getByRole('button', { name: 'Emoji einfügen' }).tap();
    await input.fill('');

    // Raum mit eigenem Reiter, Befehlshilfe
    const room = `Funk-${test.info().project.name}-${width}`;
    await input.fill(`/create ${room}`);
    await page.getByRole('button', { name: 'Senden' }).tap();
    await expect(page.getByRole('tab', { name: `#${room}` })).toHaveAttribute('aria-selected', 'true');
    await input.fill('Nachricht im Raum');
    await page.getByRole('button', { name: 'Senden' }).tap();
    await expect(page.getByRole('log', { name: 'Chatnachrichten' })).toContainText('Nachricht im Raum');

    // Reaktionen (Phase 118): Knopf, Auswahl und Chips mit Tippfläche ≥ 40 px, kein seitliches Scrollen
    const msg = page.getByRole('log', { name: 'Chatnachrichten' }).getByRole('listitem').filter({ hasText: 'Nachricht im Raum' });
    await msg.getByRole('button', { name: 'Reagieren' }).tap();
    const picker = msg.getByRole('group', { name: 'Reaktion wählen' });
    await expect(picker.getByRole('button')).toHaveCount(6);
    await expectMobileLayout(page, width, 'Chat mit Reaktionsauswahl');
    await picker.getByRole('button', { name: 'Feuer' }).tap();
    await msg.getByRole('button', { name: 'Reagieren' }).tap();
    await picker.getByRole('button', { name: 'Daumen hoch' }).tap();
    await expect(msg.locator('.chat-reaction')).toHaveText(['👍 1', '🔥 1']);
    await expect(msg.locator('.chat-reaction').first()).toHaveAttribute('aria-pressed', 'true');
    await expectMobileLayout(page, width, 'Chat mit Reaktionen');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-34b-chat-reaktionen.png` });
    await msg.locator('.chat-reaction').last().tap();
    await expect(msg.locator('.chat-reaction')).toHaveText(['👍 1']);

    await input.fill('/help');
    await page.getByRole('button', { name: 'Senden' }).tap();
    await expect(page.getByRole('heading', { name: 'Chat-Befehle' })).toBeVisible();
    await expectMobileLayout(page, width, 'Chat mit Raum und Hilfe');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-34-chat-raum.png`, fullPage: true });
  });

  test('Allianz passt auf den Bildschirm (Phase 91)', async ({ page }) => {
    await resetStorage(page);
    const tag = `M${Date.now().toString(36).slice(-4).toUpperCase()}`;
    await registerOnline(page, { empire: `Bund ${width} ${tag}`, touch: true });
    await openTab(page, 'Allianz', 'tap');
    await expect(page.getByRole('heading', { name: 'Allianz gründen' })).toBeVisible();
    await expectMobileLayout(page, width, 'Allianz gründen');
    await page.getByLabel('Name', { exact: true }).fill(`Smartphone-Bund ${tag}`);
    await page.getByLabel('Kürzel').fill(tag);
    await page.getByRole('button', { name: 'Gründen' }).tap();
    await expect(page.getByRole('heading', { name: `Smartphone-Bund ${tag} [${tag}]` })).toBeVisible();
    // Kartenansicht der Mitglieder ist beschriftet
    await expect(page.locator('table.alliance-members td[data-label="Rolle"]')).toHaveText('Gründer');
    await expect(page.locator('table.alliance-members td[data-label="Rasse"]')).not.toBeEmpty();
    await expectMobileLayout(page, width, 'Eigene Allianz');
    // Phase 134: Profil der Allianz und erweiterte Mitgliedertabelle
    await expect(page.locator('table.alliance-members td[data-label="Zuletzt aktiv"]')).toHaveText(/^(jetzt|vor \d+ Ticks?)$/);
    await page.getByLabel('Beschreibung').fill('Wir spielen am Abend');
    await page.getByLabel('Aufnahme').selectOption('apply');
    await page.getByRole('button', { name: 'Profil speichern' }).tap();
    await expect(page.locator('p.alliance-description')).toHaveText('Wir spielen am Abend');
    await expectMobileLayout(page, width, 'Allianz-Profil');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-35-allianz.png`, fullPage: true });
    // Phase 148: Berichte-Kanal der Allianz, nur Systemnachrichten und deshalb ohne Eingabefeld
    await openTab(page, 'Chat', 'tap');
    await page.getByRole('tab', { name: /^\[.+\] Berichte$/ }).tap();
    await expect(page.getByText('Hier schreibt nur das System.')).toBeVisible();
    await expect(page.getByPlaceholder(/Nachricht/)).toHaveCount(0);
    await expectMobileLayout(page, width, 'Berichte-Kanal der Allianz');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-148-berichte-kanal.png`, fullPage: true });
    // Geteilte Aufklärung (Phase 124): Filter „Allianz“ in den Berichten passt mit auf den Bildschirm
    await openTab(page, 'Berichte', 'tap');
    await page.getByRole('button', { name: 'Allianz' }).tap();
    await expect(page.getByText('Deine Verbündeten haben noch keine Aufklärung geteilt.')).toBeVisible();
    await expectMobileLayout(page, width, 'Berichte der Allianz');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-35-allianz-berichte.png`, fullPage: true });
    // Spionageformular: Häkchen „Mit Allianz teilen“ (Vorgabe an) passt und lässt sich antippen
    await openTab(page, 'Galaxie', 'tap');
    // Unter Anfängerschutz gibt es keine erreichbaren Ziele: Formular über die Adresse öffnen
    const empire = await page.locator('tr[data-empire]').first().getAttribute('data-empire');
    await page.evaluate((id) => (window.location.hash = `#galaxy/spy-${id}`), empire);
    const share = page.getByRole('button', { name: 'Mit Allianz teilen' });
    await expect(share).toHaveAttribute('aria-pressed', 'true');
    await share.tap();
    await expect(share).toHaveAttribute('aria-pressed', 'false');
    await expectMobileLayout(page, width, 'Spionage mit Teilen-Häkchen');
    await share.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-35-allianz-spionage.png` });
  });

  test('Konto passt auf den Bildschirm', async ({ page }) => {
    await resetStorage(page);
    await registerOnline(page, { empire: `Konto ${width}`, touch: true });
    await openTab(page, 'Konto', 'tap');
    await expect(page.getByRole('heading', { name: 'Passwort ändern' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Meine Seasons' })).toBeVisible();
    await expectMobileLayout(page, width, 'Konto');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-36-konto.png`, fullPage: true });
    // Rückfrage beim Löschen; danach Startbildschirm (gibt den Platz auf dem Testserver wieder frei)
    const deleteForm = page.getByRole('form', { name: 'Konto löschen' });
    await deleteForm.getByLabel('Aktuelles Passwort').fill(E2E_PASSWORD);
    await deleteForm.getByRole('button', { name: 'Konto löschen …' }).tap();
    await expect(deleteForm.getByRole('button', { name: 'Endgültig löschen' })).toBeVisible();
    await expectMobileLayout(page, width, 'Konto löschen');
    await deleteForm.getByRole('button', { name: 'Endgültig löschen' }).tap();
    await expect(page.getByRole('alert')).toContainText('Das Konto wurde gelöscht.');
    await expectMobileLayout(page, width, 'Konto gelöscht');
  });

  test('Hinweis „Neue Season gestartet“ passt auf den Bildschirm (Phase 125)', async ({ page }) => {
    await resetStorage(page);
    await rememberOlderSeason(page);
    await registerOnline(page, {
      empire: `Neu ${width}`,
      touch: true,
      beforeFound: async (p) => {
        await expect(p.getByTestId('new-season-notice')).toBeVisible();
        await expectMobileLayout(p, width, 'Neue Season (Beitritt)');
      },
    });
    const notice = page.getByTestId('new-season-notice');
    await expect(notice.getByRole('button', { name: 'Meine Seasons' })).toBeVisible();
    await expectMobileLayout(page, width, 'Neue Season');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-125-neue-season.png`, fullPage: true });
    await notice.getByRole('button', { name: 'Hinweis schließen' }).tap();
    await expect(notice).toHaveCount(0);
  });

  test('Konto ohne Imperium löschen passt auf den Bildschirm (Phase 112)', async ({ page }) => {
    await resetStorage(page);
    await registerOnline(page, {
      empire: `Ohne ${width}`,
      touch: true,
      beforeFound: async (p) => {
        await p.getByText('Konto löschen', { exact: true }).tap();
        const deleteForm = p.getByRole('form', { name: 'Konto löschen' });
        await deleteForm.getByLabel('Aktuelles Passwort').fill(E2E_PASSWORD);
        await deleteForm.getByRole('button', { name: 'Konto löschen …' }).tap();
        await expect(deleteForm.getByRole('alert')).toBeVisible();
        await expectMobileLayout(p, width, 'Imperium gründen: Konto löschen');
        await p.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-112-konto-ohne-imperium.png`, fullPage: true });
        // Rückfrage schließen und das Imperium regulär gründen
        await deleteForm.getByRole('button', { name: 'Abbrechen' }).tap();
      },
    });
    // Aufräumen: gibt den Platz auf dem Testserver wieder frei
    await openTab(page, 'Konto', 'tap');
    const deleteForm = page.getByRole('form', { name: 'Konto löschen' });
    await deleteForm.getByLabel('Aktuelles Passwort').fill(E2E_PASSWORD);
    await deleteForm.getByRole('button', { name: 'Konto löschen …' }).tap();
    await deleteForm.getByRole('button', { name: 'Endgültig löschen' }).tap();
    await expect(page.getByRole('alert')).toContainText('Das Konto wurde gelöscht.');
  });
});
