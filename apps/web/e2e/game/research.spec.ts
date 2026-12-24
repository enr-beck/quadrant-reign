import { expect, test } from '../test';
import { loadSession, masterLevelSession, researchSlotsSession, researchTreeSession, specialShipSession } from '../fixtures';
import { openTab } from '../nav';
import { startGame, ticks, researchRow } from './helpers';

// Einzelspiel: Forschung
// Rein lokale Tests (eigene Seite, eigener localStorage, kein Server): parallel auf alle Worker verteilen.
// Sonst liefe die ganze Datei in einem Worker und bestimmte die Dauer des Chromium-Jobs in CI.
test.describe.configure({ mode: 'parallel' });

test('Forschungsbaum: Ebenen, Voraussetzungen und Start einer Forschung', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Forschung');
  for (const tier of ['Ebene 1', 'Ebene 2', 'Ebene 3']) {
    await expect(page.locator('.panel h2', { hasText: tier })).toBeVisible();
  }
  // Den Ebenen-Umschalter gibt es nur auf dem Smartphone (0.90.1); am Desktop stehen alle Ebenen untereinander
  await expect(page.getByRole('group', { name: 'Ebene', exact: true })).toBeHidden();
  await expect(page.getByText('Gerade läuft keine Forschung.')).toBeVisible();

  // Ebene 2 ist gesperrt und nennt die fehlende Vorstufe
  const shields = researchRow(page, 'Verstärkte Schilde');
  await expect(shields).toHaveClass(/locked/);
  await expect(shields.locator('td[data-label="Voraussetzung"]')).toHaveText('Verteidigungsgürtel 2');
  await expect(shields.getByRole('button', { name: 'Erforschen' })).toHaveAttribute('title', 'Voraussetzungen noch nicht erfüllt');
  await expect(shields.locator('td[data-label="Stufe"]')).toHaveText('0 / 10');

  // Nach ein paar Ticks reichen die Credits für eine Forschung der Ebene 1
  await ticks(page, 5);
  const drilling = researchRow(page, 'Tiefenbohrer');
  await drilling.getByRole('button', { name: 'Erforschen' }).click();
  await expect(page.locator('.in-progress li')).toHaveText('Tiefenbohrer, Stufe 1 noch 16 Tick(s) Abbrechen');
  await expect(drilling).toHaveClass(/highlight/);
  await page.screenshot({ path: 'e2e-screenshots/06-forschung.png', fullPage: true });
});

test('Forschungsplätze: volle Ebene 3 sperrt neue Forschungen, Aufgeben mit Rückfrage macht einen Platz frei', async ({ page }) => {
  await loadSession(page, researchSlotsSession().session);
  await openTab(page, 'Forschung');
  const tier3 = page.locator('.panel').filter({ has: page.getByRole('heading', { name: 'Ebene 3' }) });
  await expect(tier3.locator('.research-slots')).toHaveText('Plätze: 4 / 4');
  await expect(tier3.locator('.research-slots')).toHaveClass(/full/);
  const salvage = researchRow(page, 'Bergungsteams');
  await expect(salvage).toHaveClass(/locked/);
  await expect(salvage.getByRole('button', { name: 'Erforschen' })).toBeDisabled();
  await expect(salvage.getByRole('button', { name: 'Erforschen' })).toHaveAttribute('title', /Alle Plätze dieser Ebene sind belegt/);
  await expect(salvage.getByRole('button', { name: 'Aufgeben' })).toHaveCount(0);
  // Begonnene lassen sich weiter ausbauen
  await expect(researchRow(page, 'Hyperraumantrieb').getByRole('button', { name: 'Erforschen' })).toBeEnabled();

  const hyperdrive = researchRow(page, 'Hyperraumantrieb');
  await hyperdrive.getByRole('button', { name: 'Aufgeben' }).click();
  await expect(hyperdrive.getByRole('alert')).toHaveText('Hyperraumantrieb (Stufe 3) endgültig aufgeben? Nichts wird erstattet.');
  await page.screenshot({ path: 'e2e-screenshots/62-forschung-aufgeben.png', fullPage: true });
  await hyperdrive.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(hyperdrive).toContainText('3 / 10');

  await hyperdrive.getByRole('button', { name: 'Aufgeben' }).click();
  await hyperdrive.getByRole('button', { name: 'Ja, aufgeben' }).click();
  await expect(hyperdrive).toContainText('0 / 10');
  await expect(hyperdrive.getByRole('button', { name: 'Aufgeben' })).toHaveCount(0);
  await expect(tier3.locator('.research-slots')).toHaveText('Plätze: 3 / 4');
  await expect(salvage.getByRole('button', { name: 'Erforschen' })).toBeEnabled();
  await salvage.getByRole('button', { name: 'Erforschen' }).click();
  await expect(tier3.locator('.research-slots')).toHaveText('Plätze: 4 / 4');
  await expect(researchRow(page, 'Hyperraumantrieb').getByRole('button', { name: 'Erforschen' })).toBeDisabled();

  // Im Baum: volle Ebene, gesperrte Knoten
  await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Baum' }).click();
  const tree = page.getByRole('group', { name: 'Forschungsbaum' });
  await expect(tree.locator('.research-slots[data-tier="3"]')).toHaveText('Plätze: 4 / 4');
  await expect(tree.getByRole('button', { name: /^Hyperraumantrieb/ })).toHaveClass(/full/);
  await expect(tree.getByRole('button', { name: /^Hyperraumantrieb/ })).toHaveAttribute('title', /\nAlle Plätze der Ebene belegt$/);
  await page.screenshot({ path: 'e2e-screenshots/63-forschungsbaum-plaetze.png', fullPage: true });
});

