import { expect, test } from './test';
import type { Page } from '@playwright/test';
import { SPY_TRAVEL_TICKS } from '@quadrant-reign/game-core';
import { E2E_PASSWORD, registerOnline } from './online-helpers';
import { attackedSession, basicReconSession, broodSession, cloakedAttackSession, fleetAndSpiesSession, fleetArrivingSession, fleetSession, hangarSession, loadSession, lostAttackSession, missionSession, overCapacitySession, UNSEEN_HOSTILE_MARKER, marketSession, reconSession, refinerySession, repelledSpySession, researchSlotsSession, researchTreeSession, REWOUND_SEEN_MARKER, siegeSession, specialShipSession, unprotectedSession } from './fixtures';
import { adminSection, empireTab, group, nextTick, openMenu, openTab, resetStorage, startLocalGame, tab } from './nav';

/**
 * Smartphone-Ansicht (Projekt „mobile“ in playwright.config.ts: Chromium mit Pixel-7-Profil, Touch).
 * Geprüft wird je Ansicht und Bildschirmbreite:
 *  - die Seite ist nicht breiter als der Bildschirm (mobiles Chromium vergrößert sonst den Viewport,
 *    daher Vergleich mit der eingestellten Breite statt mit innerWidth),
 *  - kein Bereich muss seitlich gescrollt werden (außer der Tab-Leiste, die dafür gedacht ist),
 *  - alle sichtbaren Bedienelemente sind mindestens MIN_TAP_PX hoch.
 * Dazu Screenshots für die Sichtprüfung und ein Spielablauf nur mit Tippen.
 */

/** Breiten je Engine: Android (Chromium) Pixel 7 / kleine Geräte, iPhone (WebKit) 13–15 / SE */
const WIDTHS = { chromium: [412, 360], webkit: [390, 375] } as const;
/** Kleinere Schrift in Eingabefeldern lässt iOS-Safari beim Antippen hineinzoomen */
const MIN_INPUT_FONT_PX = 16;
const MIN_TAP_PX = 40;
const TABS = ['Kommandozentrale', 'Quadranten', 'Werft & Flotte', 'Forschung', 'Markt', 'Galaxie', 'Kampfrechner', 'Rangliste', 'Berichte', 'Hilfe', 'Neuigkeiten'] as const;


const startGame = (page: Page) => startLocalGame(page, { how: 'tap' });

interface LayoutReport {
  innerWidth: number;
  pageWidth: number;
  scrollers: string[];
  overflowing: string[];
  smallTargets: string[];
  zoomingInputs: string[];
  nativeSelects: string[];
  /** Elemente, die rechts über die eingestellte Breite hinausragen (nennt den Schuldigen, wenn pageWidth zu groß ist) */
  beyondEdge: string[];
}

