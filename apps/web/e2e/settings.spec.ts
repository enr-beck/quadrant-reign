import { RACE_IDS } from '@quadrant-reign/game-core';
import { SETTINGS_KEY } from '../src/settings';
import { SOLO_PATH } from './paths';
import { expect, test } from './test';
import type { Page } from '@playwright/test';
import { loadSession, unprotectedSession } from './fixtures';
import { openMenu, openTab, settingsTab, resetStorage, startLocalGame } from './nav';

const stat = (page: Page, label: string) =>
  page.locator('.stat').filter({ has: page.locator('.label', { hasText: new RegExp('^' + label + '$') }) }).locator('.value');

test.describe('Browsersprache beim ersten Start', () => {
  test.use({ locale: 'en-US' });

  test('englischer Browser startet auf Englisch', async ({ page }) => {
    await resetStorage(page);
    await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible();
    await expect(page.getByLabel('Language')).toHaveValue('en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});

test('Sprache umschalten: Texte und Zahlenformat wechseln sofort und bleiben nach Reload', async ({ page }) => {
  await resetStorage(page);
  await expect(page.getByLabel('Sprache', { exact: true })).toHaveValue('de');
  await startLocalGame(page, { reset: false });
  await expect(stat(page, 'Credits')).toHaveText('50.000');
  await expect(page.getByRole('button', { name: 'Kommandozentrale' })).toBeVisible();

  await openMenu(page);
  await page.getByLabel('Sprache', { exact: true }).selectOption('en');
  await expect(page.getByRole('button', { name: 'Command Center' })).toBeVisible();
  await expect(stat(page, 'Credits')).toHaveText('50,000');
  await expect(page.getByRole('button', { name: /Next tick/ })).toBeVisible();

  // Ansichten mit Kerndaten: Namen kommen jetzt aus dem englischen Wörterbuch
  await page.getByRole('button', { name: 'Shipyard & Fleet', exact: true }).click();
  await expect(page.getByRole('row', { name: /Patrol Fighter/ })).toBeVisible();
  await page.getByRole('button', { name: 'Research', exact: true }).click();
  await expect(page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Weapons Technology', exact: true }) })).toContainText('+4% attack per level');
  await page.screenshot({ path: 'e2e-screenshots/50-englisch-forschung.png', fullPage: true });

  await page.reload();
  await expect(page.getByRole('button', { name: 'Command Center' })).toBeVisible();
  await openMenu(page);
  await expect(page.getByLabel('Language')).toHaveValue('en');

  await page.getByLabel('Language').selectOption('de');
  await expect(page.getByRole('button', { name: 'Kommandozentrale' })).toBeVisible();
});

test('Nur die gewählte Sprache wird geladen, die Neuigkeiten erst mit ihrem Reiter', async ({ page }) => {
  await resetStorage(page);
  // Nach dem Zurücksetzen frisch laden und alle Anfragen mitschreiben (Dev-Server: Quelldateien, Build: Bündel)
  const requested: string[] = [];
  page.on('request', (request) => requested.push(new URL(request.url()).pathname));
  const english = (path: string) => /\/i18n\/en(\.ts|\/)|\/assets\/en-/.test(path);
  const newsEntries = (path: string) => path.includes('newsEntries');
  await page.reload();
  await startLocalGame(page, { reset: false });
  expect(requested.filter(english)).toEqual([]);
  expect(requested.filter(newsEntries)).toEqual([]);

  await openTab(page, 'Neuigkeiten');
  await expect(page.locator('.news-entry').first()).toContainText('aktuell');
  expect(requested.filter(newsEntries).length).toBeGreaterThan(0);
  expect(requested.filter(english)).toEqual([]);

  // Sprachwechsel lädt Englisch nach, auch die englischen Neuigkeiten
  await openMenu(page);
  await page.getByLabel('Sprache', { exact: true }).selectOption('en');
  await expect(page.locator('.news-entry').first()).toContainText('current');
  expect(requested.filter(english).length).toBeGreaterThan(0);
});

test('Theme umschalten: Farben wechseln sofort und bleiben nach Reload', async ({ page }) => {
  await resetStorage(page);
  const background = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'blue');
  expect(await background()).toBe('#0d1a28');

  // Auswahl nach Helligkeit gruppiert
  await expect(page.getByLabel('Theme').locator('optgroup')).toHaveCount(2);
  await expect(page.getByLabel('Theme').locator('optgroup[label="Hell"] option')).toHaveText(['Labor Grau', 'Wüste Sand', 'Polar Violett', 'Biosphäre Grün']);

  await page.getByLabel('Theme').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await background()).toBe('#e9ebea');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByLabel('Theme')).toHaveValue('light');
});

test('Startbildschirm: Weltraum-Grafik dekorativ und in jedem Theme mit dessen Farben', async ({ page }) => {
  await resetStorage(page);
  const hero = page.getByTestId('start-hero');
  await expect(hero).toBeVisible();
  // rein dekorativ: für Screenreader verborgen, ohne Text
  await expect(hero).toHaveAttribute('aria-hidden', 'true');
  expect(await hero.textContent()).toBe('');
  const colors = () =>
    page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      const probe = (color: string) => {
        const el = document.createElement('div');
        el.style.color = color;
        document.body.append(el);
        const value = getComputedStyle(el).color;
        el.remove();
        return value;
      };
      return {
        star: getComputedStyle(document.querySelector('.start-hero-star')!).fill,
        skyStar: probe(root.getPropertyValue('--sky-star').trim()),
        planet: getComputedStyle(document.querySelector('.start-hero-planet-light')!).stopColor,
        accent: probe(root.getPropertyValue('--accent').trim()),
      };
    });
  const themes = await page.getByLabel('Theme').locator('option').evaluateAll((options) => options.map((o) => (o as HTMLOptionElement).value));
  expect(themes.length).toBeGreaterThan(1);
  for (const theme of themes) {
    await page.getByLabel('Theme').selectOption(theme);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const c = await colors();
    expect(c.star, theme).toBe(c.skyStar);
    expect(c.planet, theme).toBe(c.accent);
    await page.screenshot({ path: `e2e-screenshots/start-hero-${theme}.png` });
  }
});

test('Rassenwahl: Schrift auf den farbigen Karten ist in jedem Theme lesbar (Phase 176)', async ({ page }) => {
  await resetStorage(page);
  const themes = await page.getByLabel('Theme').locator('option').evaluateAll((options) => options.map((o) => (o as HTMLOptionElement).value));
  for (const theme of themes) {
    await page.getByLabel('Theme').selectOption(theme);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    // Schwächster Kontrast aller Texte einer Karte zu beiden Enden ihres Verlaufs; die Zeichenfläche rechnet color-mix in RGB um
    const weakest = await page.evaluate(() => {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const luminance = (color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const results: { text: string; ratio: number }[] = [];
      for (const card of document.querySelectorAll('fieldset.races label.race')) {
        const stops = getComputedStyle(card).backgroundImage.match(/(?:oklab|color|rgba?)\([^)]*\)/g) ?? [];
        if (stops.length !== 2) throw new Error(`Verlauf der Karte: ${getComputedStyle(card).backgroundImage}`);
        for (const el of card.querySelectorAll('strong, em, li'))
          for (const stop of stops) {
            const [a, b] = [luminance(getComputedStyle(el).color), luminance(stop)];
            results.push({ text: el.textContent!, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) });
          }
      }
      return results.sort((a, b) => a.ratio - b.ratio)[0]!;
    });
    expect(weakest.ratio, `${theme}: ${weakest.text}`).toBeGreaterThanOrEqual(4.5);
  }
});