test('Forschung als Baum: Linien zeigen erfüllte und offene Voraussetzungen, Auswahl startet Forschung', async ({ page }) => {
  await loadSession(page, researchTreeSession().session);
  await openTab(page, 'Forschung');
  const views = page.getByRole('group', { name: 'Ansicht' });
  await expect(views.getByRole('button', { name: 'Tabelle' })).toHaveAttribute('aria-pressed', 'true');
  await views.getByRole('button', { name: 'Baum' }).click();

  const tree = page.getByRole('group', { name: 'Forschungsbaum' });
  for (const tier of ['Ebene 1', 'Ebene 2', 'Ebene 3']) await expect(tree.getByRole('heading', { name: tier })).toBeVisible();
  // 25 Voraussetzungen (Phase 89: Tiefenbohrer 3 → Nexium-Synthese, Phase 92: Nexium-Synthese 2 → Sonderprojekte, 0.105.0: Wirtschaftsentwicklung 2 → Nexium-Synthese):
  // erfüllt sind Tiefenbohrer 2 (dreimal) und Wirtschaftsentwicklung 2 (Siedlungslogistik, Nexium-Synthese)
  await expect(tree.locator('path.research-edge')).toHaveCount(25);
  await expect(tree.locator('path.research-edge.met')).toHaveCount(5);
  for (const edge of ['deepDrilling>modularShipyards', 'deepDrilling>extendedCapacity', 'deepDrilling>dockExtension', 'economicDevelopment>settlementLogistics', 'economicDevelopment>nexiumSynthesis']) {
    await expect(tree.locator(`path[data-edge="${edge}"]`)).toHaveClass(/met/);
  }
  await expect(tree.locator('path[data-edge="modularShipyards>hyperdrive"]')).not.toHaveClass(/met/);
  await expect(tree.locator('path[data-edge="settlementLogistics>pioneerProgram"]')).not.toHaveClass(/met/);
  await expect(tree.locator('path[data-edge="settlementLogistics>colonialAdministration"]')).not.toHaveClass(/met/);
  // Phase 58: Die Ebene-2-Sackgassen führen jetzt zu neuen Ebene-3-Forschungen
  for (const edge of [
    'reinforcedShields>planetaryBulwarks', 'extendedCapacity>planetaryBulwarks', 'reinforcedShields>salvageTeams', 'weaponTech>salvageTeams',
    'dockExtension>carrierDocks', 'extendedCapacity>carrierDocks', 'weaponTech>invasionDoctrine', 'reinforcedShields>invasionDoctrine',
  ]) {
    await expect(tree.locator(`path[data-edge="${edge}"]`)).not.toHaveClass(/met/);
  }

  const node = (name: string) => tree.getByRole('button', { name: new RegExp(`^${name}`) });
  await expect(node('Hyperraumantrieb')).toHaveClass(/locked/);
  for (const name of ['Planetare Bollwerke', 'Bergungsteams', 'Orbitale Trägerdocks', 'Invasionsdoktrin']) await expect(node(name)).toHaveClass(/locked/);
  await expect(node('Modulare Werften')).toHaveClass(/open/);
  await expect(node('Modulare Werften')).toContainText('1 / 10');
  // Kosten der nächsten Stufe stehen im Knoten, auch bei gesperrten Forschungen
  // ab 100.000 abgekürzt (0.61.1), z. B. „187,5 k Cr“
  await expect(node('Modulare Werften').locator('.research-node-cost')).toHaveText(/^[\d.,]+(\s[kMBTQ])? Cr$/);
  await expect(node('Hyperraumantrieb').locator('.research-node-cost')).toHaveText(/^[\d.,]+(\s[kMBTQ])? Cr$/);

  // Auswahl zeigt die Zeile mit Kosten und Knöpfen darunter
  await node('Hyperraumantrieb').click();
  const selected = page.locator('table.research-selected tbody tr');
  await expect(selected.locator('td').first()).toHaveText('Hyperraumantrieb');
  await expect(selected.locator('td[data-label="Voraussetzung"]')).toHaveText('Modulare Werften 3');
  await expect(selected.getByRole('button', { name: 'Erforschen' })).toBeDisabled();
  // 0.105.0: fehlende Voraussetzung und ihre Linie sind hervorgehoben
  await expect(tree.locator('path[data-edge="modularShipyards>hyperdrive"]')).toHaveClass(/missing/);
  await expect(node('Modulare Werften')).toHaveClass(/missing/);
  await expect(tree.locator('.research-node.missing')).toHaveCount(1);
  // auch über mehrere Stufen: Sonderprojekte ← Nexium-Synthese ← Tiefenbohrer
  await node('Sonderprojekte').click();
  for (const edge of ['nexiumSynthesis>specialProjects', 'deepDrilling>nexiumSynthesis']) await expect(tree.locator(`path[data-edge="${edge}"]`)).toHaveClass(/missing/);
  await expect(tree.locator('path[data-edge="economicDevelopment>nexiumSynthesis"]')).not.toHaveClass(/missing/);
  for (const name of ['Nexium-Synthese', 'Tiefenbohrer']) await expect(node(name)).toHaveClass(/missing/);
  await expect(node('Modulare Werften')).not.toHaveClass(/missing/);
  await page.screenshot({ path: 'e2e-screenshots/105-forschungsbaum-fehlend.png', fullPage: true });
  await node('Modulare Werften').click();
  await expect(tree.locator('.research-node.missing')).toHaveCount(0);
  await selected.getByRole('button', { name: 'Erforschen' }).click();
  await expect(node('Modulare Werften')).toHaveClass(/running/);
  await page.screenshot({ path: 'e2e-screenshots/61-forschungsbaum.png', fullPage: true });

  // Die Wahl der Ansicht bleibt nach dem Neuladen erhalten
  await page.reload();
  await openTab(page, 'Forschung');
  await expect(page.getByRole('group', { name: 'Forschungsbaum' })).toBeVisible();
});

