import { SOLO_PATH, WORLD_PATH } from '../paths';
import { expect, test } from '../test';
import { attackedSession, fleetArrivingSession, loadSession, UNSEEN_HOSTILE_MARKER, REWOUND_SEEN_MARKER, unprotectedSession } from '../fixtures';
import { group, nextTick, openMenu, openTab, settingsTab, resetStorage, tab } from '../nav';
import { routeHallOfFame } from '../online-helpers';
import { RACE_IDS } from '@quadrant-reign/game-core';
import { SETTINGS_KEY } from '../../src/settings';
import { TABS, startGame, screenshot, expectMobileLayout, forEachWidth } from './helpers';

// Smartphone: Start, Navigation, Menü, Hinweise, Hilfe, Spielanleitung, Rückkehr und Spielablauf nur mit Tippen

// Die Tests sind unabhängig (eigene Seite, eigene Online-Namen): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker, und die Smartphone-Jobs in CI wären die langsamsten.
test.describe.configure({ mode: 'parallel' });

forEachWidth((width) => {
  test('Datenschutz, Impressum und Lizenzen passen auf den Bildschirm (Phasen 138, 171)', async ({ page }) => {
    await page.route('**/imprint.json', (route) =>
      route.fulfill({ json: { name: 'Erika Muster', address: ['Musterweg 1', '12345 Musterstadt'], email: 'kontakt@example.org' } }),
    );
    await startGame(page);
    // Die Links öffnen einen eigenen Tab (app.spec.ts); für die Maße genügt dieselbe Adresse hier
    await expect(page.getByRole('link', { name: 'Datenschutz' })).toHaveAttribute('target', '_blank');
    await page.goto(`${SOLO_PATH}#privacy`);
    await expect(page.getByTestId('legal-operator')).toContainText('Erika Muster');
    await expectMobileLayout(page, width, 'Datenschutzerklärung');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-42-privacy.png`, fullPage: true });
    await page.goto(`${SOLO_PATH}#imprint`);
    await expect(page.getByTestId('legal-imprint').getByTestId('legal-operator')).toContainText('kontakt@example.org');
    await expectMobileLayout(page, width, 'Impressum');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-43-imprint.png` });
    await page.getByRole('link', { name: 'Lizenzen' }).click();
    await expect(page.getByTestId('legal-licenses')).toContainText('Permission is hereby granted');
    await expectMobileLayout(page, width, 'Lizenzen');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-171-licenses.png`, fullPage: true });
  });

  test('Hinweis bei vollem Browserspeicher und Fehlerseite passen auf den Bildschirm (Phase 167)', async ({ page }) => {
    await startGame(page);
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('voll', 'QuotaExceededError');
      };
    });
    await nextTick(page);
    await expect(page.getByTestId('save-failed')).toBeVisible();
    await expectMobileLayout(page, width, 'Hinweis Speicher voll');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-167-save-failed.png` });
    // Neu geladen (Speicher wieder frei) fehlt der Code einer Ansicht: Fehlerseite
    await page.route(/\/src\/views\/Research\.tsx/, (route) => route.abort());
    await page.goto('/#research');
    await page.reload();
    await expect(page.getByRole('alert')).toContainText('Etwas ist schiefgelaufen');
    await expectMobileLayout(page, width, 'Fehlerseite');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-167-error-page.png` });
  });

  test('Umzugsseite und Übernahme passen auf den Bildschirm (Phase 138)', async ({ page }) => {
    await startGame(page);
    const origin = new URL(page.url()).origin;
    await page.goto(`/?movedTo=${encodeURIComponent(`${origin}/`)}`);
    await expect(page.getByTestId('move-page').getByRole('button', { name: 'Mit meinen Daten umziehen' })).toBeVisible();
    await expectMobileLayout(page, width, 'Umzugsseite');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-40-move.png` });
    // Hier liegt schon ein Spiel: Auswahl zwischen beiden
    await page.getByRole('button', { name: 'Mit meinen Daten umziehen' }).click();
    await expect(page.getByTestId('move-import').getByRole('button', { name: 'Das hiesige behalten' })).toBeVisible();
    await expectMobileLayout(page, width, 'Übernahme mit Auswahl');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-41-move-import.png` });
  });

  test('Update-Hinweis passt auf den Bildschirm, Start und Spiel', async ({ page }) => {
    await page.route('**/version.json*', (route) => route.fulfill({ json: { version: '9.9.9', build: 'e2e-new-build' } }));
    await startGame(page);
    const banner = page.getByRole('status', { name: 'Neue Version' });
    await expect(banner).toBeVisible();
    await expectMobileLayout(page, width, 'Update-Hinweis im Spiel');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-31-update.png` });
  });

  test('Menügruppen, Feedback und Menü stehen als Icons in einer Zeile (0.63.3)', async ({ page }) => {
    await startGame(page);
    const names = ['Imperium', 'Militär', 'Handel', 'Gemeinschaft', 'Info', 'Feedback', 'Menü'];
    const tops = await Promise.all(names.map(async (name) => (await group(page, name).boundingBox())!.y));
    expect(new Set(tops.map((y) => Math.round(y))).size, tops.join(', ')).toBe(1);
    // Statusleiste: Icon neben dem Wert, keine eigene Beschriftungszeile mehr
    const stat = page.locator('.status-resources .stat').first();
    const [label, value] = await Promise.all([stat.locator('.label').boundingBox(), stat.locator('.value').boundingBox()]);
    expect(label!.x + label!.width).toBeLessThanOrEqual(value!.x);
    await expectMobileLayout(page, width, 'Icons in Statusleiste und Menü');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-63-icons.png` });
  });

  test('Menü und Angriffshinweis passen auf den Bildschirm', async ({ page }) => {
    const { session, enemyName } = attackedSession();
    await loadSession(page, session, UNSEEN_HOSTILE_MARKER);
    const notice = page.getByRole('alert', { name: 'Feindliche Aktionen gegen dein Imperium' });
    await expect(notice).toContainText(enemyName);
    await expectMobileLayout(page, width, 'Angriffshinweis');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-46-angriffshinweis.png`);
    // Menü aufklappen: alles im Bildschirm, Bedienelemente groß genug
    await openMenu(page, 'tap');
    await expect(page.getByLabel('Theme')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Neues Spiel' })).toBeInViewport();
    await expectMobileLayout(page, width, 'Menü offen');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-47-menue.png` });
    await openTab(page, 'Berichte', 'tap');
    await expect(notice).toHaveCount(0);
  });

  test('Hinweis und Einstellungen passen auf den Bildschirm', async ({ page }) => {
    await loadSession(page, fleetArrivingSession().session);
    const battle = page.getByRole('status', { name: 'Hinweise' }).locator('.toast', { hasText: 'Kampf' });
    for (let i = 0; i < 3 && !(await battle.isVisible()); i++) await nextTick(page, 'tap');
    await expect(battle).toBeVisible();
    await expectMobileLayout(page, width, 'Hinweis zum Kampf');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-67-hinweis.png` });
    await battle.getByRole('button', { name: 'Hinweis schließen' }).tap();
    await openMenu(page, 'tap');
    await openTab(page, 'Einstellungen', 'tap');
    await expectMobileLayout(page, width, 'Einstellungen Darstellung');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-163-darstellung.png`);
    await settingsTab(page, 'Spiel').tap();
    await expect(page.getByTestId('share-spy-setting')).toBeVisible();
    await expectMobileLayout(page, width, 'Einstellungen Spiel');
    await settingsTab(page, 'Benachrichtigungen').tap();
    // Spalten-Umschalter (0.90.1): je Karte nur Text, Ton, System oder Push (Phase 158)
    const columns = page.getByRole('group', { name: 'Art des Hinweises' });
    await expect(columns.getByRole('button', { name: 'Text' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('td[data-label="Text"]').first()).toBeVisible();
    await expect(page.locator('td[data-label="Ton"]').first()).toBeHidden();
    await columns.getByRole('button', { name: 'Ton' }).tap();
    await expect(page.locator('td[data-label="Ton"]').first()).toBeVisible();
    await expect(page.locator('td[data-label="Text"]').first()).toBeHidden();
    await expect(page.getByRole('button', { name: 'Ton bei: Angriff auf dich' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('combobox', { name: 'Klang bei: Angriff auf dich' })).toBeVisible();
    // Phase 158: vierte Spalte „Push“
    await columns.getByRole('button', { name: 'Push' }).tap();
    await expect(page.locator('td[data-label="Push"]').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Push-Meldung bei: Angriff auf dich' })).toHaveAttribute('aria-pressed', 'true');
    await expectMobileLayout(page, width, 'Einstellungen Push');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-163-benachrichtigungen.png`);
    await settingsTab(page, 'App').tap();
    const app = page.locator('.install-panel');
    await app.scrollIntoViewIfNeeded();
    // WebKit mit iPhone-Profil: Anleitung für den Home-Bildschirm; Chromium ohne Installationsangebot: Hinweis aufs Browsermenü
    await expect(app).toContainText(test.info().project.name === 'iphone' ? 'Zum Home-Bildschirm' : 'über sein Menü');
    await expectMobileLayout(page, width, 'Einstellungen');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-68-einstellungen.png`);
  });

  test('Startseite: Einstellungen im Menü, Zusatzgrafiken schon vor dem Spiel einschalten (0.90.0)', async ({ page }) => {
    await resetStorage(page);
    await expect(page.locator('fieldset.races label.race')).toHaveCount(10);
    // automatisch aus auf dem Smartphone
    await expect(page.getByTestId('race-fleet')).toHaveCount(0);
    // Emblem je Rasse (0.90.5) auch ohne Zusatzgrafiken
    await expect(page.locator('fieldset.races [data-testid="race-emblem"]')).toHaveCount(10);
    // Sprache, Theme und Grafiken liegen eingeklappt im Menü (Burger), nicht offen im Kopf
    await expect(page.getByLabel('Theme')).toHaveCount(0);
    const menu = page.getByRole('button', { name: 'Menü', exact: true });
    await menu.tap();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByLabel('Sprache')).toBeVisible();
    await expect(page.getByLabel('Theme')).toBeVisible();
    await expectMobileLayout(page, width, 'Startseite mit offenem Menü');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-90-start-menue.png` });
    await page.getByLabel('Zusatzgrafiken für Gebäude und Schiffe').selectOption('on');
    await expect(page.getByTestId('race-fleet')).toHaveCount(10);
    // Antippen außerhalb schließt das Menü
    await page.locator('fieldset.races legend').tap();
    await expect(page.getByLabel('Theme')).toHaveCount(0);
    await expectMobileLayout(page, width, 'Startbildschirm mit Rassenflotten');
    await page.locator('fieldset.races label.race').first().screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-90-rassenwahl-flotte.png` });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-90-start-kopf.png` });
  });

  test('Übersicht passt auf den Bildschirm (Phase 165)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('region', { name: 'So funktioniert’s' }).locator('li')).toHaveCount(4);
    await expect(page.getByTestId('start-hero')).toBeVisible();
    await expect(page.getByTestId('world-card')).toHaveCount(1);
    await expectMobileLayout(page, width, 'Übersicht');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-165-uebersicht.png`, fullPage: true });
    await page.getByTestId('solo-card').tap();
    await page.getByRole('link', { name: 'Zum Einzelspieler' }).tap();
    await expect(page.getByRole('button', { name: 'Spiel starten' })).toBeVisible();
  });

  test('Startbildschirm passt auf den Bildschirm', async ({ page }) => {
    await resetStorage(page);
    await expect(page.getByRole('button', { name: 'Spiel starten' })).toBeVisible();
    await expect(page.locator('fieldset.races label.race')).toHaveCount(10);
    await expect(page.locator('li.drawback')).toHaveCount(2);
    await expect(page.locator('li.planned')).toHaveCount(0);
    await expect(page.locator('li.special-ship')).toHaveCount(10);
    await expect(page.getByTestId('start-hero')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Soft Cap Games' })).toBeVisible();
    await expectMobileLayout(page, width, 'Startbildschirm');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-00-start.png`, fullPage: true });
    // Rasse je Gegner bei 15 Gegnern
    await page.getByLabel('Gegner (KI)').selectOption('15');
    await page.getByLabel('Rassen der Gegner').selectOption('custom');
    await expect(page.getByRole('group', { name: 'Rasse je Gegner' }).getByRole('combobox')).toHaveCount(15);
    await expectMobileLayout(page, width, 'Startbildschirm Gegnerrassen');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-00-gegnerrassen.png`, fullPage: true });
    // Seite einer Welt mit Anmeldung (Phase 165)
    await page.goto(WORLD_PATH);
    // Season-Übersicht (Phase 88) als Kartenansicht
    await expect(page.locator('table.seasons-current td[data-label="Tickdauer"]')).toBeVisible();
    await expectMobileLayout(page, width, 'Seite einer Welt');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-01-anmelden.png`, fullPage: true });
    await page.getByRole('button', { name: 'Registrieren', exact: true }).tap();
    await expectMobileLayout(page, width, 'Registrieren');
  });

  test('Hall of Fame auf der Startseite passt auf den Bildschirm (Phase 104)', async ({ page }) => {
    await routeHallOfFame(page);
    await resetStorage(page, WORLD_PATH);
    const hof = page.getByRole('region', { name: 'Hall of Fame' });
    await hof.getByText('Endrangliste (12 Imperien)').tap();
    await expect(hof.locator('table.hof-standings td[data-label="Punkte"]').first()).toBeVisible();
    await expectMobileLayout(page, width, 'Hall of Fame');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-104-hall-of-fame.png`, fullPage: true });
  });

  test('Spielanleitung passt auf den Bildschirm', async ({ page }) => {
    await resetStorage(page);
    await page.getByRole('link', { name: 'Spielanleitung' }).tap();
    const doc = page.locator('article.gameplay-doc');
    await expect(doc).toBeVisible();
    // Alle Bilder laden, damit ihre Breite in die Prüfung eingeht
    // (eager statt lazy: alle laden gleichzeitig, ohne dass der Test zu jedem Bild scrollt)
    await doc.locator('img').evaluateAll((imgs) => imgs.forEach((img) => ((img as HTMLImageElement).loading = 'eager')));
    await expect
      .poll(() => doc.locator('img').evaluateAll((imgs) => imgs.every((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await expectMobileLayout(page, width, 'Spielanleitung');
    // Ganze Seite ist für WebKit zu hoch (> 32.767 px): Ausschnitt mit den Rassentabellen als Karten
    await doc.getByRole('heading', { name: 'Drakoniden' }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-32-spielanleitung.png` });
    await page.getByRole('link', { name: 'Zurück zum Start' }).first().tap();
    await expect(page.getByRole('button', { name: 'Spiel starten' })).toBeVisible();
  });

  test('Hilfe und Neuigkeiten ohne Spiel passen auf den Bildschirm', async ({ page }) => {
    await resetStorage(page);
    await expectMobileLayout(page, width, 'Startbildschirm mit Links');
    await page.getByRole('link', { name: /^Neuigkeiten/ }).tap();
    await expect(page.locator('.news-entry').first()).toBeVisible();
    await expectMobileLayout(page, width, 'Neuigkeiten ohne Spiel');
    // Ältere Versionen eingeklappt (0.90.1): Kopfzeile antippen klappt auf
    const second = page.locator('.news-entry').nth(1);
    await second.locator('h2 button').tap();
    await expect(second.locator('.news-item').first()).toBeVisible();
    await expectMobileLayout(page, width, 'Neuigkeiten aufgeklappt');
    // Blättern (0.80.1): Knöpfe groß genug, zweite Seite passt ebenfalls
    await page.getByRole('button', { name: /Nächste/ }).first().tap();
    await expect(page.getByRole('navigation', { name: 'Seiten der Neuigkeiten' }).first()).toContainText('Seite 2');
    await expectMobileLayout(page, width, 'Neuigkeiten Seite 2');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-631-neuigkeiten.png` });
    await page.getByRole('link', { name: 'Zurück zum Start' }).first().tap();
    await page.getByRole('link', { name: 'Hilfe', exact: true }).tap();
    await expect(page.getByRole('navigation', { name: 'Themen' })).toBeVisible();
    await expectMobileLayout(page, width, 'Hilfe ohne Spiel');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-631-hilfe.png` });
    // Häufige Fragen (0.90.0)
    await page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Häufige Fragen' }).tap();
    await expect(page.locator('#help-faq .help-faq > div')).toHaveCount(11);
    await expectMobileLayout(page, width, 'Hilfe: Häufige Fragen');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-631b-hilfe-faq.png`, fullPage: true });
    // Erste Schritte und Glossar (0.90.0): ohne Spiel nichts abgehakt, dafür ein Link zum Startbildschirm
    await page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Erste Schritte' }).tap();
    await expect(page.locator('#help-firstSteps .help-steps > li')).toHaveCount(6);
    await expect(page.locator('#help-firstSteps li.done')).toHaveCount(0);
    await expect(page.locator('#help-firstSteps').getByRole('link', { name: 'Zum Startbildschirm' })).toBeVisible();
    await expectMobileLayout(page, width, 'Hilfe: Erste Schritte');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-631c-hilfe-erste-schritte.png`, fullPage: true });
    await page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Glossar' }).tap();
    await expect(page.locator('#help-glossary .help-glossary > div')).toHaveCount(22);
    await expectMobileLayout(page, width, 'Hilfe: Glossar');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-631d-hilfe-glossar.png`, fullPage: true });
    await page.getByRole('link', { name: 'Zurück zum Start' }).first().tap();
    await expect(page.getByRole('button', { name: 'Spiel starten' })).toBeVisible();
  });

  test('Spiel beginnt nach dem Start oben', async ({ page }) => {
    await startGame(page);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('Rückkehr-Zusammenfassung und Feedback-Dialog passen auf den Bildschirm', async ({ page }) => {
    await loadSession(page, attackedSession().session, REWOUND_SEEN_MARKER);
    await expect(page.getByRole('region', { name: 'Während du weg warst' })).toBeVisible();
    await expectMobileLayout(page, width, 'Während du weg warst');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-38-weg.png` });
    await page.getByRole('button', { name: 'Feedback', exact: true }).tap();
    const dialog = page.getByRole('dialog', { name: 'Feedback an die Entwickler' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Deine Nachricht').fill('Vom Smartphone');
    await expectMobileLayout(page, width, 'Feedback-Dialog');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-39-feedback.png` });
  });

  test('Direktaufruf und Zurück-Taste halten den offenen Reiter sichtbar', async ({ page }) => {
    await startGame(page);
    // Reiter einer anderen Gruppe direkt aufrufen: Gruppe und Reiter sind offen und sichtbar
    await page.goto(`${SOLO_PATH}#news`);
    // Nach dem Start steht die Seite noch beim Startknopf: nach oben, geprüft wird die Tab-Leiste
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(tab(page, 'Neuigkeiten')).toHaveAttribute('aria-current', 'page');
    await expect(tab(page, 'Neuigkeiten')).toBeInViewport();
    await expect(group(page, 'Info')).toHaveAttribute('aria-pressed', 'true');
    // Wechsel per Adresse in eine andere Gruppe, dann mit der Zurück-Taste zurück
    await page.evaluate(() => (location.hash = '#quadrants'));
    await expect(tab(page, 'Quadranten')).toHaveAttribute('aria-current', 'page');
    await expect(tab(page, 'Neuigkeiten')).toHaveCount(0);
    await page.goBack();
    await expect(tab(page, 'Neuigkeiten')).toHaveAttribute('aria-current', 'page');
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(tab(page, 'Neuigkeiten')).toBeInViewport();
    await expectMobileLayout(page, width, 'Direktaufruf Neuigkeiten');
  });

  test('Neuigkeiten: geänderte Werte passen auf den Bildschirm', async ({ page }) => {
    await startGame(page);
    await page.goto(`${SOLO_PATH}#news/0.89.0`);
    const values = page.locator('[id="news-0.89.0"]').locator('xpath=ancestor::section[1]').locator('.news-values');
    await values.scrollIntoViewIfNeeded();
    await expect(values.locator('.news-value')).toHaveCount(4);
    // „vorher → jetzt“ bleibt beisammen und innerhalb der Liste
    const box = (await values.boundingBox())!;
    for (const change of await values.locator('.news-value-change').all()) {
      const b = (await change.boundingBox())!;
      expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 1);
      expect(b.height).toBeLessThan(30);
    }
    await expectMobileLayout(page, width, 'Neuigkeiten mit geänderten Werten');
    await values.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-news-values.png` });
  });

  test('Kompakter Kopf: Rohstoffe bleiben beim Scrollen oben, der Rest scrollt mit (0.109.1)', async ({ page }) => {
    await startGame(page);
    const tabs = page.locator('.tabs');
    const resources = page.locator('.status-resources');
    await expect(page.locator('.app-head .logo')).toBeHidden();
    // Kopf samt Menü: vorher rund 360 px
    const bottom = await tabs.evaluate((el) => el.getBoundingClientRect().bottom + window.scrollY);
    expect(bottom).toBeLessThan(220);
    // Tick-Knopf zeigt den Tick und schaltet weiter
    const next = page.getByRole('button', { name: /Nächster Tick/ });
    await expect(next.locator('.status-short')).toHaveText(/0 ▸/);
    await next.tap();
    await expect(next.locator('.status-short')).toHaveText(/1 ▸/);

    await openTab(page, 'Hilfe', 'tap');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(tabs).not.toBeInViewport();
    await expect(resources).toBeInViewport();
    expect(Math.abs((await resources.boundingBox())!.y)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-109-kopf-fixiert.png` });

    // Sprungziele landen unter der fixierten Zeile
    await page.goto(`${SOLO_PATH}#help/combat`);
    await expect(page.locator('#help-combat')).toBeInViewport();
    const below = await resources.evaluate((el) => el.getBoundingClientRect().bottom);
    expect(await page.locator('#help-combat').evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(below - 1);
  });

  test('Kommandozentrale anordnen passt auf den Bildschirm (0.91.1)', async ({ page }) => {
    await startGame(page);
    await page.getByRole('button', { name: 'Anordnen' }).tap();
    await expect(page.locator('.overview-slot-controls').first()).toBeVisible();
    await expectMobileLayout(page, width, 'Kommandozentrale anordnen');
    await page.getByRole('button', { name: 'Flottenbewegungen nach oben' }).tap();
    // Ausgeblendetes Panel (0.92.2): Platzhalter passt ebenfalls auf den Bildschirm
    await page.getByRole('button', { name: 'Letzte Ereignisse anzeigen' }).tap();
    await expectMobileLayout(page, width, 'Kommandozentrale mit ausgeblendetem Panel');
    await page.getByRole('button', { name: 'Fertig' }).tap();
    // Leerlauf steht seit Phase 121 sichtbar an dritter Stelle
    await expect(page.locator('.overview-slot').nth(2)).toHaveAttribute('data-panel', 'idle');
    await expect(page.locator('.overview-slot').nth(3)).toHaveAttribute('data-panel', 'fleets');
    await expect(page.locator('.overview-slot[data-panel="recent"]')).toHaveCount(0);
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-kommandozentrale-anordnen.png`);
  });

  test('optionale Panels der Kommandozentrale passen auf den Bildschirm (Phase 120/121)', async ({ page }) => {
    await startGame(page);
    await page.getByRole('button', { name: 'Anordnen' }).tap();
    for (const name of ['Schutz & Bedrohung', 'Ressourcen-Prognose', 'Rangliste', 'Markt', 'Notizen']) await page.getByRole('button', { name: `${name} anzeigen` }).tap();
    await page.getByRole('button', { name: 'Fertig' }).tap();
    const idle = page.locator('.overview-slot[data-panel="idle"]');
    await expect(idle.locator('li[data-warning]').first()).toBeVisible();
    const notes = page.locator('.overview-slot[data-panel="notes"] textarea');
    await expect(notes).toBeVisible();
    // Checkliste aus den Notizen (0.97.1): Haken per Tippen, ein langer Punkt bricht um
    await notes.fill('- [ ] Docks bauen\n- [ ] Eine sehr lange Aufgabe, die auf schmalen Bildschirmen umbrechen muss');
    await notes.blur();
    await page.getByRole('checkbox', { name: 'Docks bauen' }).tap();
    await expect(page.getByRole('checkbox', { name: 'Docks bauen' })).toBeChecked();
    await expectMobileLayout(page, width, 'Kommandozentrale mit optionalen Panels');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-kommandozentrale-optional.png`);
  });

  test('Einstellungen je Panel der Kommandozentrale passen auf den Bildschirm (Phase 122)', async ({ page }) => {
    await startGame(page);
    const recent = page.locator('.overview-slot[data-panel="recent"]');
    await recent.getByRole('button', { name: 'Einstellungen: Letzte Ereignisse' }).tap();
    await expect(recent.locator('.panel-settings')).toBeVisible();
    const idle = page.locator('.overview-slot[data-panel="idle"]');
    await idle.getByRole('button', { name: 'Einstellungen: Leerlauf' }).tap();
    await idle.getByRole('button', { name: 'Kompakte Darstellung' }).tap();
    await expect(idle.locator('.idle-chips li').first()).toBeVisible();
    await expectMobileLayout(page, width, 'Kommandozentrale mit Einstellungen');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-kommandozentrale-einstellungen.png`);
    // Einklappen: nur der Kopf bleibt
    const toggle = recent.getByRole('button', { name: 'Letzte Ereignisse', exact: true });
    await toggle.tap();
    await expect(recent.locator('ul.events')).toHaveCount(0);
    await expectMobileLayout(page, width, 'Kommandozentrale mit eingeklapptem Panel');
  });

  test('Einstellungen von Imperium und Rangliste passen auf den Bildschirm (Phase 123)', async ({ page }) => {
    await startGame(page);
    const empire = page.locator('.overview-slot[data-panel="empire"]');
    await empire.getByRole('button', { name: 'Einstellungen: Imperium' }).tap();
    await empire.locator('.panel-settings').getByRole('button', { name: 'Produktion je Tick anzeigen' }).tap();
    await expect(empire.locator('.panel-settings')).toBeVisible();
    await expectMobileLayout(page, width, 'Kommandozentrale mit Einstellungen des Imperiums');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-kommandozentrale-imperium-einstellungen.png`);
  });

  test('alle Ansichten passen auf den Bildschirm', async ({ page }) => {
    // Lang (jede Ansicht mit Layoutprüfung und Screenshot)
    test.slow();
    // Anfängerschutz vorbei, damit die Galaxie Ziele und ein Angriffsformular zeigt
    await loadSession(page, unprotectedSession());
    await expect(page.getByRole('button', { name: /Nächster Tick/ })).toBeVisible();
    for (const [i, name] of TABS.entries()) {
      await openTab(page, name, 'tap');
      await expect(tab(page, name)).toHaveAttribute('aria-current', 'page');
      await expect(tab(page, name)).toBeInViewport();
      if (name === 'Galaxie') await page.getByRole('button', { name: 'Angriff' }).first().tap();
      await expectMobileLayout(page, width, name);
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-${i + 1}-${name.replace(/\W+/g, '_')}.png`);
    }
  });

  test('Rassen-Stil „Voll“: Ansichten passen bei allen zehn Rassen (Phase 161)', async ({ page }) => {
    await loadSession(page, unprotectedSession());
    await openTab(page, 'Einstellungen', 'tap');
    await page.getByTestId('race-style-setting').getByRole('button', { name: 'Voll' }).tap();
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-race-ui', 'full');
    await expectMobileLayout(page, width, 'Einstellungen, Voll');
    for (const name of ['Kommandozentrale', 'Quadranten', 'Werft & Flotte', 'Galaxie', 'Markt'] as const) {
      await openTab(page, name, 'tap');
      for (const race of RACE_IDS) {
        // Nur das Aussehen wechseln: race-ui.css hängt allein an diesem Attribut
        await html.evaluate((el, id) => { el.dataset.uiRace = id; }, race);
        await expectMobileLayout(page, width, `${name}, ${race}`);
        if (name === 'Kommandozentrale') await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-161-${race}.png`);
      }
    }
  });

  test('Saisonale Effekte (Winter): Ansichten und Grußkarte passen, auch mit Rassen-Stil „Voll“ (Phase 162)', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-24T12:00:00'));
    await loadSession(page, unprotectedSession());
    await openTab(page, 'Einstellungen', 'tap');
    await page.getByTestId('seasonal-effects-setting').getByRole('button', { name: 'An' }).tap();
    await page.getByTestId('race-style-setting').getByRole('button', { name: 'Voll' }).tap();
    await expectMobileLayout(page, width, 'Einstellungen, Winter');
    // Mütze auf dem Planeten im Menü (Phase 164): innerhalb des Knopfs, sonst schnitte „Voll“ sie ab
    const hat = (await page.locator('.nav-hat').getByTestId('santa-hat').boundingBox())!;
    const planet = (await group(page, 'Imperium').boundingBox())!;
    expect(hat.y).toBeGreaterThanOrEqual(planet.y);
    expect(hat.x + hat.width).toBeLessThanOrEqual(planet.x + planet.width);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-164-muetze.png` });
    for (const name of ['Kommandozentrale', 'Quadranten', 'Werft & Flotte', 'Galaxie'] as const) {
      await openTab(page, name, 'tap');
      await expectMobileLayout(page, width, `${name}, Winter`);
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-162-${name.replace(/\W+/g, '_')}.png`);
    }
    await openTab(page, 'Kommandozentrale', 'tap');
    const greeting = page.getByTestId('holiday-greeting');
    await greeting.getByRole('button', { name: 'Danke, schließen' }).tap();
    await expect(greeting).toHaveCount(0);
  });

  test('Saisonale Effekte (Winter): Weihnachtsmann antippen, Pakete landen im Bild und lassen sich auspacken (0.112.5)', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-24T12:00:00') });
    await loadSession(page, unprotectedSession());
    await openTab(page, 'Einstellungen', 'tap');
    await page.getByTestId('seasonal-effects-setting').getByRole('button', { name: 'An' }).tap();
    await page.getByTestId('race-style-setting').getByRole('button', { name: 'Voll' }).tap();
    await openTab(page, 'Kommandozentrale', 'tap');
    await page.clock.fastForward(21_000);
    const santa = page.getByTestId('winter-santa');
    // Warten, bis der Weihnachtsmann ganz im Bild ist
    await expect.poll(async () => (await santa.boundingBox())?.x ?? -1, { timeout: 10_000 }).toBeGreaterThan(5);
    const box = (await santa.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    const gifts = page.getByRole('button', { name: 'Paket auspacken' });
    await expect(gifts).toHaveCount(6);
    await page.waitForTimeout(3500);
    for (const gift of await gifts.all()) {
      const g = (await gift.boundingBox())!;
      expect(g.x, 'Paket nicht links hinaus').toBeGreaterThanOrEqual(-6);
      expect(g.x + g.width, 'Paket nicht rechts hinaus').toBeLessThanOrEqual(width + 6);
    }
    // Das zuletzt gefallene liegt obenauf
    await gifts.last().tap();
    await expect(gifts).toHaveCount(5);
    await expect(page.getByTestId('egg-line')).not.toBeEmpty();
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-162-pakete.png` });
  });

  test('Verstecke: Mütze, Wappen, Festgrafik, Heimatwelt, Abspann und Album passen und reagieren auf Tippen (Phase 169)', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-24T12:00:00') });
    await loadSession(page, unprotectedSession());
    await openTab(page, 'Einstellungen', 'tap');
    await page.getByTestId('seasonal-effects-setting').getByRole('button', { name: 'An' }).tap();
    await page.getByTestId('race-style-setting').getByRole('button', { name: 'Voll' }).tap();
    await openTab(page, 'Kommandozentrale', 'tap');
    const line = page.getByTestId('egg-line');
    await page.getByTestId('hit-gift').first().tap();
    await expect(line).not.toBeEmpty();
    await page.getByTestId('own-crest').tap();
    await expect(page.getByTestId('own-crest')).toHaveAttribute('data-trick', /./);
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-169-zentrale.png` });
    const hat = page.locator('.nav-hat').getByTestId('santa-hat');
    await hat.tap();
    await expect(hat).toHaveAttribute('data-trick', /./);
    await openTab(page, 'Werft & Flotte', 'tap');
    for (let i = 0; i < 3; i++) await page.getByTestId('home-planet').tap();
    await expect(page.getByTestId('egg-find')).toContainText('Heimatwelt');
    await expectMobileLayout(page, width, 'Werft mit Heimatwelt');
    for (let i = 0; i < 7; i++) await page.locator('.legal-version').tap();
    const credits = page.getByTestId('credits');
    await expect(credits).toBeVisible();
    await page.waitForTimeout(6000);
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-169-abspann.png` });
    await credits.getByRole('button', { name: 'Schließen' }).tap();
    await openTab(page, 'Einstellungen', 'tap');
    await settingsTab(page, 'Spiel').tap();
    await expect(page.getByTestId('finds').getByRole('listitem')).toHaveCount(5);
    await expectMobileLayout(page, width, 'Einstellungen → Spiel mit Album');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-169-album.png`);
  });

  test('Einstellungen → Spiel mit Zifferntasten und Chat, Kontrast „Text und Rahmen“ passen (Phase 164)', async ({ page }) => {
    await loadSession(page, unprotectedSession());
    await openTab(page, 'Einstellungen', 'tap');
    await page.getByTestId('contrast-setting').getByRole('button', { name: 'Text und Rahmen' }).tap();
    await expectMobileLayout(page, width, 'Einstellungen, Kontrast');
    await settingsTab(page, 'Spiel').tap();
    await page.getByTestId('chat-scale-setting').getByRole('button', { name: /^130/ }).tap();
    await expectMobileLayout(page, width, 'Einstellungen → Spiel');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-164-spiel.png`);
  });

  test('Darstellungsgröße: 150 % wird auf dem Smartphone zu 125 %, alle Ansichten passen; 80 % ebenso (0.99.0)', async ({ page }) => {
    test.slow();
    await loadSession(page, unprotectedSession());
    await expect(page.getByRole('button', { name: /Nächster Tick/ })).toBeVisible();
    const rootFont = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    await openMenu(page, 'tap');
    await openTab(page, 'Einstellungen', 'tap');
    const setting = page.getByTestId('ui-scale-setting');
    await setting.getByRole('button', { name: /^150/ }).tap();
    await expect(setting.getByRole('button', { name: /^150/ })).toHaveAttribute('aria-pressed', 'true');
    // Obergrenze auf schmalen Bildschirmen: 14 px × 1,25
    expect(await rootFont()).toBe(17.5);
    await expectMobileLayout(page, width, 'Einstellungen bei 150 %');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-99-groesse-150-einstellungen.png`);
    for (const name of TABS) {
      await openTab(page, name, 'tap');
      await expect(tab(page, name)).toHaveAttribute('aria-current', 'page');
      if (name === 'Galaxie') await page.getByRole('button', { name: 'Angriff' }).first().tap();
      await expectMobileLayout(page, width, `${name} bei 150 %`);
    }
    await openTab(page, 'Quadranten', 'tap');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-99-groesse-150-quadranten.png`);

    await openMenu(page, 'tap');
    await openTab(page, 'Einstellungen', 'tap');
    await page.getByTestId('ui-scale-setting').getByRole('button', { name: /^80/ }).tap();
    expect(await rootFont()).toBeCloseTo(11.2);
    await expectMobileLayout(page, width, 'Einstellungen bei 80 %');
    await openTab(page, 'Markt', 'tap');
    await expectMobileLayout(page, width, 'Markt bei 80 %');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-99-groesse-80-markt.png`);
  });
});