async function layoutReport(page: Page, width: number): Promise<LayoutReport> {
  return page.evaluate(([minTap, minFont, edge]) => {
    const describe = (el: Element) =>
      `${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).replace(/\s+/g, '.') : ''} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}"`;
    const scrollers: string[] = [];
    const smallTargets: string[] = [];
    const overflowing: string[] = [];
    const zoomingInputs: string[] = [];
    const nativeSelects: string[] = [];
    const beyondEdge: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      // Innerhalb einer seitlich scrollenden Leiste (Tab-Leiste) ist das gewollt
      if (box.width > 0 && box.right + window.scrollX > edge + 0.5 && !el.closest('.tab-list')) {
        beyondEdge.push(`${describe(el)} ${Math.round(box.left)}–${Math.round(box.right)}`);
      }
      if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1 && !el.classList.contains('tab-list')) {
        scrollers.push(`${describe(el)} ${el.scrollWidth}>${el.clientWidth}`);
      }
      // Inhalt, der über seinen Kasten hinausragt und Nachbarn überdeckt (z. B. Statuswerte)
      if (el.matches('.stat, .stat > *, td, th, button') && el.scrollWidth > el.clientWidth + 1) {
        overflowing.push(`${describe(el)} ${el.scrollWidth}>${el.clientWidth}`);
      }
      if (el.matches('select, input, textarea') && parseFloat(style.fontSize) < minFont) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && style.opacity !== '0') zoomingInputs.push(`${describe(el)} ${style.fontSize}`);
      }
      // Ohne appearance: none zeichnet Safari Auswahlfelder im eigenen (grauen) Stil statt im Theme
      if (el.matches('select') && style.appearance !== 'none' && style.getPropertyValue('-webkit-appearance') !== 'none') {
        nativeSelects.push(describe(el));
      }
      if (el.matches('button, select, input') && style.opacity !== '0' && !el.closest('.sr-only')) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && r.height < minTap) smallTargets.push(`${describe(el)} ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    }
    return {
      innerWidth: window.innerWidth,
      pageWidth: document.documentElement.scrollWidth,
      scrollers: scrollers.slice(0, 5),
      overflowing: overflowing.slice(0, 5),
      smallTargets: smallTargets.slice(0, 5),
      zoomingInputs: zoomingInputs.slice(0, 5),
      nativeSelects: nativeSelects.slice(0, 5),
      beyondEdge: beyondEdge.slice(-5),
    };
  }, [MIN_TAP_PX, MIN_INPUT_FONT_PX, width] as const);
}

/** Browser-Grenze für Screenshots in Gerätepixeln */
const MAX_SCREENSHOT_PX = 32_767;

/**
 * Ganzseitiger Screenshot, solange er in die Grenze der Browser passt, sonst nur der sichtbare Ausschnitt.
 * Lange Ansichten (z. B. Forschung als Karten auf dem iPhone mit dreifacher Pixeldichte) brächen sonst ab;
 * das Layout prüft expectMobileLayout ohnehin über die ganze Seite.
 */
async function screenshot(page: Page, path: string) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight * window.devicePixelRatio);
  await page.screenshot({ path, fullPage: height < MAX_SCREENSHOT_PX });
}

/**
 * Wartet, bis das Layout steht (bis 5 s): Diagramme starten mit einer Standardbreite und messen sich erst nach
 * dem ersten Zeichnen (ResizeObserver). Bleibt ein Fehler, meldet der Test den letzten Bericht.
 */
async function expectMobileLayout(page: Page, width: number, where: string) {
  await expect(async () => {
    const report = await layoutReport(page, width);
    expect(report, where).toEqual({ innerWidth: width, pageWidth: width, scrollers: [], overflowing: [], smallTargets: [], zoomingInputs: [], nativeSelects: [], beyondEdge: [] });
  }).toPass({ timeout: 5_000 });
}

// Die Tests sind unabhängig (eigene Seite, eigene Online-Namen): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker, und die Smartphone-Jobs in CI wären die langsamsten.
test.describe.configure({ mode: 'parallel' });

for (const width of [...WIDTHS.chromium, ...WIDTHS.webkit]) {
  test.describe(`Smartphone ${width} px`, () => {
    test.use({ viewport: { width, height: 800 } });
    test.skip(({ browserName }) => !(WIDTHS[browserName as keyof typeof WIDTHS] as readonly number[] | undefined)?.includes(width), 'andere Engine');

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
      const stat = page.locator('.statusbar .stat').nth(1);
      const [label, value] = await Promise.all([stat.locator('.label').boundingBox(), stat.locator('.value').boundingBox()]);
      expect(label!.x + label!.width).toBeLessThanOrEqual(value!.x);
      await expectMobileLayout(page, width, 'Icons in Statusleiste und Menü');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-63-icons.png` });
    });

    test('Berichte mit Ereignis-Icons und Icon-Filtern passen auf den Bildschirm (0.63.4)', async ({ page }) => {
      await loadSession(page, attackedSession().session);
      await openTab(page, 'Berichte', 'tap');
      // Filter stehen als Icons in einer Zeile neben „Alle“
      const names = ['Alle', 'Kampf', 'Spionage', 'Wirtschaft'];
      const tops = await Promise.all(names.map(async (name) => (await page.getByRole('button', { name, exact: true }).boundingBox())!.y));
      expect(new Set(tops.map((y) => Math.round(y))).size, tops.join(', ')).toBe(1);
      await expect(page.locator('ul.events > li .event-icons').first()).toBeVisible();
      await expectMobileLayout(page, width, 'Berichte mit Icons');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-63-icons-berichte.png` });
    });

    test('Galaxie mit Racherecht passt auf den Bildschirm', async ({ page }) => {
      await loadSession(page, attackedSession().session);
      await openTab(page, 'Galaxie', 'tap');
      await expect(page.locator('.tag.revenge')).toBeVisible();
      await expectMobileLayout(page, width, 'Galaxie mit Racherecht');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-30-racherecht.png`, fullPage: true });
    });

    test('Galaxie mit Angriffs-Status passt auf den Bildschirm', async ({ page }) => {
      await loadSession(page, siegeSession().session);
      await openTab(page, 'Galaxie', 'tap');
      await expect(page.locator('.own-siege .siege')).toBeVisible();
      // Angriffs-Status als Etikett am Namen (0.81.1)
      await expect(page.locator('table.targets td:first-child .siege').first()).toBeVisible();
      await expectMobileLayout(page, width, 'Galaxie mit Angriffs-Status');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-32-angriffs-status.png`, fullPage: true });
      // Rangliste mit Angriffs-Status am Namen (0.81.1)
      await openTab(page, 'Rangliste', 'tap');
      await expect(page.locator('table.ranking td:nth-child(2) .siege').first()).toBeVisible();
      await expectMobileLayout(page, width, 'Rangliste mit Angriffs-Status');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-33-rangliste-status.png`, fullPage: true });
    });

    test('„In Arbeit“ nach Art gruppiert passt auf den Bildschirm (Feedback #25)', async ({ page }) => {
      await startGame(page);
      await openTab(page, 'Quadranten', 'tap');
      await page.getByRole('row', { name: /Weltraumhafen/ }).getByRole('button', { name: 'Bauen' }).tap();
      await page.locator('.panel', { hasText: 'Quadranten annektieren' }).getByRole('button', { name: 'Annektieren' }).tap();
      await openTab(page, 'Kommandozentrale', 'tap');
      const inWork = page.locator('.panel', { has: page.getByRole('heading', { name: 'In Arbeit', exact: true }) });
      await expect(inWork.getByRole('heading', { level: 3 })).toHaveText(['Quadranten', 'Einrichtungen']);
      await expectMobileLayout(page, width, 'In Arbeit gruppiert');
      await inWork.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-30b-in-arbeit.png` });
    });

    test('Mehrere Aufträge und Statistik passen auf den Bildschirm', async ({ page }) => {
      await loadSession(page, missionSession('reach100Quadrants').session);
      await expect(page.locator('.quest')).toHaveCount(1);
      await expect(page.locator('.quest-nav')).toContainText('Auftrag 1 von 5');
      await page.getByRole('button', { name: 'Nächster Auftrag' }).tap();
      await expect(page.locator('.quest-nav')).toContainText('Auftrag 2 von 5');
      await expectMobileLayout(page, width, 'Mehrere Aufträge');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-63-auftraege.png`, fullPage: true });
      await openTab(page, 'Berichte', 'tap');
      const stats = page.locator('table.statistics');
      await expect(stats.locator('tbody tr')).toHaveCount(4);
      await expect(stats.locator('td[data-label="Gesamt"]').first()).toBeVisible();
      await expectMobileLayout(page, width, 'Statistik');
      await stats.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-64-statistik.png` });
    });

    test('Neue Einrichtungen und Kampfbericht mit Hangars passen auf den Bildschirm', async ({ page }) => {
      const { session, enemyName } = hangarSession();
      await loadSession(page, session);
      await openTab(page, 'Quadranten', 'tap');
      await expect(page.getByText('Bei Verteidigung: aktuell 12 Schiffe weniger Verluste')).toBeVisible();
      await expectMobileLayout(page, width, 'Quadranten mit neuen Einrichtungen');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-40-neue-einrichtungen.png`);
      // Anteil per Antippen: genauer Wert und Gebäude bis zur vollen Wirkung (0.72.0)
      await page.getByRole('button', { name: /^Anteil Konstruktionshalle an deinen Quadranten: / }).tap();
      await expect(page.getByRole('tooltip')).toContainText('Volle Wirkung ab');
      await expectMobileLayout(page, width, 'Quadranten mit Anteil-Tooltip');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-40b-anteil-tooltip.png`);
      await openTab(page, 'Berichte', 'tap');
      await page.getByRole('button', { name: 'Kampf', exact: true }).tap();
      await page.getByRole('button', { name: new RegExp(enemyName) }).first().tap();
      await expect(page.getByText('Durch Untergrundhangars gerettet')).toBeVisible();
      await expect(page.getByRole('row', { name: /^Verteidigungskraft / })).toContainText('Späher-Stationen');
      await expect(page.getByRole('row', { name: /^Kräfteverhältnis / })).toBeVisible();
      await expectMobileLayout(page, width, 'Kampfbericht mit Hangars');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-41-kampfbericht-hangars.png`, fullPage: true });
    });

    test('Getarnter Angriff: Bericht des Verteidigers ohne Angreifer passt auf den Bildschirm (Phase 83)', async ({ page }) => {
      await loadSession(page, cloakedAttackSession().session);
      await openTab(page, 'Berichte', 'tap');
      await page.getByRole('button', { name: 'Kampf', exact: true }).tap();
      await page.getByRole('button', { name: /Getarnten Angriff abgewehrt/ }).first().tap();
      await expect(page.getByRole('row', { name: /^Angreifer / })).toContainText('unbekannt (getarnt)');
      await expect(page.getByRole('row', { name: /^Tarnung / })).toContainText('kein Racherecht');
      await expectMobileLayout(page, width, 'Kampfbericht nach getarntem Angriff');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-81-getarnter-angriff.png`, fullPage: true });
    });

    test('Kampfbericht des Angreifers mit Stufe statt Verteidigung passt auf den Bildschirm (Phase 65)', async ({ page }) => {
      const { session, enemyName } = lostAttackSession();
      // Teilen-Knopf nachgebildet, damit Kopieren und Teilen auf den Bildschirm müssen
      await page.addInitScript(() => Object.defineProperty(navigator, 'share', { configurable: true, value: () => Promise.resolve() }));
      await loadSession(page, session);
      await openTab(page, 'Berichte', 'tap');
      await page.getByRole('button', { name: 'Kampf', exact: true }).tap();
      await page.getByRole('button', { name: new RegExp(enemyName) }).first().tap();
      await expect(page.getByRole('button', { name: 'Teilen' })).toBeVisible();
      await expect(page.getByTestId('combat-ratio')).toHaveText(/^Deine Flotte war (weit|deutlich|knapp) unterlegen$/);
      await expect(page.getByText('Die genaue Verteidigung des Ziels zeigt nur ein Aufklärungsbericht.')).toBeVisible();
      await expectMobileLayout(page, width, 'Kampfbericht des Angreifers');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-65-kampfbericht-angreifer.png`, fullPage: true });
    });

    test('Aufklärungsbericht mit Aktionen und Kampfrechner passen auf den Bildschirm', async ({ page }) => {
      const { session, enemyName } = reconSession();
      // Teilen-Knopf erscheint nur mit Web Share API: hier nachgebildet, damit alle drei Aktionen auf den Bildschirm müssen
      await page.addInitScript(() => Object.defineProperty(navigator, 'share', { configurable: true, value: () => Promise.resolve() }));
      await loadSession(page, session);
      await openTab(page, 'Berichte', 'tap');
      await page.getByRole('button', { name: new RegExp(`Aufklärung bei ${enemyName}`) }).tap();
      await expect(page.getByRole('link', { name: 'Im Kampfrechner öffnen' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Teilen' })).toBeVisible();
      await expectMobileLayout(page, width, 'Aufklärungsbericht mit Aktionen');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-41-bericht-teilen.png`);
      await page.getByRole('link', { name: 'Im Kampfrechner öffnen' }).tap();
      await expect(page.getByRole('status').filter({ hasText: `Bericht über ${enemyName}` })).toBeVisible();
      await page.getByRole('button', { name: 'Flotte leeren' }).tap();
      await page.locator('table.calc-fleet').getByRole('spinbutton').first().fill('1');
      await page.getByRole('button', { name: /weitere .* einplanen/ }).first().tap();
      await expect(page.getByText('Sicherer Sieg')).toBeVisible();
      await expectMobileLayout(page, width, 'Kampfrechner mit Bericht');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-42-kampfrechner.png`);
    });

    test('Aufklärungsübersicht in Berichte passt auf den Bildschirm (Phase 66)', async ({ page }) => {
      const { session, enemyName } = reconSession();
      await loadSession(page, session);
      await openTab(page, 'Berichte', 'tap');
      const panel = page.locator('.panel', { has: page.getByRole('heading', { name: 'Aufklärung', exact: true }) });
      await panel.scrollIntoViewIfNeeded();
      await expect(panel.getByRole('row').filter({ hasText: enemyName }).getByRole('link', { name: 'Spionieren' })).toBeVisible();
      await expectMobileLayout(page, width, 'Aufklärungsübersicht');
      await panel.getByRole('row').filter({ hasText: enemyName }).getByRole('button', { name: /^Verlauf/ }).tap();
      await expect(page.getByRole('region', { name: `Verlauf: ${enemyName}` }).locator('tbody tr')).toHaveCount(1);
      await expectMobileLayout(page, width, 'Aufklärung mit Verlauf');
      await panel.getByRole('row').filter({ hasText: enemyName }).getByRole('link', { name: 'Alle Berichte' }).tap();
      await expect(page.getByRole('button', { name: 'Alle Berichte zeigen' })).toBeVisible();
      await expectMobileLayout(page, width, 'Berichte zu einem Imperium');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-66-aufklaerung.png`);
    });

    test('Basis-Aufklärungsbericht passt auf den Bildschirm', async ({ page }) => {
      const { session, enemyName } = basicReconSession();
      await loadSession(page, session);
      await openTab(page, 'Berichte', 'tap');
      await page.getByRole('button', { name: new RegExp(`Aufklärung bei ${enemyName}`) }).tap();
      await expect(page.getByRole('row', { name: /^Berichtsstufe Basis$/ })).toBeVisible();
      await expectMobileLayout(page, width, 'Basis-Aufklärungsbericht');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-63-aufklaerung-basis.png`);
    });

    test('Spionageformular mit mehreren Schiffstypen passt auf den Bildschirm', async ({ page }) => {
      const { session, enemyName } = reconSession();
      await loadSession(page, session);
      await openTab(page, 'Galaxie', 'tap');
      await page.locator('table.targets').getByRole('row').filter({ hasText: enemyName }).getByRole('button', { name: 'Spionage' }).tap();
      const spyForm = page.locator('.panel', { hasText: 'Mission starten' });
      await expect(spyForm.getByLabel('Anzahl Nachtfalke', { exact: true })).toBeInViewport();
      await spyForm.getByRole('row', { name: /Signalwacht/ }).getByRole('button', { name: 'Alle' }).tap();
      await expect(spyForm).toContainText('18 Spione ausgewählt');
      await spyForm.getByRole('button', { name: 'Was passiert mit den Spionen?' }).tap();
      await expect(page.getByRole('note')).toBeVisible();
      await expectMobileLayout(page, width, 'Spionageformular');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-43-spionage.png`);
      // Spione fliegen los und stehen bei den Flottenbewegungen (Phase 49)
      await spyForm.getByRole('button', { name: 'Mission starten' }).tap();
      const movements = page.locator('.panel', { has: page.getByRole('heading', { name: 'Flottenbewegungen', exact: true }) });
      await expect(movements.getByRole('listitem').filter({ hasText: 'Spione (Aufklärung)' })).toContainText(`→ ${enemyName}`);
      await movements.scrollIntoViewIfNeeded();
      await expectMobileLayout(page, width, 'Spione unterwegs');
    });

    test('Flottenbewegungen unter Werft & Flotte passen auf den Bildschirm (0.78.1)', async ({ page }) => {
      const { session, enemyName } = fleetAndSpiesSession();
      await loadSession(page, session);
      await openTab(page, 'Werft & Flotte', 'tap');
      const movements = page.locator('.panel', { has: page.getByRole('heading', { name: 'Flottenbewegungen', exact: true }) });
      await expect(movements.getByRole('listitem')).toHaveCount(2);
      await expect(movements.getByRole('listitem').filter({ hasText: 'Spione (Aufklärung)' })).toContainText(`→ ${enemyName}`);
      await movements.scrollIntoViewIfNeeded();
      await expectMobileLayout(page, width, 'Flottenbewegungen in der Werft');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-46-werft-flotten.png`);
    });

    test('Schiffsbrut in der Werft passt auf den Bildschirm (Phase 84)', async ({ page }) => {
      await loadSession(page, broodSession().session);
      await openTab(page, 'Werft & Flotte', 'tap');
      const note = page.getByTestId('ship-brood');
      await expect(note).toContainText('+3');
      await note.scrollIntoViewIfNeeded();
      await expectMobileLayout(page, width, 'Schiffsbrut in der Werft');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-47-werft-brut.png`);
    });

    test('Flottenbewegungen in der Galaxie passen auf den Bildschirm', async ({ page }) => {
      const { session, enemyName } = fleetSession();
      await loadSession(page, session);
      await openTab(page, 'Galaxie', 'tap');
      const movements = page.locator('.panel', { has: page.getByRole('heading', { name: 'Flottenbewegungen', exact: true }) });
      await expect(movements.getByRole('listitem')).toContainText(`→ ${enemyName}`);
      await expect(movements.getByRole('listitem')).toContainText('30× Linienkreuzer');
      await movements.scrollIntoViewIfNeeded();
      await expectMobileLayout(page, width, 'Flottenbewegungen in der Galaxie');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-45-galaxie-flotten.png`);
    });

    test('Warnung über der Kapazität passt auf den Bildschirm (Phase 77)', async ({ page }) => {
      const { session } = overCapacitySession();
      await loadSession(page, session);
      await expect(page.getByTestId('over-capacity')).toHaveText('25 zu viel');
      await expectMobileLayout(page, width, 'Statusleiste über der Kapazität');
      await openTab(page, 'Werft & Flotte', 'tap');
      const warning = page.getByTestId('over-capacity-warning');
      await expect(warning).toContainText('25 Schiffe über der Kapazität');
      await warning.scrollIntoViewIfNeeded();
      await expectMobileLayout(page, width, 'Warnung über der Kapazität');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-77-ueber-kapazitaet.png`);
    });

    test('Rückfrage beim Entlassen von Schiffen passt auf den Bildschirm', async ({ page }) => {
      const { session } = fleetSession();
      await loadSession(page, session);
      await openTab(page, 'Werft & Flotte', 'tap');
      const warden = page.getByRole('row', { name: /Signalwacht/ });
      await warden.getByLabel('Anzahl Signalwacht', { exact: true }).fill('3');
      await warden.getByRole('button', { name: 'Entlassen' }).tap();
      await expect(warden.getByRole('alert')).toHaveText('3× Signalwacht endgültig entlassen? Du bekommst 720 Credits und 90 Titanium zurück.');
      await warden.scrollIntoViewIfNeeded();
      await expectMobileLayout(page, width, 'Rückfrage beim Entlassen');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-47-schiffe-entlassen.png`);
      await warden.getByRole('button', { name: 'Ja, entlassen' }).tap();
      await expect(warden.locator('td[data-label="Heimat"]')).toHaveText('5');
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

    test('Bericht über abgewehrte Spionage passt auf den Bildschirm', async ({ page }) => {
      const { session } = repelledSpySession();
      await loadSession(page, session);
      await openTab(page, 'Berichte', 'tap');
      await page.getByRole('button', { name: /abgewehrt: 20 Spione/ }).tap();
      await expect(page.getByRole('row', { name: /^Geschickt / })).toBeVisible();
      await expectMobileLayout(page, width, 'Abgewehrte Spionage');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-44-spionage-abgewehrt.png`);
    });

    test('Info-Knöpfe, Ankunftszeiten und Angriffsformular passen auf den Bildschirm', async ({ page }) => {
      const { session, names } = siegeSession();
      await loadSession(page, session);
      await openTab(page, 'Galaxie', 'tap');
      await page.getByRole('button', { name: 'Warum gibt es den Größenkorridor?' }).tap();
      await expect(page.getByRole('note')).toBeVisible();
      await page.locator('.panel', { hasText: 'Erreichbare Ziele' }).getByRole('row').filter({ hasText: names.white }).getByRole('button', { name: 'Angriff' }).tap();
      await expect(page.getByText('Rückkehr der Überlebenden:')).toBeVisible();
      await expectMobileLayout(page, width, 'Galaxie mit Info und Angriffsformular');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-45-info-angriff.png`);
      await openTab(page, 'Quadranten', 'tap');
      await expect(page.getByText('Ankunft der Quadranten:')).toBeVisible();
      await expectMobileLayout(page, width, 'Quadranten mit Ankunftszeit');
      await openTab(page, 'Werft & Flotte', 'tap');
      await page.getByRole('button', { name: 'Wozu Angriff und Verteidigung?' }).tap();
      await expect(page.getByRole('note')).toBeVisible();
      await page.getByRole('button', { name: 'Warum zählt jedes Schiff gleich?' }).first().tap();
      await expect(page.getByRole('note').filter({ hasText: 'egal wie groß' })).toBeVisible();
      await expectMobileLayout(page, width, 'Werft mit Info');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-46-info-werft.png`);
    });

    test('Effektive Schiffswerte und Formeln passen auf den Bildschirm', async ({ page }) => {
      await loadSession(page, siegeSession().session);
      await openTab(page, 'Werft & Flotte', 'tap');
      await page.getByRole('button', { name: /^Bauzeit .+ – Herkunft anzeigen$/ }).first().tap();
      await expect(page.getByRole('tooltip')).toContainText('Bauzeit:');
      await expectMobileLayout(page, width, 'Werft mit effektiven Werten');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-65-schiffswerte.png`);
      await openTab(page, 'Hilfe', 'tap');
      await expect(page.locator('#help-formulas')).toContainText('Deine Dauern jetzt');
      await expectMobileLayout(page, width, 'Hilfe mit Formeln');
      await page.locator('#help-formulas').screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-66-formeln.png` });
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
      await expect(page.getByRole('button', { name: 'Ton bei: Angriff auf dich' })).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('td[data-label="Ton"]').first()).toBeVisible();
      await expect(page.getByRole('combobox', { name: 'Klang bei: Angriff auf dich' })).toBeVisible();
      const app = page.locator('.install-panel');
      await app.scrollIntoViewIfNeeded();
      // WebKit mit iPhone-Profil: Anleitung für den Home-Bildschirm; Chromium ohne Installationsangebot: Hinweis aufs Browsermenü
      await expect(app).toContainText(test.info().project.name === 'iphone' ? 'Zum Home-Bildschirm' : 'über sein Menü');
      await expectMobileLayout(page, width, 'Einstellungen');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-68-einstellungen.png`);
    });

    test('Markt mit Angebotslisten passt auf den Bildschirm', async ({ page }) => {
      await loadSession(page, marketSession());
      await openTab(page, 'Markt', 'tap');
      await expect(page.getByTestId('book-sell')).toBeVisible();
      await expectMobileLayout(page, width, 'Markt');
      await page.getByRole('button', { name: 'Verkaufsangebote zu 4,20 übernehmen' }).tap();
      await expect(page.getByLabel('Menge Titanium', { exact: true })).toHaveValue('2500');
      await expect(page.getByTestId('market-preview')).toBeVisible();
      await expectMobileLayout(page, width, 'Markt nach Übernehmen');
      // Handel mit dem System
      await page.getByTestId('system-preview').scrollIntoViewIfNeeded();
      await expect(page.getByRole('button', { name: 'An das System verkaufen' })).toBeVisible();
      await expectMobileLayout(page, width, 'Markt mit System-Händler');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-37-markt.png`);
    });

    test('Raffinerien und Nexium-Markt passen auf den Bildschirm', async ({ page }) => {
      await loadSession(page, refinerySession());
      await openTab(page, 'Quadranten', 'tap');
      const pause = page.getByRole('button', { name: 'Raffinerien pausieren' });
      await pause.scrollIntoViewIfNeeded();
      await expect(pause).toBeVisible();
      await expectMobileLayout(page, width, 'Raffinerien');
      await openTab(page, 'Markt', 'tap');
      await page.getByRole('button', { name: 'Nexium', exact: true }).tap();
      await expect(page.getByText('Durchschnittspreis je Nexium:')).toBeVisible();
      await expectMobileLayout(page, width, 'Nexium-Markt');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-38-markt-nexium.png`);
    });

    test('Spezialschiff in der Werft passt auf den Bildschirm (Phase 92)', async ({ page }) => {
      await loadSession(page, specialShipSession().session);
      await openTab(page, 'Werft & Flotte', 'tap');
      const panel = page.getByTestId('special-ship');
      await panel.scrollIntoViewIfNeeded();
      await expect(panel).toContainText('Leitstern');
      await expectMobileLayout(page, width, 'Spezialschiff');
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-39-spezialschiff.png`);
    });

    test('Startbildschirm passt auf den Bildschirm', async ({ page }) => {
      await resetStorage(page);
      await expect(page.getByRole('button', { name: 'Spiel starten' })).toBeVisible();
      await expect(page.locator('fieldset.races label.race')).toHaveCount(10);
      await expect(page.locator('li.drawback')).toHaveCount(2);
      await expect(page.locator('li.planned')).toHaveCount(0);
      await expect(page.getByRole('region', { name: 'So funktioniert’s' }).locator('li')).toHaveCount(4);
      await expect(page.getByTestId('start-hero')).toBeVisible();
      await expectMobileLayout(page, width, 'Startbildschirm');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-00-start.png`, fullPage: true });
      // Rasse je Gegner bei 15 Gegnern
      await page.getByLabel('Gegner (KI)').selectOption('15');
      await page.getByLabel('Rassen der Gegner').selectOption('custom');
      await expect(page.getByRole('group', { name: 'Rasse je Gegner' }).getByRole('combobox')).toHaveCount(15);
      await expectMobileLayout(page, width, 'Startbildschirm Gegnerrassen');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-00-gegnerrassen.png`, fullPage: true });
      await page.getByRole('button', { name: 'Online', exact: true }).tap();
      // Season-Übersicht (Phase 88) als Kartenansicht
      await expect(page.locator('table.seasons-current td[data-label="Tickdauer"]')).toBeVisible();
      await expectMobileLayout(page, width, 'Startbildschirm Online');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-01-anmelden.png`, fullPage: true });
      await page.getByRole('button', { name: 'Registrieren', exact: true }).tap();
      await expectMobileLayout(page, width, 'Registrieren');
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
      await expectMobileLayout(page, width, 'Eigene Allianz');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-35-allianz.png`, fullPage: true });
    });

    test('Konto passt auf den Bildschirm', async ({ page }) => {
      await resetStorage(page);
      await registerOnline(page, { empire: `Konto ${width}`, touch: true });
      await openTab(page, 'Konto', 'tap');
      await expect(page.getByRole('heading', { name: 'Passwort ändern' })).toBeVisible();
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

    test('Admin-Übersicht und Editor passen auf den Bildschirm', async ({ page }) => {
      await resetStorage(page);
      // Admin-Testserver aus playwright.config.ts
      await registerOnline(page, { empire: `Admin ${width}`, server: 'ws://localhost:8789', touch: true });
      await openTab(page, 'Admin', 'tap');
      await expect(page.locator('table.admin-table')).toBeVisible();
      await expectMobileLayout(page, width, 'Admin-Übersicht');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-34-admin.png`, fullPage: true });
      await page.getByRole('link', { name: `Admin ${width}` }).tap();
      await expect(page.getByRole('heading', { name: `Übersicht: Admin ${width}` })).toBeVisible();
      await expectMobileLayout(page, width, 'Admin-Imperium mit Untertabs');
      await empireTab(page, 'Bearbeiten').tap();
      await expect(page.getByRole('button', { name: 'Änderungen speichern' })).toBeVisible();
      // Zuschlag speichern, damit das Protokoll einen Eintrag hat
      await page.getByLabel('Quadranten', { exact: true }).fill('+1000');
      await expect(page.getByText(/^→ /)).toBeVisible();
      await page.getByRole('button', { name: 'Änderungen speichern' }).tap();
      await expect(page.getByRole('status').filter({ hasText: 'Gespeichert.' })).toBeVisible();
      await expectMobileLayout(page, width, 'Admin-Editor');
      await empireTab(page, 'Änderungen').tap();
      await expect(page.locator('table.admin-log')).toContainText(/Quadranten: [\d.]+ → [\d.]+/);
      await expectMobileLayout(page, width, 'Admin-Protokoll des Imperiums');
      await empireTab(page, 'Bau & Forschung').tap();
      await expect(page.getByRole('heading', { name: 'Forschung', exact: true })).toBeVisible();
      await expectMobileLayout(page, width, 'Admin Bau & Forschung');
      await empireTab(page, 'Chat').tap();
      await expect(page.getByText('Räume und Direktnachrichten bleiben privat')).toBeVisible();
      await expectMobileLayout(page, width, 'Admin-Chat des Imperiums');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-35-admin-editor.png`, fullPage: true });
    });

    test('Admin: Server-Einstellungen passen auf den Bildschirm (Phase 100)', async ({ page }) => {
      await resetStorage(page);
      await registerOnline(page, { empire: `Server ${width}`, server: 'ws://localhost:8789', touch: true });
      await openTab(page, 'Admin', 'tap');
      await adminSection(page, 'Server').tap();
      await expect(page.locator('form[data-setting="tickSeconds"]')).toBeVisible();
      await expectMobileLayout(page, width, 'Admin-Server-Einstellungen');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-40-admin-server.png`, fullPage: true });
    });

    test('Admin: Seasons passen auf den Bildschirm', async ({ page }) => {
      await resetStorage(page);
      await registerOnline(page, { empire: `Season ${width}`, server: 'ws://localhost:8789', touch: true });
      for (let i = 0; i < 2; i++) expect((await page.request.post('http://localhost:8789/test/tick')).ok()).toBe(true);
      await openTab(page, 'Admin', 'tap');
      await adminSection(page, 'Seasons').tap();
      await expect(page.getByRole('button', { name: 'Zwischenstand archivieren' })).toBeVisible();
      await page.getByRole('button', { name: 'Zwischenstand archivieren' }).tap();
      await expect(page.locator('table.season-list tbody tr').first()).toBeVisible();
      await expectMobileLayout(page, width, 'Admin-Seasons');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-38-admin-seasons.png`, fullPage: true });
      // Phase 90: Ende ankündigen; Hinweis und Formular passen, danach wieder aufheben
      await page.getByLabel('Ende (deine Ortszeit)').fill(`${new Date().getFullYear() + 1}-01-01T12:00`);
      await page.getByRole('button', { name: 'Ende ankündigen' }).tap();
      await expect(page.getByTestId('season-end-notice')).toBeVisible();
      await expectMobileLayout(page, width, 'Admin-Season-Ende');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-38b-season-end.png`, fullPage: true });
      await page.getByRole('button', { name: 'Ende aufheben' }).tap();
      await expect(page.getByTestId('season-end-notice')).toHaveCount(0);
      await page.getByRole('link', { name: 'Rangliste und Verlauf' }).tap();
      await expect(page.locator('table.season-standings')).toBeVisible();
      await expect(page.locator('.season-chart svg')).toBeVisible();
      await expectMobileLayout(page, width, 'Admin-Season-Details');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-39-admin-season-detail.png`, fullPage: true });
    });

    test('Admin: Angriffe & Spionage mit Einträgen passt auf den Bildschirm', async ({ page }) => {
      const suffix = `${width}${Date.now().toString(36).slice(-3)}`;
      const join = async (empire: string) => {
        await resetStorage(page);
        await registerOnline(page, { empire, server: 'ws://localhost:8789', touch: true });
      };
      const endProtection = async () => {
        await openTab(page, 'Galaxie', 'tap');
        const targets = page.locator('.panel', { hasText: 'Erreichbare Ziele' });
        await targets.getByRole('button', { name: 'Schutz jetzt beenden' }).tap();
        await targets.getByRole('button', { name: 'Ja, Schutz endgültig beenden' }).tap();
        await expect(targets.getByRole('button', { name: 'Schutz jetzt beenden' })).toHaveCount(0);
      };
      // Ziel ohne Schutz, dann ein Täter mit Spionen und Jägern (per Admin-Editor)
      await join(`Ziel ${suffix}`);
      await endProtection();
      await openMenu(page, 'tap');
      await page.getByRole('button', { name: 'Partie verlassen' }).tap();
      await join(`Spion ${suffix}`);
      await endProtection();
      await openTab(page, 'Admin', 'tap');
      await page.locator('table.admin-table').getByRole('link', { name: `Spion ${suffix}` }).tap();
      await empireTab(page, 'Bearbeiten').tap();
      await page.getByLabel('Nachtfalke', { exact: true }).fill('60');
      await page.getByLabel('Patrouillenjäger', { exact: true }).fill('20');
      await page.getByRole('button', { name: 'Änderungen speichern' }).tap();
      await expect(page.getByRole('status').filter({ hasText: 'Gespeichert.' })).toBeVisible();
      // Das ungeschützte Ziel vergrößern: KI-Angriffe könnten es sonst unter den Größenkorridor drücken
      await page.getByRole('link', { name: 'Alle Imperien' }).tap();
      await page.locator('table.admin-table').getByRole('link', { name: `Ziel ${suffix}` }).tap();
      await empireTab(page, 'Bearbeiten').tap();
      await page.getByLabel('Quadranten', { exact: true }).fill('+500');
      await page.getByRole('button', { name: 'Änderungen speichern' }).tap();
      await expect(page.getByRole('status').filter({ hasText: 'Gespeichert.' })).toBeVisible();
      await openTab(page, 'Galaxie', 'tap');
      const row = page.locator('table.targets').getByRole('row').filter({ hasText: `Ziel ${suffix}` });
      await row.getByRole('button', { name: 'Spionage' }).tap();
      await expect(page.getByLabel('Anzahl Nachtfalke', { exact: true })).toBeInViewport();
      await page.getByLabel('Mission').selectOption('theft');
      await page.getByLabel('Anzahl Nachtfalke', { exact: true }).fill('60');
      await page.getByRole('button', { name: 'Mission starten' }).tap();
      await row.getByRole('button', { name: 'Angriff' }).tap();
      await expect(page.getByLabel('Anzahl Patrouillenjäger')).toBeInViewport();
      await page.getByRole('row', { name: /Patrouillenjäger/ }).getByRole('button', { name: 'Alle' }).tap();
      await page.getByRole('button', { name: 'Flotte entsenden' }).tap();

      // Protokoll mit Filtern, Flotten und Einträgen als Karten
      await openTab(page, 'Admin', 'tap');
      await adminSection(page, 'Angriffe & Spionage').tap();
      await page.getByLabel('Täter').selectOption({ label: `Spion ${suffix}` });
      // Die Spione brauchen zwei Ticks (Phase 49). Auf „im Anflug“ ist kein Verlass: Der Seasons-Test der
      // anderen Breite läuft parallel und löst auf demselben Admin-Server Ticks aus (Phase 95). Daher die
      // Ankunft selbst auslösen und den Protokolleintrag prüfen; die Flotten im Anflug prüft admin.spec.ts.
      for (let i = 0; i < SPY_TRAVEL_TICKS; i++) expect((await page.request.post('http://localhost:8789/test/tick')).ok()).toBe(true);
      const theft = page.locator('table.hostile-log').getByRole('row').filter({ hasText: 'Ressourcenraub' });
      await expect(theft).toContainText(`Ziel ${suffix}`);
      await expect(theft).toContainText(/60 Spione geschickt/);
      await expectMobileLayout(page, width, 'Admin: Angriffe & Spionage');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-37-admin-angriffe.png`, fullPage: true });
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
      await page.getByRole('link', { name: 'Zurück zum Start' }).first().tap();
      await expect(page.getByRole('button', { name: 'Spiel starten' })).toBeVisible();
    });

    test('Spiel beginnt nach dem Start oben', async ({ page }) => {
      await startGame(page);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    });

    test('verlinkter Bericht passt auf den Bildschirm', async ({ page }) => {
      await loadSession(page, attackedSession().session);
      await page.locator('.panel', { hasText: 'Letzte Ereignisse' }).getByRole('link').first().tap();
      await expect(page.locator('.events li[aria-current="true"] [aria-expanded="true"]')).toBeVisible();
      await expectMobileLayout(page, width, 'Bericht über die Adresse');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-34-bericht.png` });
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
      await page.goto('/#news');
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

    test('Warteschlangen passen auf den Bildschirm', async ({ page }) => {
      await startGame(page);
      await openTab(page, 'Quadranten', 'tap');
      for (const name of [/^Dock/, /Weltraumhafen/, /Titanium-Mine/]) {
        const add = page.getByRole('row', { name }).getByRole('button', { name: 'Einreihen' });
        await add.scrollIntoViewIfNeeded();
        const y = (await add.boundingBox())!.y;
        await add.tap();
        await expect(page.getByRole('list', { name: 'Warteschlange: Einrichtungen' })).toBeVisible();
        expect(Math.abs((await add.boundingBox())!.y - y)).toBeLessThan(1); // Knopf bleibt unter dem Finger
      }
      await page.locator('.panel').filter({ hasText: 'Quadranten annektieren' }).getByRole('button', { name: 'Einreihen' }).tap();
      await expect(page.getByRole('list', { name: 'Warteschlange: Einrichtungen' }).getByRole('listitem')).toHaveCount(3);
      await expectMobileLayout(page, width, 'Warteschlange Einrichtungen');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-36-warteschlange.png`, fullPage: true });
      await page.getByRole('button', { name: '1× Titanium-Mine nach oben' }).tap();
      // Einklappen über die Überschrift
      const toggle = page.getByRole('button', { name: 'Warteschlange: Einrichtungen', exact: true });
      await toggle.tap();
      await expect(page.getByRole('list', { name: 'Warteschlange: Einrichtungen' })).toHaveCount(0);
      await expectMobileLayout(page, width, 'Warteschlange eingeklappt');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-36b-warteschlange-eingeklappt.png`, fullPage: true });
      await toggle.tap();
      await openTab(page, 'Forschung', 'tap');
      await page.getByRole('row', { name: /^Waffentechnologie/ }).getByRole('button', { name: 'Einreihen' }).tap();
      await expect(page.getByRole('list', { name: 'Warteschlange: Forschung' })).toContainText('wartet:');
      await expectMobileLayout(page, width, 'Warteschlange Forschung');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-37-warteschlange-forschung.png`, fullPage: true });
      // Leeren mit Rückfrage
      await page.getByRole('button', { name: 'Warteschlange: Forschung leeren' }).tap();
      await expect(page.getByRole('alert')).toContainText('Den Eintrag aus dieser Warteschlange entfernen?');
      await expectMobileLayout(page, width, 'Warteschlange leeren');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-38-warteschlange-leeren.png`, fullPage: true });
      await page.getByRole('button', { name: 'Alle entfernen' }).tap();
      await expect(page.getByText('Nichts eingereiht.')).toBeVisible();
    });

    test('Forschungsplätze und Aufgeben passen auf den Bildschirm', async ({ page }) => {
      await loadSession(page, researchSlotsSession().session);
      await openTab(page, 'Forschung', 'tap');
      const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Hyperraumantrieb', exact: true }) });
      await row.getByRole('button', { name: 'Aufgeben' }).tap();
      await expect(row.getByRole('alert')).toContainText('endgültig aufgeben?');
      await row.getByRole('button', { name: 'Ja, aufgeben' }).scrollIntoViewIfNeeded();
      await expectMobileLayout(page, width, 'Forschung aufgeben');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-62-forschung-aufgeben.png`, fullPage: true });
      await row.getByRole('button', { name: 'Ja, aufgeben' }).tap();
      await expect(page.locator('.research-slots').first()).toHaveText('Plätze: 3 / 4');
    });

    test('Forschungsbaum passt auf den Bildschirm', async ({ page }) => {
      await loadSession(page, researchTreeSession().session);
      await openTab(page, 'Forschung', 'tap');
      await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Baum' }).tap();
      const tree = page.getByRole('group', { name: 'Forschungsbaum' });
      await expect(tree.locator('path.research-edge.met')).toHaveCount(4);
      await tree.getByRole('button', { name: /^Kolonialverwaltung/ }).tap();
      await expect(page.locator('table.research-selected td').first()).toHaveText('Kolonialverwaltung');
      await expectMobileLayout(page, width, 'Forschungsbaum');
      // Knoten derselben Spalte überlappen sich nicht
      const boxes = await tree.locator('.research-node').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
      for (const [i, a] of boxes.entries()) {
        for (const b of boxes.slice(i + 1)) {
          const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
          expect(overlap, 'Knoten überlappen').toBe(false);
        }
      }
      await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-61-forschungsbaum.png`);
    });

    test('Rückfrage zum Beenden des Anfängerschutzes passt auf den Bildschirm', async ({ page }) => {
      await startGame(page);
      await openTab(page, 'Galaxie', 'tap');
      await expectMobileLayout(page, width, 'Galaxie im Anfängerschutz');
      await page.getByRole('button', { name: 'Schutz jetzt beenden' }).tap();
      await expect(page.getByRole('button', { name: 'Ja, Schutz endgültig beenden' })).toBeVisible();
      await expectMobileLayout(page, width, 'Schutz beenden: Rückfrage');
      await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-40-schutz-beenden.png`, fullPage: true });
      await page.getByRole('button', { name: 'Ja, Schutz endgültig beenden' }).tap();
      await expect(page.getByRole('button', { name: 'Schutz jetzt beenden' })).toHaveCount(0);
    });

    test('Kopfzeile scrollt auf dem Smartphone mit (nur auf dem Desktop fixiert)', async ({ page }) => {
      await startGame(page);
      await openTab(page, 'Hilfe', 'tap');
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await expect(page.locator('.statusbar')).not.toBeInViewport();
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
  });
}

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

  // Rangliste: eigene Karte hervorgehoben
  await openTab(page, 'Rangliste', 'tap');
  await expect(page.locator('tbody tr[aria-current="true"]')).toContainText('Du');
  await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-20-rangliste.png`, fullPage: true });
});
