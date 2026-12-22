import { expect, test } from '../test';
import { upgradeSession, broodSession, fleetAndSpiesSession, fleetSession, hangarSession, loadSession, masterLevelSession, missionSession, overCapacitySession, marketSession, refinerySession, researchSlotsSession, researchTreeSession, siegeSession, specialShipSession } from '../fixtures';
import { openMenu, openTab } from '../nav';
import type { Locator, Page } from '@playwright/test';
import { startGame, screenshot, expectMobileLayout, forEachWidth, MIN_TAP_PX } from './helpers';

// Smartphone: Bauen, Warteschlangen, Werft, Forschung, Aufträge und Markt

// Die Tests sind unabhängig (eigene Seite, eigene Online-Namen): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker, und die Smartphone-Jobs in CI wären die langsamsten.
test.describe.configure({ mode: 'parallel' });

/**
 * Zieht einen Eintrag per Finger am Griff vor einen anderen. Playwright kann in WebKit keine Touch-Gesten ausführen,
 * deshalb Pointer-Ereignisse mit pointerType 'touch' (so meldet der Browser einen Finger), Schritt für Schritt wie beim Ziehen.
 */
async function touchDrag(page: Page, list: Locator, from: string, to: string, shot: string) {
  const handle = list.getByRole('button', { name: `${from} verschieben: ziehen oder Pfeiltasten` });
  await list.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const h = (await handle.boundingBox())!;
  const t = (await list.getByRole('listitem').filter({ hasText: to }).boundingBox())!;
  const x = h.x + h.width / 2;
  const touch = { pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, clientX: x };
  await handle.dispatchEvent('pointerdown', { ...touch, clientY: h.y + h.height / 2 });
  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    const y = h.y + h.height / 2 + ((t.y + 4 - (h.y + h.height / 2)) * i) / steps;
    await handle.dispatchEvent('pointermove', { ...touch, button: -1, clientY: y });
  }
  await expect(list.locator('.queue-drop-before')).toContainText(to);
  await page.screenshot({ path: `e2e-screenshots/${shot}.png` });
  await handle.dispatchEvent('pointerup', { ...touch, clientY: t.y + 4 });
  await expect(list.locator('.queue-dragging, .queue-drop-before, .queue-drop-after')).toHaveCount(0);
}

