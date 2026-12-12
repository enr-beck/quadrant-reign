/** Gemeinsame Helfer der Einzelspieler-Tests unter e2e/game/ (früher oben in game.spec.ts). */
import { expect } from '../test';
import type { Locator, Page } from '@playwright/test';
import { nextTick, startLocalGame } from '../nav';

/** Startet ein neues Spiel mit festem Seed (reproduzierbar). */
export const startGame = (page: Page, race = 'Drakoniden', seed = '7') => startLocalGame(page, { name: 'E2E-Imperium', race, seed });

export const stat = (page: Page, label: string) =>
  page.locator('.stat').filter({ has: page.locator('.label', { hasText: new RegExp('^' + label + '$') }) }).locator('.value');

/**
 * Prüft, ob eine Zahl mit so vielen Stellen ganz ins Eingabefeld passt (Zahlenfelder zeigen keine Tausenderpunkte):
 * Textbreite in der Schrift des Feldes ≤ Innenbreite abzüglich Platz für die Pfeile des Zahlenfelds.
 */
export async function expectFitsDigits(input: Locator, digits: number) {
  const fits = await input.evaluate((el, n) => {
    const cs = getComputedStyle(el);
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.font = cs.font;
    const text = '9'.repeat(n);
    const inner = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 20;
    return ctx.measureText(text).width <= inner;
  }, digits);
  expect(fits, `${digits}-stellige Zahl passt ins Feld`).toBe(true);
}

export async function ticks(page: Page, n: number) {
  for (let i = 0; i < n; i++) await nextTick(page);
}

export const panel = (page: Page, title: string) => page.locator('.panel', { has: page.getByRole('heading', { name: title, exact: true }) });

/** Zeile einer Forschung: über die erste Zelle, weil andere Zeilen den Namen als Voraussetzung nennen. */
export function researchRow(page: Page, name: string): Locator {
  return page.getByRole('row').filter({ has: page.getByRole('cell', { name, exact: true }) });
}

/** Klickt „Max“ in einer Zeile und prüft, dass das Feld den im Tooltip genannten Höchstwert übernimmt. */
export async function pickMax(scope: Locator, field: string): Promise<number> {
  const max = scope.getByRole('button', { name: `Höchstwert für ${field}` });
  await expect(max).toHaveAttribute('title', /^Höchstens [\d.]+ möglich$/);
  const possible = Number((await max.getAttribute('title'))!.replace(/\D/g, ''));
  await max.click();
  await expect(scope.getByLabel(field, { exact: true })).toHaveValue(String(possible));
  return possible;
}

export async function expectNoMax(scope: Locator, field: string) {
  const max = scope.getByRole('button', { name: `Höchstwert für ${field}` });
  await expect(max).toBeDisabled();
  await expect(max).toHaveAttribute('title', 'Derzeit nicht möglich');
}
