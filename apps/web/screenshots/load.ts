import { expect, type Page } from '@playwright/test';
import { SAVE_KEY } from '../src/game/persistence';
import { LATEST_VERSION, NEWS_SEEN_KEY } from '../src/news';
import { SETTINGS_KEY } from '../src/settings';
import { createDemoSession } from './demoGame';

/** Zielordner der Doku-Screenshots (relativ zu apps/web) */
export const SHOTS = '../../docs/screenshots';

const save = JSON.stringify({ format: 1, savedAt: 0, session: createDemoSession() });

/** Öffnet das Spiel mit der Demo-Partie, englischer Oberfläche, Standard-Theme und gelesenen Neuigkeiten. */
export async function openDemo(page: Page) {
  await page.goto('/');
  await page.evaluate(
    ([saveKey, saveValue, settingsKey, newsKey, version]) => {
      localStorage.clear();
      localStorage.setItem(saveKey!, saveValue!);
      localStorage.setItem(settingsKey!, JSON.stringify({ language: 'en', theme: 'blue' }));
      localStorage.setItem(newsKey!, version!);
    },
    [SAVE_KEY, save, SETTINGS_KEY, NEWS_SEEN_KEY, LATEST_VERSION],
  );
  await page.reload();
  await expect(page.getByRole('button', { name: /Next tick/ })).toBeVisible();
}

export const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true });

/**
 * Ganze Seite: Fenster auf Seitenhöhe vergrößern statt fullPage. Der Hintergrund ist `fixed` und würde
 * bei fullPage nur in Fensterhöhe gezeichnet.
 */
export async function shootPage(page: Page, path: string) {
  const size = page.viewportSize()!;
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: size.width, height: Math.max(size.height, height) });
  await page.screenshot({ path });
  await page.setViewportSize(size);
}
