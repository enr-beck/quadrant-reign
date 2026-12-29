import { SOLO_PATH } from '../paths';
import { expect, test } from '../test';
import type { Page } from '@playwright/test';
import { ALLIANCE_MAX_MEMBERS, NEWBIE_PROTECTION_TICKS } from '@quadrant-reign/game-core';
import { fleetArrivingSession, fleetSession, lateJoinSession, loadSession, lostAttackSession, reconSession, researchTreeSession } from '../fixtures';
import { group, nav, nextTick, openMenu, openTab, settingsTab, tab } from '../nav';
import { startGame, stat } from './helpers';
import { de } from '../../src/i18n/de';
import { es } from '../../src/i18n/es';
import { fr } from '../../src/i18n/fr';
import { pl } from '../../src/i18n/pl';
import { pt } from '../../src/i18n/pt';
import { ru } from '../../src/i18n/ru';
import { tr } from '../../src/i18n/tr';

// Einzelspiel: Navigation, Hilfe, Neuigkeiten, Benachrichtigungen, Zahlen und Icons
// Rein lokale Tests (eigene Seite, eigener localStorage, kein Server): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker und bestimmte die Dauer des Chromium-Jobs in CI.
test.describe.configure({ mode: 'parallel' });

test('Große Zahlen: abgekürzt, die genaue Zahl steht im Tooltip der Statusleiste', async ({ page }) => {
  // 1.000.000 Credits (researchTreeSession)
  await loadSession(page, researchTreeSession().session);
  const credits = page.locator('.statusbar .stat').filter({ hasText: 'Credits' });
  await expect(credits.locator('.value')).toHaveText('1 M');
  await credits.getByRole('button').click();
  await expect(page.getByRole('tooltip')).toContainText('Genau: 1.000.000');
  // Kleine Zahlen bleiben genau, ohne Zeile „Genau“
  await page.locator('.statusbar .stat').filter({ hasText: 'Titanium' }).getByRole('button').click();
  await expect(page.getByRole('tooltip')).not.toContainText('Genau');
});