test('Spielablauf nur mit Tippen: bauen, Max, Rangliste', async ({ page }) => {
  await startGame(page);

  // Schiffe bauen
  await openTab(page, 'Werft & Flotte', 'tap');
  const fighter = page.getByRole('row', { name: /Patrouillenjäger/ });
  await fighter.getByLabel('Anzahl Patrouillenjäger', { exact: true }).fill('3');
  await fighter.getByRole('button', { name: 'Bauen' }).tap();
  await expect(fighter.locator('td[data-label="Im Bau"]')).toHaveText('3');

  // Quadrant kaufen (kommt bei den Terranern nach 20 − 5 Ticks)
  await openTab(page, 'Quadranten', 'tap');
  await page.locator('.panel', { hasText: 'Quadranten annektieren' }).getByRole('button', { name: 'Annektieren' }).tap();

  // Einrichtung bauen: Karte der Titanium-Mine, Max wählen (nutzt alle Credits), bauen
  const mine = page.getByRole('row', { name: /Titanium-Mine/ });
  await mine.getByRole('button', { name: 'Höchstwert für Anzahl Titanium-Mine' }).tap();
  await expect(mine.getByLabel('Anzahl Titanium-Mine', { exact: true })).not.toHaveValue('1');
  await mine.getByRole('button', { name: 'Bauen' }).tap();
  await expect(mine.locator('td[data-label="Im Bau"]')).not.toHaveText('–');

  // Laufende Aufträge mit Restdauer passen auf den Bildschirm
  const width = page.viewportSize()!.width;
  // Bauten und Quadrantenkäufe in einer Liste (gleiche Restdauer: nach Bezeichnung sortiert)
  const working = page.locator('.in-progress li');
  await expect(working).toHaveCount(2);
  await expect(working.filter({ hasText: /Titanium-Mine noch 15 Tick/ })).toHaveCount(1);
  await expect(working.filter({ hasText: /1 Quadrant\(en\) noch 15 Tick/ })).toHaveCount(1);
  await expectMobileLayout(page, width, 'Im Bau: Quadranten');
  await page.locator('.panel').first().screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-21-im-bau.png` });
  await openTab(page, 'Werft & Flotte', 'tap');
  await expect(page.locator('.in-progress li')).toHaveText([/Patrouillenjäger noch \d+ Tick/]);
  await expectMobileLayout(page, width, 'Im Bau: Werft');
  // Phase 111: Abbrechen mit Rückfrage passt auf den Bildschirm
  await page.getByRole('button', { name: /Patrouillenjäger abbrechen$/ }).tap();
  await expect(page.locator('.in-progress').getByRole('alert')).toContainText('Erstattet werden');
  await expectMobileLayout(page, width, 'Im Bau: Abbrechen-Rückfrage');
  await page.locator('.panel', { has: page.locator('.in-progress') }).screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-111-abbrechen.png` });
  await page.getByRole('button', { name: 'Endgültig abbrechen' }).tap();
  await expect(page.getByText('Keine Schiffe im Bau.')).toBeVisible();

  // Rangliste: eigene Karte hervorgehoben
  await openTab(page, 'Rangliste', 'tap');
  await expect(page.locator('tbody tr[aria-current="true"]')).toContainText('Du');
  await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-20-rangliste.png`, fullPage: true });
});

// Phase 141: die neuen Sprachen sind oft länger als Deutsch und Englisch; alle Einzelspiel-Reiter müssen trotzdem passen
const NEW_LANGUAGES = ['fr', 'es', 'pl', 'pt', 'tr', 'ru'] as const;
const LOCAL_TABS = ['overview', 'quadrants', 'shipyard', 'research', 'queue', 'market', 'galaxy', 'calculator', 'ranking', 'achievements', 'reports', 'help', 'news', 'settings', 'settings/notifications', 'settings/game', 'settings/app'] as const;

forEachWidth((width) => {
  for (const lang of NEW_LANGUAGES) {
    test(`Sprache ${lang}: alle Reiter passen auf den Bildschirm (Phase 141)`, async ({ page }) => {
      await startGame(page);
      await page.evaluate(([key, language]) => {
        const settings = JSON.parse(localStorage.getItem(key!) ?? '{}') as Record<string, unknown>;
        localStorage.setItem(key!, JSON.stringify({ ...settings, language }));
      }, [SETTINGS_KEY, lang]);
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      for (const id of LOCAL_TABS) {
        await page.goto(`${SOLO_PATH}#${id}`);
        await expect(page.locator('main')).toBeVisible();
        await expectMobileLayout(page, width, `${lang} #${id}`);
      }
      await page.goto(`${SOLO_PATH}#overview`);
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-141-${lang}.png`);
    });
  }
});