test('Sonderprojekte nennen das Spezialschiff der eigenen Rasse mit Fähigkeit (Phase 102)', async ({ page }) => {
  await loadSession(page, specialShipSession(false).session);
  await openTab(page, 'Forschung');
  const row = researchRow(page, 'Sonderprojekte');
  await expect(row).toContainText('Schaltet das Spezialschiff deiner Rasse frei, Leitstern: ');
  await expect(row).toContainText('Angriff und Verteidigung der Flotte');
});

test('Forschung: Tooltip an den Kosten nennt Grundkosten, Stufe, Nexium und Dauer (0.90.0)', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Forschung');
  const tip = page.getByRole('tooltip');
  await researchRow(page, 'Tiefenbohrer').getByRole('button', { name: /Kosten Tiefenbohrer: [\d.]+ Cr – Zusammensetzung anzeigen$/ }).hover();
  await expect(tip).toContainText(/Grundkosten Ebene 1: [\d.]+ Credits/);
  await expect(tip).toContainText(/Stufe 1: [\d.]+ Credits/);
  await expect(tip).toContainText(/Dauer: \d+ T/);
  await page.mouse.move(0, 0);
  await expect(tip).toHaveCount(0);
  const tier3 = page.locator('.panel', { has: page.locator('h2', { hasText: 'Ebene 3' }) });
  await tier3.getByRole('button', { name: /– Zusammensetzung anzeigen$/ }).first().hover();
  await expect(tip).toContainText('Ab Stufe 6 kostet jede Stufe zusätzlich Nexium.');
  await tip.screenshot({ path: 'e2e-screenshots/research-cost-tooltip.png' });
});