test('Köpfe der Panels: Überschrift und Nebentext sind in jedem Theme mit jeder Rasse lesbar (Phase 176)', async ({ page }) => {
  await resetStorage(page);
  const themes = await page.getByLabel('Theme').locator('option').evaluateAll((options) => options.map((o) => (o as HTMLOptionElement).value));
  await startLocalGame(page);
  for (const theme of themes) {
    await page.evaluate(([key, value]) => localStorage.setItem(key!, JSON.stringify({ ...JSON.parse(localStorage.getItem(key!) ?? '{}'), theme: value })), [SETTINGS_KEY, theme] as const);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.locator('.panel > .panel-head').first()).toBeVisible();
    const weakest = await page.evaluate((races) => {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const luminance = (color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const head = document.querySelector('.panel > .panel-head')!;
      const aside = head.appendChild(document.createElement('span'));
      aside.style.color = 'var(--dim)';
      const results: { race: string; ratio: number }[] = [];
      for (const race of races) {
        document.documentElement.dataset.uiRace = race;
        const stops = getComputedStyle(head).backgroundImage.match(/(?:oklab|color|rgba?)\([^)]*\)/g) ?? [];
        if (stops.length !== 2) throw new Error(`Verlauf des Kopfs: ${getComputedStyle(head).backgroundImage}`);
        for (const el of [head.querySelector('h2')!, aside])
          for (const stop of stops) {
            const [a, b] = [luminance(getComputedStyle(el).color), luminance(stop)];
            results.push({ race, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) });
          }
      }
      return results.sort((a, b) => a.ratio - b.ratio)[0]!;
    }, RACE_IDS);
    expect(weakest.ratio, `${theme}: ${weakest.race}`).toBeGreaterThanOrEqual(4.5);
  }
});

