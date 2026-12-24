import { test } from '../test';
import { expectAccessibleView } from '../axe';
import { openTab } from '../nav';
import { expectMobileLayout, forEachWidth, startGame, TABS } from './helpers';

/** Barrierefreiheit auf dem Smartphone (Phase 168): dieselben axe-Regeln wie am Desktop (accessibility.spec.ts). */
forEachWidth((width) => {
  test('Jede Ansicht hat eine h1, lesbaren Text und passende Namen der Kennzahlen (Phase 168)', async ({ page }) => {
    await startGame(page);
    for (const tab of TABS) {
      await openTab(page, tab, 'tap');
      await expectAccessibleView(page, tab);
    }
    // Gesperrte Forschungen zeigt das Smartphone erst in den höheren Ebenen
    await openTab(page, 'Forschung', 'tap');
    for (const tier of ['Ebene 2', 'Ebene 3']) {
      await page.getByRole('group', { name: 'Ebene', exact: true }).getByRole('button', { name: tier }).tap();
      await expectAccessibleView(page, 'Forschung');
    }
    await expectMobileLayout(page, width, 'Forschung, Ebene 3');
  });
});