forEachWidth((width) => {
  test('Zusatzgrafiken für Gebäude, Schiffe und Forschungen: automatisch aus, eingeschaltet passen sie auf den Bildschirm (0.90.0)', async ({ page }) => {
    await startGame(page);
    await openTab(page, 'Quadranten', 'tap');
    await expect(page.getByRole('row', { name: /Weltraumhafen/ })).toBeVisible();
    await expect(page.getByTestId('building-art')).toHaveCount(0);

    await openMenu(page, 'tap');
    await openTab(page, 'Einstellungen', 'tap');
    const setting = page.getByTestId('illustrations-setting');
    await setting.getByRole('button', { name: 'An' }).tap();
    await expectMobileLayout(page, width, 'Einstellungen mit Darstellung');
    await page.locator('.panel', { has: setting }).screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-90-darstellung.png` });

    await openTab(page, 'Quadranten', 'tap');
    await expect(page.getByTestId('building-art')).toHaveCount(10);
    await expectMobileLayout(page, width, 'Quadranten mit Gebäudegrafiken');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-90-gebaeude-grafiken.png`);

    await openTab(page, 'Werft & Flotte', 'tap');
    await expect(page.getByTestId('ship-art')).toHaveCount(7);
    // „?“ neben den Überschriften: Tippfläche groß genug (0.90.0)
    const helpLink = page.getByRole('link', { name: 'Hilfe: Schiffe & Werft' });
    const box = (await helpLink.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(40);
    expect(box.width).toBeGreaterThanOrEqual(40);
    await expectMobileLayout(page, width, 'Werft mit Schiffsgrafiken');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-90-schiffe-grafiken.png`);

    // Forschung: Grafik je Forschung in der Tabelle (0.90.1)
    await openTab(page, 'Forschung', 'tap');
    await expect(page.getByTestId('research-art')).toHaveCount(23);
    await expectMobileLayout(page, width, 'Forschung mit Grafiken');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-90-forschung-grafiken.png`);

    // Forschungsbaum: Vorschaubild je Knoten über dem Namen (0.90.2), Knoten überlappen sich nicht
    await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Baum' }).tap();
    const tree = page.getByRole('group', { name: 'Forschungsbaum' });
    await expect(tree.getByTestId('research-art')).toHaveCount(23);
    await expectMobileLayout(page, width, 'Forschungsbaum mit Vorschaubildern');
    const nodes = await tree.locator('.research-node').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
    for (const [i, a] of nodes.entries()) {
      for (const b of nodes.slice(i + 1)) {
        expect(a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, 'Knoten überlappen').toBe(false);
      }
    }
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-90-forschungsbaum-grafiken.png`);

    // Hilfe: Flotte je Rasse über der Schiffstabelle
    await openTab(page, 'Hilfe', 'tap');
    await expectMobileLayout(page, width, 'Hilfe mit Themengruppen');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-90-hilfe-themen.png` });
    await page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Rassen & ihre Schiffe', exact: true }).tap();
    const races = page.locator('#help-races');
    await expect(races.getByRole('group', { name: 'Rasse wählen' }).getByRole('button')).toHaveCount(10);
    await expect(races.getByTestId('race-fleet')).toHaveCount(1);
    await expectMobileLayout(page, width, 'Hilfe mit Rassenflotten');
    await races.getByTestId('race-fleet').first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-90-hilfe-flotten.png` });

    // Strategien: Karten und Konter-Tabelle passen auf den Bildschirm (0.90.1)
    await page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Strategien', exact: true }).tap();
    const strategies = page.locator('#help-strategies');
    await expect(strategies.locator('table.help-counters tbody tr')).toHaveCount(7);
    await expectMobileLayout(page, width, 'Hilfe mit Strategien');
    await strategies.locator('table.help-counters').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-90-hilfe-strategien.png` });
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
    // Hangar und Konstruktionshalle stehen auf dem Smartphone in der Gruppe „Flotte“ (0.90.1)
    await page.getByRole('group', { name: 'Gruppe', exact: true }).getByRole('button', { name: 'Flotte' }).tap();
    await expect(page.getByText('Bei Verteidigung: aktuell 12 Schiffe weniger Verluste')).toBeVisible();
    await expectMobileLayout(page, width, 'Quadranten mit neuen Einrichtungen');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-40-neue-einrichtungen.png`);
    // Anteil per Antippen: genauer Wert und Gebäude bis zur vollen Wirkung (0.72.0)
    await page.getByRole('button', { name: /^Anteil Konstruktionshalle an deinen Quadranten: / }).tap();
    await expect(page.getByRole('tooltip')).toContainText('Volle Wirkung ab');
    await expectMobileLayout(page, width, 'Quadranten mit Anteil-Tooltip');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-40b-anteil-tooltip.png`);
    // Preis der Annexion und Forschungskosten erklären sich per Antippen (0.90.0)
    await page.getByRole('button', { name: /^Preis [\d.]+ – Zusammensetzung anzeigen$/ }).tap();
    await expect(page.getByRole('tooltip')).toContainText('Nächster Quadrant:');
    await expectMobileLayout(page, width, 'Quadranten mit Preis-Tooltip');
    await openTab(page, 'Forschung', 'tap');
    await page.getByRole('button', { name: /^Kosten .+ – Zusammensetzung anzeigen$/ }).first().tap();
    await expect(page.getByRole('tooltip')).toContainText('Grundkosten Ebene');
    await expectMobileLayout(page, width, 'Forschung mit Kosten-Tooltip');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-40c-forschung-tooltip.png`);
    await openTab(page, 'Berichte', 'tap');
    await page.getByRole('button', { name: 'Kampf', exact: true }).tap();
    await page.getByRole('button', { name: new RegExp(enemyName) }).first().tap();
    await expect(page.getByText('Durch Untergrundhangars gerettet')).toBeVisible();
    await expect(page.getByRole('row', { name: /^Verteidigungskraft / })).toContainText('Späher-Stationen');
    await expect(page.getByRole('row', { name: /^Kräfteverhältnis / })).toBeVisible();
    await expectMobileLayout(page, width, 'Kampfbericht mit Hangars');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-41-kampfbericht-hangars.png`, fullPage: true });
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
    // Spionageschiffe stehen auf dem Smartphone hinter dem Umschalter (0.90.1)
    await page.getByRole('group', { name: 'Schiffsart' }).getByRole('button', { name: 'Spionage' }).tap();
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

  test('Effektive Schiffswerte und Formeln passen auf den Bildschirm', async ({ page }) => {
    await loadSession(page, siegeSession().session);
    await openTab(page, 'Werft & Flotte', 'tap');
    await page.getByRole('button', { name: /^Bauzeit .+ – Herkunft anzeigen$/ }).first().tap();
    await expect(page.getByRole('tooltip')).toContainText('Bauzeit:');
    await expectMobileLayout(page, width, 'Werft mit effektiven Werten');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-65-schiffswerte.png`);
    await openTab(page, 'Hilfe', 'tap');
    await page.getByRole('navigation', { name: 'Themen' }).getByRole('link', { name: 'Formeln & Zeiten', exact: true }).tap();
    await expect(page.locator('#help-formulas')).toContainText('Deine Dauern jetzt');
    await page.locator('#help-formulas .help-details > summary').tap();
    await expect(page.locator('#help-formulas .help-details')).toHaveAttribute('open', '');
    await expectMobileLayout(page, width, 'Hilfe mit Formeln');
    await page.locator('#help-formulas').screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-66-formeln.png` });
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

  test('Werft: Umschalter zeigt je eine Schiffsart (0.90.1)', async ({ page }) => {
    await startGame(page);
    await openTab(page, 'Werft & Flotte', 'tap');
    const kinds = page.getByRole('group', { name: 'Schiffsart' });
    const heading = (title: string) => page.locator('.panel h2', { hasText: title });
    await expect(kinds.getByRole('button')).toHaveText(['Kampf', 'Spionage', 'Spezial']);
    await expect(kinds.getByRole('button', { name: 'Kampf' })).toHaveAttribute('aria-pressed', 'true');
    await expect(heading('Kampfschiffe')).toBeVisible();
    await expect(heading('Spionageschiffe')).toBeHidden();
    await expect(heading('Spezialschiff')).toBeHidden();
    // Flotten, „In Arbeit“ und Warteschlange bleiben bei jeder Schiffsart sichtbar
    await kinds.getByRole('button', { name: 'Spionage' }).tap();
    await expect(heading('Spionageschiffe')).toBeVisible();
    await expect(heading('Kampfschiffe')).toBeHidden();
    await expect(page.getByRole('list', { name: 'Warteschlange: Schiffe' }).or(page.getByText('Nichts eingereiht.')).first()).toBeVisible();
    await expectMobileLayout(page, width, 'Werft Spionageschiffe');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-64-werft-spionage.png`);
  });

  test('Spezialschiff in der Werft passt auf den Bildschirm (Phase 92)', async ({ page }) => {
    await loadSession(page, specialShipSession().session);
    await openTab(page, 'Werft & Flotte', 'tap');
    await page.getByRole('group', { name: 'Schiffsart' }).getByRole('button', { name: 'Spezial' }).tap();
    const panel = page.getByTestId('special-ship');
    await panel.scrollIntoViewIfNeeded();
    await expect(panel).toContainText('Leitstern');
    await expectMobileLayout(page, width, 'Spezialschiff');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-39-spezialschiff.png`);
  });

  test('Quadranten: Umschalter zeigt je eine Gruppe von Einrichtungen (0.90.1)', async ({ page }) => {
    await startGame(page);
    await openTab(page, 'Quadranten', 'tap');
    const groups = page.getByRole('group', { name: 'Gruppe', exact: true });
    const row = (name: RegExp) => page.getByRole('row', { name });
    await expect(groups.getByRole('button')).toHaveText(['Wirtschaft', 'Flotte', 'Spionage']);
    await expect(groups.getByRole('button', { name: 'Wirtschaft' })).toHaveAttribute('aria-pressed', 'true');
    await expect(row(/Weltraumhafen/)).toBeVisible();
    await expect(row(/^Dock/)).toBeHidden();
    await groups.getByRole('button', { name: 'Spionage' }).tap();
    await expect(row(/Geheimdienstzentrale/)).toBeVisible();
    await expect(row(/Weltraumhafen/)).toBeHidden();
    // Annektieren bleibt bei jeder Gruppe sichtbar
    await expect(page.locator('.panel h2', { hasText: 'Quadranten annektieren' })).toBeVisible();
    await expectMobileLayout(page, width, 'Quadranten Spionage');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-65-quadranten-spionage.png`);
  });

  test('Ausbaustufen passen auf den Bildschirm (Phase 146)', async ({ page }) => {
    await loadSession(page, upgradeSession().session);
    await openTab(page, 'Quadranten', 'tap');
    const upgrades = page.getByTestId('upgrades');
    await upgrades.scrollIntoViewIfNeeded();
    await upgrades.getByRole('row', { name: /^Späher-Station/ }).getByRole('button', { name: 'Ausbauen' }).tap();
    await expect(upgrades).toContainText('Ausbau auf Stufe 2 läuft');
    await expect(upgrades.getByRole('row', { name: /^Dock/ })).toContainText('Es läuft bereits ein Ausbau');
    await expectMobileLayout(page, width, 'Ausbaustufen');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-146-ausbaustufen.png`);
  });

  test('Warteschlangen passen auf den Bildschirm', async ({ page }) => {
    await startGame(page);
    await openTab(page, 'Quadranten', 'tap');
    const groups = page.getByRole('group', { name: 'Gruppe', exact: true });
    for (const [group, name] of [['Flotte', /^Dock/], ['Wirtschaft', /Weltraumhafen/], ['Wirtschaft', /Titanium-Mine/]] as const) {
      await groups.getByRole('button', { name: group }).tap();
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
    await page.getByRole('button', { name: '1× Titanium-Mine ganz nach oben' }).tap();
    await expect(page.getByRole('list', { name: 'Warteschlange: Einrichtungen' }).getByRole('listitem').first()).toContainText('1× Titanium-Mine');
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
    await expect(page.getByRole('list', { name: 'Warteschlange: Forschung' })).toContainText('fertig frühestens in');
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

  test('Gemeinsame Warteschlange passt auf den Bildschirm (Phase 126)', async ({ page }) => {
    await startGame(page);
    await openTab(page, 'Forschung', 'tap');
    await page.getByRole('row', { name: /^Waffentechnologie/ }).getByRole('button', { name: 'Einreihen' }).tap();
    await openTab(page, 'Quadranten', 'tap');
    await page.locator('.panel').filter({ hasText: 'Quadranten annektieren' }).getByRole('button', { name: 'Einreihen' }).tap();
    await openTab(page, 'Warteschlange', 'tap');
    const items = page.getByRole('list', { name: 'Gemeinsame Warteschlange' }).getByRole('listitem');
    await expect(items).toHaveCount(2);
    await expectMobileLayout(page, width, 'Gemeinsame Warteschlange');
    await page.screenshot({ path: `e2e-screenshots/mobile-${test.info().project.name}-${width}-36c-gemeinsame-warteschlange.png`, fullPage: true });
    await page.getByRole('group', { name: 'Reihenfolge' }).getByRole('button', { name: 'Erstes machbares' }).tap();
    await expect(page.getByRole('group', { name: 'Reihenfolge' }).getByRole('button', { name: 'Erstes machbares' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: '1 Quadrant(en) ganz nach oben' }).tap();
    await expect(items.first()).toContainText('1 Quadrant(en)');
    await expectMobileLayout(page, width, 'Gemeinsame Warteschlange, erstes machbares');
  });

  test('Warteschlange per Touch am Griff ziehen (Phase 126)', async ({ page }) => {
    await startGame(page);
    await openTab(page, 'Quadranten', 'tap');
    const groups = page.getByRole('group', { name: 'Gruppe', exact: true });
    for (const [group, name] of [['Flotte', /^Dock/], ['Wirtschaft', /Weltraumhafen/], ['Wirtschaft', /Titanium-Mine/]] as const) {
      await groups.getByRole('button', { name: group }).tap();
      await page.getByRole('row', { name }).getByRole('button', { name: 'Einreihen' }).tap();
    }
    await page.locator('.panel').filter({ hasText: 'Quadranten annektieren' }).getByRole('button', { name: 'Einreihen' }).tap();
    const buildings = page.getByRole('list', { name: 'Warteschlange: Einrichtungen' });
    await expect(buildings.getByRole('listitem')).toHaveCount(3);
    const handle = buildings.getByRole('button', { name: '1× Titanium-Mine verschieben: ziehen oder Pfeiltasten' });
    const box = (await handle.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(MIN_TAP_PX);
    // Nur der Griff fängt Touch ab; die Zeile selbst lässt die Seite scrollen
    await expect(handle).toHaveCSS('touch-action', 'none');
    await expect(buildings.getByRole('listitem').first()).not.toHaveCSS('touch-action', 'none');

    // Art-Panel: Mine per Finger vor das Dock (nur unter den Einrichtungen)
    await touchDrag(page, buildings, '1× Titanium-Mine', '1× Dock', `mobile-${test.info().project.name}-${width}-36d-warteschlange-ziehen`);
    await expect(buildings.getByRole('listitem').first()).toContainText('1× Titanium-Mine');
    await expect(buildings.getByRole('listitem').nth(1)).toContainText('1× Dock');
    await expectMobileLayout(page, width, 'Warteschlange gezogen');

    // Reiter: ganze Liste, die Quadranten vor die Mine
    await openTab(page, 'Warteschlange', 'tap');
    const list = page.getByRole('list', { name: 'Gemeinsame Warteschlange' });
    await expect(list.getByRole('listitem').first()).toContainText('1× Titanium-Mine');
    await touchDrag(page, list, '1 Quadrant(en)', '1× Titanium-Mine', `mobile-${test.info().project.name}-${width}-36e-gemeinsame-warteschlange-ziehen`);
    await expect(list.getByRole('listitem').first()).toContainText('1 Quadrant(en)');
    await expect(list.getByRole('listitem').nth(1)).toContainText('1× Titanium-Mine');
    await expect(list.getByRole('listitem').last()).toContainText('1× Weltraumhafen');
    await expectMobileLayout(page, width, 'Gemeinsame Warteschlange gezogen');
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

  test('Meisterstufen passen auf den Bildschirm (Phase 145)', async ({ page }) => {
    await loadSession(page, masterLevelSession().session);
    await openTab(page, 'Forschung', 'tap');
    await expect(page.getByRole('group', { name: 'Ebene', exact: true }).getByRole('button', { name: 'Ebene 3' })).toHaveAttribute('aria-pressed', 'true');
    const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'Planetare Bollwerke', exact: true }) });
    await expect(row.locator('.research-level')).toHaveText('10 / 10 + M1');
    await expect(row.locator('.research-master-effect')).toBeVisible();
    await row.scrollIntoViewIfNeeded();
    await expectMobileLayout(page, width, 'Meisterstufen');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-145-meisterstufen.png`);
  });

  test('Forschung: Umschalter zeigt je eine Ebene (0.90.1)', async ({ page }) => {
    await startGame(page);
    await openTab(page, 'Forschung', 'tap');
    const tiers = page.getByRole('group', { name: 'Ebene', exact: true });
    const heading = (tier: string) => page.locator('.panel h2', { hasText: tier });
    // Neues Spiel: nur in Ebene 1 ist etwas erforschbar
    await expect(tiers.getByRole('button', { name: 'Ebene 1' })).toHaveAttribute('aria-pressed', 'true');
    await expect(heading('Ebene 1')).toBeVisible();
    await expect(heading('Ebene 2')).toBeHidden();
    await expect(heading('Ebene 3')).toBeHidden();
    await tiers.getByRole('button', { name: 'Ebene 3' }).tap();
    await expect(heading('Ebene 3')).toBeVisible();
    await expect(heading('Ebene 1')).toBeHidden();
    await expectMobileLayout(page, width, 'Forschung Ebene 3');
    await screenshot(page, `e2e-screenshots/mobile-${test.info().project.name}-${width}-63-forschung-ebene.png`);
    // Mit Fortschritt springt der Umschalter auf die höchste Ebene mit Erforschbarem
    await loadSession(page, researchSlotsSession().session);
    await openTab(page, 'Forschung', 'tap');
    await expect(tiers.getByRole('button', { name: 'Ebene 3' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('Forschungsbaum passt auf den Bildschirm', async ({ page }) => {
    await loadSession(page, researchTreeSession().session);
    await openTab(page, 'Forschung', 'tap');
    await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Baum' }).tap();
    const tree = page.getByRole('group', { name: 'Forschungsbaum' });
    await expect(tree.locator('path.research-edge.met')).toHaveCount(5);
    await tree.getByRole('button', { name: /^Kolonialverwaltung/ }).tap();
    await expect(page.locator('table.research-selected td').first()).toHaveText('Kolonialverwaltung');
    // 0.105.0: fehlende Voraussetzung hervorgehoben
    await expect(tree.locator('path[data-edge="settlementLogistics>colonialAdministration"]')).toHaveClass(/missing/);
    await expect(tree.getByRole('button', { name: /^Siedlungslogistik/ })).toHaveClass(/missing/);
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
});