test('Startszene reicht über die ganze Fensterbreite, ohne seitliches Scrollen (Phase 176)', async ({ page }) => {
  for (const width of [1920, 1100, 800]) {
    await page.setViewportSize({ width, height: 900 });
    await resetStorage(page);
    const box = (await page.getByTestId('start-hero').boundingBox())!;
    const sizes = await page.evaluate(() => ({ client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
    expect(box.x, `${width} px`).toBe(0);
    expect(box.y, `${width} px`).toBe(0);
    expect(box.width, `${width} px`).toBe(sizes.client);
    expect(sizes.scroll, `${width} px`).toBe(sizes.client);
  }
});

test('Installierbare App: Manifest, Symbole und Leistenfarbe passend zum Theme', async ({ page, request }) => {
  await resetStorage(page);
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = (await (await request.get(new URL(href!, page.url()).href)).json()) as { name: string; icons: { src: string }[] };
  expect(manifest.name).toBe('Quadrant Reign');
  for (const icon of manifest.icons) {
    const res = await request.get(new URL(icon.src, new URL(href!, page.url())).href);
    expect(res.ok(), icon.src).toBe(true);
  }
  const themeColor = page.locator('meta[name="theme-color"]');
  await expect(themeColor).toHaveAttribute('content', '#1b4363');
  await page.getByLabel('Theme').selectOption('light');
  await expect(themeColor).not.toHaveAttribute('content', '#1b4363');
});

test('Manifest folgt der Sprache, mit Shortcuts in die Reiter', async ({ page, request }) => {
  await resetStorage(page);
  const link = page.locator('link[rel="manifest"]');
  const shortcuts = async () => {
    const href = await link.getAttribute('href');
    const res = await request.get(new URL(href!, page.url()).href);
    expect(res.ok()).toBe(true);
    return ((await res.json()) as { shortcuts: { name: string; url: string }[] }).shortcuts;
  };
  await expect(link).toHaveAttribute('href', './manifest.de.webmanifest');
  expect(await shortcuts()).toEqual([
    expect.objectContaining({ name: 'Kommandozentrale', url: '/#overview' }),
    expect.objectContaining({ name: 'Werft & Flotte', url: '/#shipyard' }),
    expect.objectContaining({ name: 'Galaxie', url: '/#galaxy' }),
    expect.objectContaining({ name: 'Berichte', url: '/#reports' }),
  ]);
  await page.getByLabel('Sprache', { exact: true }).selectOption('en');
  await expect(link).toHaveAttribute('href', './manifest.en.webmanifest');
  expect((await shortcuts()).map((s) => s.name)).toEqual(['Command Center', 'Shipyard & Fleet', 'Galaxy', 'Reports']);
});

test('App installieren: eigener Knopf, sobald der Browser es anbietet', async ({ page }) => {
  await resetStorage(page);
  await startLocalGame(page, { reset: false });
  await openMenu(page);
  await openTab(page, 'Einstellungen');
  await settingsTab(page, 'App').click();
  const app = page.locator('.install-panel');
  await expect(app).toContainText('über sein Menü');
  // Chromium meldet die Installierbarkeit per beforeinstallprompt; hier nachgebildet
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt') as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
    event.prompt = async () => {
      (window as unknown as { prompted: boolean }).prompted = true;
    };
    event.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(event);
  });
  await app.getByRole('button', { name: 'App installieren' }).click();
  expect(await page.evaluate(() => (window as unknown as { prompted?: boolean }).prompted)).toBe(true);
  await expect(app.getByRole('button', { name: 'App installieren' })).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await expect(app).toContainText('du findest Quadrant Reign jetzt bei deinen Apps');
  await app.screenshot({ path: 'e2e-screenshots/69-einstellungen-app.png' });
});

test('Einstellungen in Unterseiten: Reiterleiste, eigene Adressen, Zurück-Taste, Sprache und Theme (Phase 163)', async ({ page }) => {
  await startLocalGame(page);
  await openTab(page, 'Einstellungen');
  await expect(settingsTab(page, 'Darstellung')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByTestId('share-spy-setting')).toHaveCount(0);
  await page.screenshot({ path: 'e2e-screenshots/163-darstellung.png', fullPage: true });

  await settingsTab(page, 'Benachrichtigungen').click();
  await expect(page).toHaveURL(/#settings\/notifications$/);
  await expect(page.getByRole('heading', { name: 'Benachrichtigungen' })).toBeVisible();
  await expect(page.getByTestId('ui-scale-setting')).toHaveCount(0);
  await settingsTab(page, 'Spiel').click();
  await expect(page).toHaveURL(/#settings\/game$/);
  const share = page.getByTestId('share-spy-setting');
  await share.getByRole('button', { name: 'Aus' }).click();
  await page.screenshot({ path: 'e2e-screenshots/163-spiel.png', fullPage: true });
  // Unterseite und Wert überstehen das Neuladen
  await page.reload();
  await expect(share.getByRole('button', { name: 'Aus' })).toHaveAttribute('aria-pressed', 'true');
  await page.goBack();
  await expect(settingsTab(page, 'Benachrichtigungen')).toHaveAttribute('aria-current', 'page');
  await page.goBack();
  await expect(page).toHaveURL(/#settings$/);
  await expect(settingsTab(page, 'Darstellung')).toHaveAttribute('aria-current', 'page');
  // Unbekannte Unterseite: erste Seite
  await page.goto(`${SOLO_PATH}#settings/gibtsnicht`);
  await expect(settingsTab(page, 'Darstellung')).toHaveAttribute('aria-current', 'page');

  await page.getByTestId('theme-setting').getByRole('combobox').selectOption('amber');
  await page.getByTestId('language-setting').getByRole('combobox').selectOption('en');
  await expect(page.getByRole('navigation', { name: 'Settings sections' })).toContainText('Notifications');
  // Das Menü zeigt dieselbe Auswahl
  await openMenu(page);
  await expect(page.locator('.settings-menu select').nth(0)).toHaveValue('en');
  await expect(page.locator('.settings-menu select').nth(1)).toHaveValue('amber');
});

test('Rassen-Stil: Dezent ist voreingestellt, Voll formt Panels und Knöpfe um, Aus schaltet alles ab (Phase 161)', async ({ page }) => {
  await resetStorage(page);
  const html = page.locator('html');
  // Startbildschirm: ohne Spiel kein Rassen-Stil
  await expect(html).not.toHaveAttribute('data-ui-race');
  await startLocalGame(page, { race: 'Drakoniden', reset: false });
  await expect(html).toHaveAttribute('data-ui-race', 'drakonid');
  await expect(html).toHaveAttribute('data-race-ui', 'soft');
  await expect(page.getByTestId('race-mark')).toBeVisible();
  const clip = () => page.locator('.panel').first().evaluate((el) => getComputedStyle(el).clipPath);
  expect(await clip()).toBe('none');

  await openTab(page, 'Einstellungen');
  const setting = page.getByTestId('race-style-setting');
  await expect(setting.getByRole('button', { name: 'Dezent' })).toHaveAttribute('aria-pressed', 'true');
  await setting.getByRole('button', { name: 'Voll' }).click();
  await expect(html).toHaveAttribute('data-race-ui', 'full');
  expect(await clip()).toContain('polygon');
  await page.screenshot({ path: 'e2e-screenshots/161-rassenstil-einstellungen.png', fullPage: true });
  await page.reload();
  await expect(html).toHaveAttribute('data-race-ui', 'full');

  await setting.getByRole('button', { name: 'Aus' }).click();
  await expect(html).not.toHaveAttribute('data-race-ui');
  await expect(html).not.toHaveAttribute('data-ui-race');
  await expect(page.getByTestId('race-mark')).toHaveCount(0);
  expect(await clip()).toBe('none');
});

test('Saisonale Effekte (Winter): Schmuck und Grüße nach Datum, einzeln schließbar, in den Einstellungen abschaltbar (Phase 162)', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-24T12:00:00') });
  await resetStorage(page);
  await startLocalGame(page, { name: 'Nordlicht', race: 'Drakoniden', reset: false });
  const html = page.locator('html');
  // Browser-Tests starten ohne die Effekte (VITE_SEASONAL_EFFECTS), damit andere Tests nicht vom Datum abhängen
  await expect(html).not.toHaveAttribute('data-winter');
  await openTab(page, 'Einstellungen');
  const setting = page.getByTestId('seasonal-effects-setting');
  await setting.getByRole('button', { name: 'An' }).click();
  await expect(html).toHaveAttribute('data-winter', 'snow festive');
  await expect(page.getByTestId('winter-snow')).toBeAttached();
  await expect(page.getByTestId('winter-lights')).toBeAttached();
  await expect(page.getByTestId('race-mark').getByTestId('santa-hat')).toBeVisible();
  const greeting = page.getByTestId('holiday-greeting');
  await expect(greeting).toHaveCount(0);

  await openTab(page, 'Kommandozentrale');
  await expect(greeting.getByRole('heading', { name: 'Frohe Weihnachten, Nordlicht!' })).toBeVisible();
  await page.clock.fastForward(21_000);
  const sleigh = page.getByTestId('winter-sleigh');
  await expect(sleigh).toBeVisible();
  // Nur Weihnachtsmann und Sack nehmen Klicks an und werfen Pakete ab, der übrige Schlitten nicht
  await expect(sleigh).toHaveCSS('pointer-events', 'none');
  await page.waitForTimeout(3000);
  const santa = (await page.getByTestId('winter-santa').boundingBox())!;
  await page.mouse.click(santa.x + santa.width / 2, santa.y + santa.height / 2);
  const gifts = page.getByRole('button', { name: 'Paket auspacken' });
  await expect(gifts).toHaveCount(6);
  // Sie bleiben unten liegen; jedes zeigt beim Auspacken einen anderen Spruch
  await page.waitForTimeout(3500);
  await gifts.last().click();
  await expect(gifts).toHaveCount(5);
  const surprise = page.getByTestId('egg-line');
  const line = await surprise.textContent();
  expect(line).toBeTruthy();
  await page.screenshot({ path: 'e2e-screenshots/162-pakete.png' });
  await gifts.first().focus();
  await page.keyboard.press('Enter');
  await expect(gifts).toHaveCount(4);
  await expect(surprise).not.toHaveText(line!);
  // Spruch und vergessene Pakete verschwinden von selbst
  await page.clock.fastForward(26_000);
  await expect(surprise).toBeEmpty();
  await expect(gifts).toHaveCount(0);
  await greeting.getByRole('button', { name: 'Danke, schließen' }).click();
  await expect(greeting).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('winter-lights')).toBeAttached();
  await expect(greeting).toHaveCount(0);

  // Über den Tageswechsel offen gelassen: Die Seite merkt das neue Datum selbst
  await page.clock.setSystemTime(new Date('2026-12-31T20:00:00'));
  await page.clock.fastForward(61_000);
  await expect(greeting.getByRole('heading', { name: 'Frohes neues Jahr, Nordlicht!' })).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/162-neujahr.png' });
  await page.clock.setSystemTime(new Date('2027-01-20T12:00:00'));
  await page.clock.fastForward(61_000);
  await expect(html).toHaveAttribute('data-winter', 'snow');
  await expect(greeting).toHaveCount(0);
  await expect(page.getByTestId('winter-lights')).toHaveCount(0);

  await openTab(page, 'Einstellungen');
  await setting.getByRole('button', { name: 'Aus' }).click();
  await expect(html).not.toHaveAttribute('data-winter');
  await expect(page.getByTestId('winter-snow')).toHaveCount(0);
});

test('Saisonale Effekte (Winter): bei reduzierter Bewegung weder Flocken noch Schlitten (Phase 162)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-12-24T12:00:00') });
  await loadSession(page, unprotectedSession());
  await openTab(page, 'Einstellungen');
  await page.getByTestId('seasonal-effects-setting').getByRole('button', { name: 'An' }).click();
  await page.clock.fastForward(21_000);
  await expect(page.getByTestId('winter-lights')).toBeAttached();
  await expect(page.getByTestId('winter-snow')).toHaveCount(0);
  await expect(page.getByTestId('winter-sleigh')).toHaveCount(0);
});

