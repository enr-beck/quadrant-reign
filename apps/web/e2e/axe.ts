/** Prüfung der Barrierefreiheit mit axe-core für die Browser-Tests (Phase 168). */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Page } from '@playwright/test';
import type { AxeResults, RunOptions } from 'axe-core';
import { expect } from './test';

const AXE_SOURCE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

/** Verstöße gegen die genannten axe-Regeln als lesbare Zeilen; `selector` prüft nur diesen Teil der Seite. */
export async function axeViolations(page: Page, rules: string[], selector = 'html'): Promise<string[]> {
  if (!(await page.evaluate(() => 'axe' in window))) await page.evaluate(AXE_SOURCE);
  return page.evaluate(
    async ([ids, scope]) => {
      const { axe } = window as unknown as { axe: { run: (context: string, options: RunOptions) => Promise<AxeResults> } };
      const { violations } = await axe.run(scope, { runOnly: { type: 'rule', values: ids } });
      return violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)} – ${n.any[0]?.message ?? v.help}`));
    },
    [rules, selector] as const,
  );
}

/**
 * Prüft die offene Ansicht: genau eine `h1` mit dem Namen des Reiters, ausreichender Kontrast (4,5 für normalen Text)
 * und Knöpfe mit erklärtem Wert, deren zugänglicher Name den sichtbaren Wert enthält.
 */
export async function expectAccessibleView(page: Page, title: string): Promise<void> {
  await expect(page.getByRole('heading', { level: 1 }), `${title}: h1`).toHaveText([title]);
  expect(await axeViolations(page, ['page-has-heading-one', 'color-contrast']), title).toEqual([]);
  if ((await page.locator('.value-tip-button:visible').count()) > 0) {
    expect(await axeViolations(page, ['label-content-name-mismatch', 'button-name'], '.value-tip-button'), `${title}: Labels`).toEqual([]);
  }
}