test('Zusatzgrafiken für Forschungen: in der Tabelle je Forschung, im Baum je Knoten und bei der gewählten Forschung (0.90.1/0.90.2)', async ({ page }) => {
  await loadSession(page, researchTreeSession().session);
  await openTab(page, 'Forschung');
  const arts = page.getByTestId('research-art');
  await expect(arts).toHaveCount(23);
  // Grafik verborgen: der Zellname bleibt der Forschungsname
  await expect(researchRow(page, 'Tiefenbohrer').getByTestId('research-art')).toHaveCount(1);
  await page.screenshot({ path: 'e2e-screenshots/90-forschung-grafiken.png', fullPage: true });

  await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Baum' }).click();
  const tree = page.getByRole('group', { name: 'Forschungsbaum' });
  await tree.locator('[data-research="hyperdrive"]').click();
  // je Knoten ein Vorschaubild (0.90.2), dazu das große Bild der gewählten Forschung
  await expect(tree.getByTestId('research-art')).toHaveCount(23);
  // Das Bild ist dekorativ: der Knoten heißt weiter nach der Forschung
  await expect(tree.getByRole('button', { name: /^Hyperraumantrieb/ })).toHaveAttribute('aria-pressed', 'true');
  // Bild allein links; rechts daneben oben der Name, darunter Stufe und Kosten in einer Zeile
  const hyper = tree.locator('[data-research="hyperdrive"]');
  const thumb = (await hyper.getByTestId('research-art').boundingBox())!;
  expect(Math.round(thumb.width)).toBe(48);
  const name = (await hyper.locator('.research-node-name').boundingBox())!;
  const level = (await hyper.locator('.research-node-level').boundingBox())!;
  const cost = (await hyper.locator('.research-node-cost').boundingBox())!;
  for (const box of [name, level, cost]) expect(box.x).toBeGreaterThanOrEqual(thumb.x + thumb.width);
  expect(Math.round(level.x)).toBe(Math.round(name.x));
  expect(level.y).toBeGreaterThanOrEqual(name.y + name.height - 1);
  expect(cost.x).toBeGreaterThan(level.x + level.width);
  expect(Math.abs(cost.y + cost.height / 2 - (level.y + level.height / 2))).toBeLessThan(6);
  await expect(arts).toHaveCount(24);
  await expect(page.locator('table.research-selected').getByTestId('research-art')).toHaveCount(1);
  await page.locator('table.research-selected').screenshot({ path: 'e2e-screenshots/90-forschung-baum-grafik.png' });
  await tree.screenshot({ path: 'e2e-screenshots/90-forschung-baum-vorschaubilder.png' });
});

test('Meisterstufen: Stufe, Wirkung und Nexium-Kosten über Stufe 10, Start und Tooltip im Baum (Phase 145)', async ({ page }) => {
  await loadSession(page, masterLevelSession().session);
  await openTab(page, 'Forschung');
  const tier3 = page.locator('.panel', { has: page.locator('h2', { hasText: 'Ebene 3' }) });
  await expect(tier3.locator('.research-master-note')).toContainText('Ausgenommen: Spurenanalyse, Hyperraumantrieb, Sonderprojekte');
  const bulwarks = researchRow(page, 'Planetare Bollwerke');
  await expect(bulwarks.locator('.research-level')).toHaveText('10 / 10 + M1');
  await expect(bulwarks.locator('.research-master-effect')).toHaveText('Meisterstufe: +0,35 Verteidigung je Quadrant und Stufe');
  await expect(researchRow(page, 'Invasionsdoktrin').locator('.research-master-effect')).toContainText(/^Meisterstufe: \+0,15\s% der Quadranten des Ziels bei Eroberung pro Stufe, zusammen höchstens 3\s%$/);
  // nur Nexium, keine „0 Cr“
  await expect(bulwarks.locator('.cost')).toContainText('14.000');
  await expect(bulwarks.locator('.cost')).not.toContainText(/^0/);
  const tip = page.getByRole('tooltip');
  await bulwarks.getByRole('button', { name: /– Zusammensetzung anzeigen$/ }).hover();
  await expect(tip).toContainText('Meisterstufe 2: 14.000 Nexium, keine Credits');
  await expect(tip).toContainText('Dauer: 24 T');
  await tip.screenshot({ path: 'e2e-screenshots/145-meisterstufe-kosten.png' });
  await page.mouse.move(0, 0);
  await bulwarks.getByRole('button', { name: 'Erforschen' }).click();
  await expect(bulwarks).toHaveClass(/highlight/);
  await expect(page.getByText('Planetare Bollwerke, Meisterstufe 2')).toBeVisible();
  await page.screenshot({ path: 'e2e-screenshots/145-meisterstufen.png', fullPage: true });

  await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Baum' }).click();
  const node = page.locator('.research-node[data-research="planetaryBulwarks"]');
  await expect(node.locator('.research-node-level')).toHaveText('10 / 10 + M1');
  await expect(node).toHaveAttribute('title', /^\+1 Verteidigung je Quadrant und Stufe\nMeisterstufe: \+0,35 Verteidigung je Quadrant und Stufe\nLäuft gerade$/);
  await expect(page.locator('.research-node[data-research="deepDrilling"]')).toHaveAttribute('title', /^\+5\s% Minen-Einnahmen/);
});