test('Zifferntasten öffnen die Reiter, nicht beim Schreiben, abschaltbar (Phase 164)', async ({ page }) => {
  await loadSession(page, unprotectedSession());
  const view = (name: string) => page.locator(`.view[data-view="${name}"]`);
  await expect(view('Kommandozentrale')).toBeVisible();
  await page.keyboard.press('2');
  await expect(view('Quadranten')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Quadranten', exact: true })).toHaveAttribute('title', 'Taste 2');
  await page.keyboard.press('7');
  await expect(view('Kampfrechner')).toBeVisible();
  // In einem Feld gehören Ziffern dem Feld
  await page.locator('.view input[type="number"], .view input[inputmode="numeric"], .view input[type="text"]').first().focus();
  await page.keyboard.press('3');
  await expect(view('Kampfrechner')).toBeVisible();
  // Im Dialog ebenso nicht
  await page.getByRole('button', { name: 'Feedback' }).click();
  await page.getByRole('dialog').getByRole('button').first().focus();
  await page.keyboard.press('1');
  await expect(view('Kampfrechner')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('0');
  await expect(view('Rangliste')).toBeVisible();

  await openTab(page, 'Einstellungen');
  await settingsTab(page, 'Spiel').click();
  const setting = page.getByTestId('tab-keys-setting');
  await expect(setting).toContainText('1 Kommandozentrale · 2 Quadranten');
  await page.screenshot({ path: 'e2e-screenshots/164-einstellungen-spiel.png', fullPage: true });
  await setting.getByRole('button', { name: 'Aus' }).click();
  await page.keyboard.press('2');
  await expect(view('Einstellungen')).toBeVisible();
});

test('Kontrast: Schrift und Rahmen in jedem Theme stärker, bleibt nach dem Neuladen (Phase 164)', async ({ page }) => {
  await loadSession(page, unprotectedSession());
  await openTab(page, 'Einstellungen');
  const color = (name: string) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);
  const [dim, line] = [await color('--dim'), await color('--line')];
  const setting = page.getByTestId('contrast-setting');
  await setting.getByRole('button', { name: 'Text', exact: true }).click();
  await expect.poll(() => color('--text')).toBe('#ffffff');
  expect(await color('--dim')).not.toBe(dim);
  expect(await color('--line')).toBe(line);
  await setting.getByRole('button', { name: 'Text und Rahmen' }).click();
  await expect.poll(() => color('--line')).not.toBe(line);
  await page.reload();
  await expect(setting.getByRole('button', { name: 'Text und Rahmen' })).toHaveAttribute('aria-pressed', 'true');
  for (const theme of ['blue', 'imperial', 'light', 'sand', 'nebula']) {
    await openTab(page, 'Einstellungen');
    await page.getByTestId('theme-setting').getByRole('combobox').selectOption(theme);
    await openTab(page, 'Kommandozentrale');
    await page.screenshot({ path: `e2e-screenshots/164-kontrast-${theme}.png` });
  }
});

test('Sichtprüfung: alle Themes auf Startbildschirm, Kommandozentrale und Galaxie', async ({ page }) => {
  test.slow(); // dreißig ganzseitige Aufnahmen: unter Last über 30 s
  // Anfängerschutz vorbei (mit Ereignissen der ersten Ticks), damit die Galaxie erreichbare Ziele mit Angriffsformular zeigt
  await loadSession(page, unprotectedSession());
  // etwas Spielgeschehen für Aufträge
  await openTab(page, 'Quadranten');
  await page.getByRole('row', { name: /Weltraumhafen/ }).getByRole('button', { name: 'Bauen' }).click();

  for (const theme of ['blue', 'terminal', 'imperial', 'light', 'sand', 'arctic', 'biosphere', 'nebula', 'amber', 'contrast']) {
    await openMenu(page);
    await page.getByLabel('Theme').selectOption(theme);
    await openTab(page, 'Kommandozentrale');
    await page.screenshot({ path: `e2e-screenshots/60-${theme}-uebersicht.png`, fullPage: true });
    await openTab(page, 'Galaxie');
    await page.getByRole('button', { name: 'Angriff' }).first().click();
    await page.screenshot({ path: `e2e-screenshots/61-${theme}-galaxie.png`, fullPage: true });
  }
  page.once('dialog', (d) => void d.accept());
  await openMenu(page);
  await page.getByRole('button', { name: 'Neues Spiel' }).click();
  for (const theme of ['blue', 'terminal', 'imperial', 'light', 'sand', 'arctic', 'biosphere', 'nebula', 'amber', 'contrast']) {
    await page.getByLabel('Theme').selectOption(theme);
    await page.screenshot({ path: `e2e-screenshots/62-${theme}-start.png`, fullPage: true });
  }
});