test('Statusleiste: Antippen zeigt, woher die Änderung je Tick kommt (0.90.0)', async ({ page }) => {
  await startGame(page);
  const credits = page.getByRole('button', { name: /Credits: \+[\d.]+ je Tick – Herkunft anzeigen$/ });
  const delta = (await page.locator('.statusbar .stat').filter({ hasText: 'Credits' }).locator('.delta').textContent())!;
  await credits.click();
  const tip = page.getByRole('tooltip');
  await expect(tip).toContainText(/\d+ × Weltraumhafen à [\d.]+: [\d.]+/);
  await expect(tip).toContainText(`Änderung je Tick: ${delta}`);
  await page.screenshot({ path: 'e2e-screenshots/statusleiste-produktion.png' });
  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
  await page.getByRole('button', { name: /Titanium: / }).hover();
  await expect(page.getByRole('tooltip')).toContainText('Titanium-Mine');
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
  await settingsTab(page, 'Benachrichtigungen').click();
  // Den Spalten-Umschalter gibt es nur auf dem Smartphone (0.90.1)
  await expect(page.getByRole('group', { name: 'Art des Hinweises' })).toBeHidden();
  await expect(page.locator('td[data-label="System"]').first()).toBeVisible();
  // Phase 158: Spalte „Push“; im Einzelspiel gibt es kein Push, Reaktionen haben nie eins
  await expect(page.getByRole('button', { name: 'Push-Meldung bei: Angriff auf dich' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('td[data-label="Push"]').last()).toHaveText('–');
  await expect(page.getByTestId('push-setting')).toContainText('Push-Meldungen gibt es nur im Onlinespiel mit Konto.');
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
  await settingsTab(page, 'Benachrichtigungen').click();
  await expect(page.locator('.notify-permission')).toContainText('System-Benachrichtigungen sind erlaubt.');
  await expect(page.getByRole('button', { name: 'System-Benachrichtigung bei: Kampf' })).toHaveAttribute('aria-pressed', 'true');
});

test('„?“ in den Ansichten springt zum passenden Hilfe-Thema', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Werft & Flotte');
  await expect(page.getByRole('link', { name: 'Hilfe: Spionage & Sabotage' })).toBeVisible();
  await page.getByRole('link', { name: 'Hilfe: Schiffe & Werft' }).click();
  await expect(page).toHaveURL(/#help\/ships$/);
  await expect(tab(page, 'Hilfe')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#help-ships')).toBeInViewport();
  await expect(page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Schiffe & Werft' })).toHaveAttribute('aria-current', 'page');
  // Zurück in die Ansicht
  await page.goBack();
  await expect(tab(page, 'Werft & Flotte')).toHaveAttribute('aria-current', 'page');

  await openTab(page, 'Quadranten');
  // Seit Phase 146 hat auch das Panel „Ausbaustufen“ einen Hilfe-Link zu den Einrichtungen
  await page.getByRole('link', { name: 'Hilfe: Einrichtungen' }).first().click();
  await expect(page.locator('#help-buildings')).toBeInViewport();
  await openTab(page, 'Markt');
  await page.getByRole('link', { name: 'Hilfe: Markt' }).click();
  await expect(page.locator('#help-market')).toBeInViewport();
});

test('Hilfe: Häufige Fragen mit Links zum passenden Thema (0.90.0)', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Hilfe');
  await page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Häufige Fragen' }).click();
  await expect(page).toHaveURL(/#help\/faq$/);
  const faq = page.locator('#help-faq');
  const items = faq.locator('.help-faq > div');
  await expect(items).toHaveCount(11);
  // Keine leeren „Alle Details“, jede Antwort hat einen Link
  await expect(faq.locator('.help-details')).toHaveCount(0);
  await expect(faq.locator('.help-faq dd a')).toHaveCount(11);
  const conquest = items.filter({ hasText: 'trotz klarem Sieg' });
  await expect(conquest).toContainText('Bei Sieg');
  await page.screenshot({ path: 'e2e-screenshots/08-hilfe-faq.png', fullPage: true });
  await conquest.getByRole('link', { name: 'Mehr dazu: Angriff & Kampf' }).click();
  await expect(page).toHaveURL(/#help\/combat$/);
  await expect(page.locator('#help-combat')).toBeVisible();
  // Die Suche findet auch Fragen und Antworten
  await page.getByLabel('Hilfe durchsuchen').fill('keine Spione mehr');
  await expect(page.locator('#help-faq')).toBeVisible();
  await expect(page.locator('#help-faq mark').first()).toHaveText('keine Spione mehr');
});

test('Hilfe: Erste Schritte nach Spielstand abgehakt (0.90.0)', async ({ page }) => {
  // 30 Linienkreuzer daheim: Schritt „Docks und Kampfschiffe“ ist erfüllt, Wirtschaft noch nicht
  await loadSession(page, reconSession().session);
  await openTab(page, 'Hilfe');
  const contents = page.getByRole('navigation', { name: 'Themen' });
  await expect(contents.getByRole('link').first()).toHaveText('Erste Schritte');
  await contents.getByRole('link', { name: 'Erste Schritte' }).click();
  await expect(page).toHaveURL(/#help\/firstSteps$/);
  const topic = page.locator('#help-firstSteps');
  const steps = topic.getByRole('list', { name: 'Checkliste für den Einstieg' }).getByRole('listitem');
  await expect(steps).toHaveCount(6);
  await expect(topic.locator('.help-details')).toHaveCount(0);
  await expect(steps.filter({ hasText: 'Imperium gründen' })).toContainText('erledigt');
  await expect(steps.filter({ hasText: 'Docks und Kampfschiffe' })).toContainText('erledigt');
  await expect(steps.filter({ hasText: 'Weltraumhäfen' })).not.toContainText('erledigt');
  await expect(topic.locator('li.done')).toHaveCount(2);
  // Im Spiel kein Link zum Startbildschirm, dafür zu den Aufträgen
  await expect(topic.getByRole('link', { name: 'Zum Startbildschirm' })).toHaveCount(0);
  await expect(topic.getByRole('link', { name: 'Aufträge in der Kommandozentrale' })).toHaveAttribute('href', '#overview');
  await expect(topic.getByRole('link', { name: 'Spielanleitung mit Bildern' })).toHaveAttribute('href', '#gameplay');
  await page.screenshot({ path: 'e2e-screenshots/08-hilfe-erste-schritte.png', fullPage: true });
  await steps.filter({ hasText: 'Weltraumhäfen' }).getByRole('link', { name: 'Mehr dazu: Einrichtungen' }).click();
  await expect(page).toHaveURL(/#help\/buildings$/);
});

test('Hilfe: Glossar alphabetisch, verlinkt und durchsuchbar (0.90.0)', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Hilfe');
  await page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Glossar' }).click();
  await expect(page).toHaveURL(/#help\/glossary$/);
  const glossary = page.locator('#help-glossary');
  const terms = await glossary.locator('.help-glossary dt').allTextContents();
  expect(terms.length).toBe(22);
  expect(terms).toEqual([...terms].sort((a, b) => a.localeCompare(b, 'de')));
  expect(terms[0]).toBe('Allianz');
  await expect(glossary.locator('.help-glossary dd a')).toHaveCount(22);
  await page.screenshot({ path: 'e2e-screenshots/08-hilfe-glossar.png', fullPage: true });
  await glossary.locator('.help-glossary > div').filter({ hasText: 'Racherecht' }).getByRole('link', { name: 'Mehr dazu: Schutzregeln' }).click();
  await expect(page).toHaveURL(/#help\/protection$/);
  // Die Suche findet auch Begriffe des Glossars
  await page.getByLabel('Hilfe durchsuchen').fill('Berichtsstufe');
  await expect(page.locator('#help-glossary mark').first()).toHaveText('Berichtsstufe');
});

test('Hilfe: Strategien mit passenden Rassen und Konter-Tabelle (0.90.1)', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Hilfe');
  await page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Strategien' }).click();
  await expect(page).toHaveURL(/#help\/strategies$/);
  const topic = page.locator('#help-strategies');
  const items = topic.locator('.help-strategies > div');
  await expect(items).toHaveCount(7);
  await expect(topic.locator('.help-strategies dd a')).toHaveCount(7);
  await expect(items.filter({ hasText: 'Spionage & Raub' })).toContainText('Passt gut zu: Nyxari, Sylphen');
  await expect(items.filter({ hasText: 'Handel' })).toContainText('Passt gut zu: jeder Rasse');
  // Konter-Tabelle: eine Zeile je Strategie, beschriftet für die Kartenansicht
  const rows = topic.locator('table.help-counters tbody tr');
  await expect(rows).toHaveCount(7);
  await expect(rows.first().locator('td').nth(1)).toHaveAttribute('data-label', 'Was dagegen hilft');
  await page.screenshot({ path: 'e2e-screenshots/08-hilfe-strategien.png', fullPage: true });
  await items.filter({ hasText: 'Früher Angriff' }).getByRole('link', { name: 'Mehr dazu: Angriff & Kampf' }).click();
  await expect(page).toHaveURL(/#help\/combat$/);
  // Rassen nennen ihre passenden Strategien; die Suche findet Strategietexte
  await page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Rassen & ihre Schiffe', exact: true }).click();
  await page.locator('#help-races').getByRole('group', { name: 'Rasse wählen' }).getByRole('button', { name: 'Nyxari' }).click();
  await expect(page.locator('#help-races .race-strategies')).toHaveText('Passende Strategien: Spionage & Raub, Handel');
  await page.getByLabel('Hilfe durchsuchen').fill('Masse statt Klasse');
  await expect(page.locator('#help-strategies mark').first()).toHaveText('Masse statt Klasse');
});

test('Hilfe: Themen und Suche', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Hilfe');
  const topics = page.locator('.help-topic');
  const contents = page.getByRole('navigation', { name: 'Themen' });
  // Themen in Gruppen, ohne Suche nur ein Thema (0.90.0)
  await expect(contents.getByRole('heading')).toHaveText(['Einstieg', 'Aufbau', 'Flotte & Krieg', 'Handel & Mehr']);
  const all = await contents.getByRole('link').count();
  expect(all).toBeGreaterThan(5);
  await expect(topics).toHaveCount(1);
  await expect(page.locator('#help-basics')).toBeVisible();
  await expect(contents.getByRole('link', { name: 'Grundlagen' })).toHaveAttribute('aria-current', 'page');
  // Weiter zum nächsten Thema
  const pager = page.getByRole('navigation', { name: 'Vorheriges und nächstes Thema' });
  await pager.getByRole('link', { name: /Bedienung/ }).click();
  await expect(page).toHaveURL(/#help\/interface$/);
  await pager.getByRole('link', { name: /Häufige Fragen/ }).click();
  await expect(page).toHaveURL(/#help\/faq$/);
  await pager.getByRole('link', { name: /Glossar/ }).click();
  await expect(page).toHaveURL(/#help\/glossary$/);
  await pager.getByRole('link', { name: /Rassen/ }).click();
  await expect(page).toHaveURL(/#help\/races$/);
  await expect(topics).toHaveCount(1);
  await expect(page.locator('#help-races')).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/08-hilfe-themen.png', fullPage: true });
  // Je Thema: Kurzfassung, wichtige Werte (aus den Konstanten), Details eingeklappt
  await contents.getByRole('link', { name: 'Schutzregeln' }).click();
  const protection = page.locator('#help-protection');
  await expect(page.locator('#help-basics')).toHaveCount(0);
  await expect(protection.getByRole('note', { name: 'Kurz gesagt' })).toBeVisible();
  await expect(protection.getByRole('region', { name: 'Wichtige Werte' })).toContainText(`Anfängerschutz${NEWBIE_PROTECTION_TICKS} Ticks`);
  const details = protection.locator('.help-details');
  await expect(details.getByText(`Die ersten ${NEWBIE_PROTECTION_TICKS} Ticks`)).toBeHidden();
  await details.locator('summary').click();
  await expect(details.getByText(`Die ersten ${NEWBIE_PROTECTION_TICKS} Ticks`)).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/08-hilfe-kurz-werte.png', fullPage: true });
  // Thema Allianzen (erste Prüfung von Hilfe und Anleitung, 0.98.0): Werte aus den Konstanten
  await contents.getByRole('link', { name: 'Allianzen' }).click();
  await expect(page).toHaveURL(/#help\/alliances$/);
  await expect(page.locator('#help-alliances').getByRole('region', { name: 'Wichtige Werte' })).toContainText(`Mitgliederhöchstens ${ALLIANCE_MAX_MEMBERS}`);
  // Aufgeklappt bleibt beim Themenwechsel aufgeklappt
  await contents.getByRole('link', { name: 'Angriff & Kampf' }).click();
  await expect(page.locator('#help-combat .help-details')).toHaveAttribute('open', '');
  await page.locator('#help-combat .help-details > summary').click();
  await expect(page.locator('#help-combat .help-details')).not.toHaveAttribute('open', '');
  // Bedienung ist ein eigenes Thema (0.90.0)
  // Siehe auch: verwandte Themen (0.90.0)
  await page.locator('#help-combat .help-see-also').getByRole('link', { name: 'Schutzregeln' }).click();
  await expect(page).toHaveURL(/#help\/protection$/);
  await contents.getByRole('link', { name: 'Bedienung & Einstellungen' }).click();
  await expect(page.locator('#help-interface')).toContainText('Während du weg warst');

  const search = page.getByLabel('Hilfe durchsuchen');
  await search.fill('Sabotage');
  await expect(page.locator('main').getByRole('status')).toHaveText(/Thema\/Themen gefunden/);
  const found = await topics.count();
  // Bei einer Suche sind die Details der Treffer offen
  await expect(page.locator('#help-espionage .help-details')).toHaveAttribute('open', '');
  expect(found).toBeGreaterThan(1);
  expect(found).toBeLessThan(all);
  await expect(contents.getByRole('link')).toHaveCount(found);
  await expect(page.locator('#help-espionage')).toBeVisible();
  await expect(page.locator('#help-espionage mark').first()).toHaveText('Sabotage');
  await page.screenshot({ path: 'e2e-screenshots/08-hilfe-suche.png', fullPage: true });

  // Rassen: auch Schiffsnamen in den Tabellen sind durchsuchbar
  await search.fill('Klauenjäger');
  const races = page.locator('#help-races');
  await expect(races).toBeVisible();
  await expect(races.getByRole('row', { name: /Klauenjäger/ })).toContainText('54');
  // Bei einer Suche nur die passenden Rassen
  await expect(races.locator('.race-guide')).toHaveCount(1);
  await expect(races.getByTestId('race-fleet')).toHaveCount(1); // Flotte je Rasse (0.90.0)
  await expect(races.locator('mark').first()).toHaveText('Klauenjäger');
  // Phase 102: Spezialschiff jeder Rasse mit Fähigkeit, ebenfalls durchsuchbar
  await search.fill('Bergungsträger');
  await expect(races.locator('.race-special').filter({ hasText: 'Bergungsträger' })).toContainText('Nach einem gewonnenen Kampf');
  // Ohne Suche: eine Rasse zur Zeit, zuerst die eigene, die anderen über die Auswahl
  await search.fill('');
  await contents.getByRole('link', { name: 'Rassen & ihre Schiffe' }).click();
  const picker = races.getByRole('group', { name: 'Rasse wählen' });
  const choices = picker.getByRole('button');
  await expect(choices).toHaveCount(10);
  await expect(picker.locator('[aria-pressed="true"]')).toHaveCount(1);
  await expect(races.locator('.race-special')).toHaveCount(1);
  const other = choices.nth(3);
  const otherName = (await other.textContent())!;
  await other.click();
  await expect(other).toHaveAttribute('aria-pressed', 'true');
  await expect(races.locator('.race-guide h3')).toHaveText(otherName);
  await races.screenshot({ path: 'e2e-screenshots/17-hilfe-rassen.png' });

  await search.fill('xyz-gibt-es-nicht');
  await expect(page.locator('main').getByRole('status')).toHaveText('Nichts gefunden für „xyz-gibt-es-nicht“.');
  await expect(topics).toHaveCount(0);
});

test('Navigation: Gruppen mit Reitern, zuletzt offener Reiter je Gruppe, Menü rechts', async ({ page }) => {
  await startGame(page);
  const groups = nav(page).locator('.tab-groups button');
  await expect(groups).toHaveText(['Imperium', 'Militär', 'Handel', 'Gemeinschaft', /^Info/]);
  await expect(group(page, 'Imperium')).toHaveAttribute('aria-pressed', 'true');
  await expect(nav(page).locator('.tab-list button')).toHaveText(['Kommandozentrale', 'Quadranten', 'Werft & Flotte', 'Forschung', 'Warteschlange']);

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
  // 0.90.1: nur die neueste Version ist aufgeklappt, ältere zeigen nur die Kopfzeile
  const toggles = entries.locator('h2 button');
  await expect(toggles.first()).toHaveAttribute('aria-expanded', 'true');
  // Der Pfeil kommt nur aus CSS (::before), kein zweiter als Text
  await expect(toggles.first().locator('.panel-toggle-mark')).toHaveText('');
  await expect(entries.nth(1).locator('.news-item')).toHaveCount(0);
  await toggles.nth(1).click();
  await expect(toggles.nth(1)).toHaveAttribute('aria-expanded', 'true');
  await expect(entries.nth(1).locator('.news-item').first()).toBeVisible();
  await toggles.first().click();
  await expect(entries.first().locator('.news-item')).toHaveCount(0);
  await page.getByRole('button', { name: 'Alle aufklappen' }).click();
  await expect(entries.locator('h2 button[aria-expanded="false"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Alle einklappen' }).click();
  await expect(page.locator('.news-item')).toHaveCount(0);
  await page.getByRole('button', { name: 'Alle aufklappen' }).click();
  await expect(newsTab.locator('.badge')).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/10-neuigkeiten.png', fullPage: true });

  // Blättern: erste Seite ohne „Vorherige“, zweite Seite mit älteren Versionen und ohne „aktuell“
  const pager = page.getByRole('navigation', { name: 'Seiten der Neuigkeiten' }).first();
  await expect(pager.getByRole('button', { name: /Vorherige/ })).toBeDisabled();
  await expect(pager).toContainText(/Seite 1 von \d+/);
  // Versionsbereich der Seite: älteste bis neueste, die neueste ist der oberste Eintrag
  const newestVersion = (await entries.first().locator('.panel-head a').textContent())!.replace('Version ', '');
  await expect(pager.locator('.pager-range')).toHaveText(new RegExp(`^v\\d+\\.\\d+\\.\\d+ bis v${newestVersion.replace(/\./g, '\\.')}$`));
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
  await expect(pager.locator('.pager-range')).toContainText(/^v0\.1\.0/);
  // Jeder Punkt mit Art; 0.8.0: erst „Neu“, dann „Geändert“ (per Adresse, die Seite hängt von der Zahl der Versionen ab)
  await page.goto(`${SOLO_PATH}#news/0.8.0`);
  const v08 = page.locator('[id="news-0.8.0"]').locator('xpath=ancestor::section[1]');
  await expect(v08.locator('.news-kind')).toHaveText(['Neu', 'Geändert', 'Geändert']);
  // Geänderte Spielwerte stehen als „vorher → jetzt“ unter dem Punkt (0.89.0: vier Spezialschiffe)
  await page.goto(`${SOLO_PATH}#news/0.89.0`);
  const values = page.locator('[id="news-0.89.0"]').locator('xpath=ancestor::section[1]').locator('.news-value');
  await expect(values).toHaveCount(4);
  await expect(values.first().locator('.news-value-label')).toHaveText('Bergungsträger: eigene Verluste zurückgeholt');
  await expect(values.first().locator('.news-value-before')).toHaveText('15 %');
  await expect(values.first().locator('.news-value-after')).toHaveText('30 %');
  // Für Screenreader: „vorher …, jetzt …“ statt des Pfeils
  await expect(values.first().locator('.sr-only')).toHaveText(['vorher', ', jetzt']);
  await expect(values.first().locator('.news-value-arrow')).toHaveAttribute('aria-hidden', 'true');

  // Gelesen bleibt gelesen
  await page.reload();
  await expect(tab(page, 'Neuigkeiten').locator('.badge')).toHaveCount(0);
  await expect(group(page, 'Info').locator('.badge')).toHaveCount(0);
});

test('Icons: Statusleiste, Menügruppen, Kosten und Kennzahl-Spalten (0.63.3)', async ({ page }) => {
  await startGame(page);
  // Statusleiste: Icon statt Beschriftung, der Name bleibt zugänglich und erscheint beim Überfahren
  const labels = page.locator('.statusbar .stat .label');
  await expect(labels).toHaveCount(6);
  await expect(labels.locator('svg.qr-icon')).toHaveCount(6);
  await expect(page.locator('.statusbar .stat-tick .label')).toHaveAttribute('title', 'Tick');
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

test('Darstellungsgröße: Stufen 80–150 %, wirkt auf die ganze Oberfläche und bleibt gespeichert (0.99.0)', async ({ page }) => {
  await startGame(page);
  const rootFont = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  expect(await rootFont()).toBe(14);
  const tabHeight = async () => (await page.locator('.app-head').boundingBox())!.height;

  await openMenu(page);
  await openTab(page, 'Einstellungen');
  const setting = page.getByTestId('ui-scale-setting');
  await expect(setting).toBeVisible();
  // Beide Höhen in derselben Ansicht messen: ohne Reiterzeile ist der Kopf flacher
  const before = await tabHeight();
  await expect(setting.getByRole('button')).toHaveText(['80 %', '90 %', '100 % (Standard)', '110 %', '125 %', '150 %']);
  await expect(setting.getByRole('button', { name: /^100/ })).toHaveAttribute('aria-pressed', 'true');

  await setting.getByRole('button', { name: /^125/ }).click();
  await expect(setting.getByRole('button', { name: /^125/ })).toHaveAttribute('aria-pressed', 'true');
  expect(await rootFont()).toBe(17.5);
  expect(await tabHeight()).toBeGreaterThan(before);
  await page.locator('.panel', { has: setting }).screenshot({ path: 'e2e-screenshots/99-darstellungsgroesse.png' });

  // bleibt nach dem Neuladen gespeichert
  await page.reload();
  expect(await rootFont()).toBe(17.5);
  await page.getByTestId('ui-scale-setting').getByRole('button', { name: /^80/ }).click();
  expect(await rootFont()).toBeCloseTo(11.2);
  await page.screenshot({ path: 'e2e-screenshots/99-darstellungsgroesse-80.png' });
  await page.getByTestId('ui-scale-setting').getByRole('button', { name: /^100/ }).click();
  expect(await rootFont()).toBe(14);
});

test('Umzug (Phase 138): alte Adresse packt das Einzelspiel in den Link, die neue übernimmt es', async ({ page }) => {
  test.slow(); // neun Seitenaufrufe über den Dev-Server (seit Phase 165 mit Weiterleitungen): unter Last über 30 s
  await startGame(page);
  await nextTick(page);
  // Umzugsseite (im Dev-Server per ?movedTo=, im Build für GitHub Pages per VITE_MOVED_TO); Ziel hier dieselbe Adresse
  const origin = new URL(page.url()).origin;
  await page.goto(`/?movedTo=${encodeURIComponent(`${origin}/`)}`);
  const move = page.getByTestId('move-page');
  await expect(move.getByRole('heading', { name: 'Quadrant Reign ist umgezogen' })).toBeVisible();
  await expect(move).toContainText('Dein Einzelspiel, deine Einstellungen und Lesemarken nimmst du mit');
  // Echte Umzüge wechseln die Adresse: Die neue hat noch nichts gespeichert
  await page.evaluate(() => localStorage.clear());
  await move.getByRole('button', { name: 'Mit meinen Daten umziehen' }).click();
  // `/` leitet mit Spielstand gleich ins Einzelspiel weiter (Phase 165): zwei Seitenaufrufe nacheinander
  const inSolo = () => expect(page).toHaveURL(`${origin}/solo/`, { timeout: 20_000 });
  // Übernahme ohne Konflikt: lädt ohne Fragment neu, das Spiel läuft mit dem mitgebrachten Stand weiter
  await inSolo();
  await expect(page.locator('.statusbar')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('quadrant-reign.save') ?? '{}').session?.state?.tick)).toBe(1);

  // Zweiter Umzug, hier liegt schon ein Spiel: Der Spieler wählt
  await page.goto(`/?movedTo=${encodeURIComponent(`${origin}/`)}`);
  await page.getByRole('button', { name: 'Mit meinen Daten umziehen' }).click();
  const importPage = page.getByTestId('move-import');
  await expect(importPage).toContainText('Auf dieser Adresse gibt es schon ein Einzelspiel');
  await importPage.getByRole('button', { name: 'Das mitgebrachte übernehmen' }).click();
  await inSolo();
  await expect(page.locator('.statusbar')).toBeVisible();

  // Kaputter Link: Hinweis statt Absturz
  await page.goto('about:blank'); // der Link kommt von einer anderen Adresse: neues Laden, kein Sprung im Dokument
  await page.goto('/#import=kaputt');
  await expect(page.getByTestId('move-import').getByRole('alert')).toContainText('unvollständig oder beschädigt');
  await page.getByRole('button', { name: 'Weiter zum Spiel' }).click();
  await inSolo();
  await expect(page.locator('.statusbar')).toBeVisible();
});

/** Die Rechtsseiten öffnen einen eigenen Tab (Phase 172), das Spiel bleibt stehen. */
async function openLegal(page: Page, name: string): Promise<Page> {
  const [tab] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name }).click()]);
  return tab;
}

test('Datenschutz und Impressum (Phasen 138, 172): eigener Tab vom Start und aus dem Spiel, Angaben aus imprint.json', async ({ page, context }) => {
  // Ohne imprint.json (Dev-Server): Hinweis statt leerer Angaben
  await page.goto(SOLO_PATH);
  // Version des Builds neben den Links (0.104.0)
  await expect(page.locator('.legal-links .legal-version')).toHaveText(/^Version \d+\.\d+\.\d+/);
  const privacyTab = await openLegal(page, 'Datenschutz');
  await expect(privacyTab).toHaveURL(/^[^/]+\/\/[^/]+\/#privacy$/);
  const privacy = privacyTab.getByTestId('legal-privacy');
  await expect(privacy.getByRole('heading', { name: 'Datenschutzerklärung', level: 1 })).toBeVisible();
  await expect(privacy.getByRole('heading', { name: 'Hosting und Verschlüsselung' })).toBeVisible();
  await expect(privacy.getByRole('note')).toContainText('noch nicht hinterlegt');
  // Von dort zum Impressum geht es im selben Tab weiter
  await privacyTab.getByRole('link', { name: 'Impressum' }).click();
  await expect(privacyTab.getByTestId('legal-imprint')).toBeVisible();
  await privacyTab.getByRole('link', { name: 'Zurück zum Start' }).first().click();
  await expect(privacyTab.getByRole('heading', { name: 'QUADRANT REIGN' })).toBeVisible();
  await privacyTab.close();
  await expect(page.getByRole('heading', { name: 'QUADRANT REIGN' })).toBeVisible();

  // Mit imprint.json (auf dem Server aus /etc/quadrant-reign/public/)
  await context.route('**/imprint.json', (route) =>
    route.fulfill({ json: { name: 'Erika Muster', address: ['Musterweg 1', '12345 Musterstadt'], email: 'kontakt@example.org' } }),
  );
  await startGame(page);
  // Im Spiel: Links unter jeder Ansicht, das Spiel bleibt auf seinem Reiter
  await openTab(page, 'Markt');
  const imprint = (await openLegal(page, 'Impressum')).getByTestId('legal-imprint');
  await expect(imprint.getByRole('heading', { name: 'Angaben gemäß § 5 DDG' })).toBeVisible();
  await expect(imprint.getByTestId('legal-operator')).toContainText('Erika Muster');
  await expect(imprint.getByTestId('legal-operator')).toContainText('12345 Musterstadt');
  await expect(imprint.getByRole('link', { name: 'kontakt@example.org' })).toHaveAttribute('href', 'mailto:kontakt@example.org');
  await expect(page).toHaveURL(/#market$/);
  await expect(page.locator('.statusbar')).toBeVisible();
});

test('Lizenzen (Phase 171): Copyright-Vermerk und Lizenztext von React, erreichbar neben dem Impressum', async ({ page }) => {
  await page.goto(SOLO_PATH);
  const licenses = (await openLegal(page, 'Lizenzen')).getByTestId('legal-licenses');
  await expect(licenses.getByRole('heading', { name: 'Lizenzen', level: 1 })).toBeVisible();
  await expect(licenses.getByRole('heading', { name: /react-dom/ })).toBeVisible();
  await expect(licenses).toContainText('Copyright (c) Meta Platforms');
  await expect(licenses).toContainText('Permission is hereby granted');
  await expect(page.getByRole('heading', { name: 'QUADRANT REIGN' })).toBeVisible();
});

test('Installierte App: kein Browser-Kontextmenü (außer in Eingabefeldern und auf markiertem Text), kein Nachziehen zum Neuladen (0.102.1)', async ({ page, context }) => {
  // Öffnet ein Rechtsklick hier das Browser-Menü? (dispatchEvent liefert false, wenn die Seite es unterdrückt)
  const menuAllowed = (target: Page, selector: string) =>
    target.locator(selector).first().evaluate((el) => el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));

  // Im Browsertab bleibt alles wie gewohnt
  const tabPage = await context.newPage();
  await startGame(tabPage);
  expect(await menuAllowed(tabPage, '.statusbar')).toBe(true);
  await expect(tabPage.locator('body')).toHaveCSS('overscroll-behavior-y', 'auto');
  // Knöpfe und Reiter markieren beim langen Drücken keinen Text, Tabellen schon
  await expect(tabPage.locator('nav.tabs button').first()).toHaveCSS('user-select', 'none');
  await expect(tabPage.locator('.statusbar').first()).not.toHaveCSS('user-select', 'none');
  await tabPage.close();

  // Als App geöffnet (iOS-Kennzeichen, wirkt auch in Chromium)
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }));
  await startGame(page);
  expect(await menuAllowed(page, '.statusbar')).toBe(false);
  await expect(page.locator('html')).toHaveClass(/installed-app/);
  await expect(page.locator('body')).toHaveCSS('overscroll-behavior-y', 'none');
  await page.evaluate(() => document.body.append(Object.assign(document.createElement('textarea'), { id: 'e2e-field' })));
  expect(await menuAllowed(page, '#e2e-field')).toBe(true);
  // Markierter Text: Kopieren bleibt möglich
  await page.locator('.statusbar').first().evaluate((el) => window.getSelection()?.selectAllChildren(el));
  expect(await menuAllowed(page, '.statusbar')).toBe(true);
});

test('Weitere Sprachen (Phase 141): Wechsel im Menü, Texte, Zahlenformat und Anleitung auf Englisch', async ({ page }) => {
  await startGame(page);
  const expected = { fr: fr.app.tabs.overview, es: es.app.tabs.overview, pl: pl.app.tabs.overview, pt: pt.app.tabs.overview, tr: tr.app.tabs.overview, ru: ru.app.tabs.overview };
  let current = de;
  // Die Navigation heißt in jeder Sprache anders
  const views = (m: typeof de) => page.getByRole('navigation', { name: m.app.tabsLabel, exact: true });
  for (const [lang, overview] of Object.entries(expected)) {
    await views(current).getByRole('button', { name: current.app.menu, exact: true }).click();
    await page.getByLabel(current.settings.language).selectOption(lang);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    current = { fr, es, pl, pt, tr, ru }[lang as 'fr']!;
    await expect(views(current).getByRole('button', { name: overview, exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
  }
  await page.screenshot({ path: 'e2e-screenshots/141-russisch.png' });
  // Die Spielanleitung gibt es nur auf Deutsch und Englisch: hier die englische
  await page.goto(`${SOLO_PATH}#gameplay`);
  await expect(page.locator('article.gameplay-doc')).toHaveAttribute('lang', 'en');
});

test('Späteinsteiger: Hinweis auf ungenutztes Startkapital führt zu Bau und Werft und lässt sich ausblenden (0.107.0)', async ({ page }) => {
  await loadSession(page, lateJoinSession());
  const hint = page.getByRole('region', { name: 'Dein Startkapital wartet' });
  await expect(hint).toContainText('Dein Anfängerschutz endet in');
  await hint.screenshot({ path: 'e2e-screenshots/107-spaeteinsteiger.png' });
  await hint.getByRole('button', { name: 'Schiffe bauen' }).click();
  await expect(tab(page, 'Werft & Flotte')).toHaveAttribute('aria-current', 'page');
  await openTab(page, 'Kommandozentrale');
  await hint.getByRole('button', { name: 'Ausblenden' }).click();
  await expect(hint).toHaveCount(0);
  // Bleibt in dieser Partie ausgeblendet, auch nach dem Ansichtswechsel
  await openTab(page, 'Forschung');
  await openTab(page, 'Kommandozentrale');
  await expect(page.locator('.panel').first()).toBeVisible();
  await expect(hint).toHaveCount(0);
});
