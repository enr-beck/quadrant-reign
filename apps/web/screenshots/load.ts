import { expect, type Page } from '@playwright/test';
import { SAVE_KEY } from '../src/game/persistence';
import { de } from '../src/i18n/de';
import { en } from '../src/i18n/en';
import type { Language } from '../src/i18n/i18n';
import { LATEST_VERSION, NEWS_SEEN_KEY } from '../src/news';
import { SETTINGS_KEY } from '../src/settings';
import { tabGroupOf, type TabId } from '../src/tabs';
import { createDemoSession } from './demoGame';

/** Je Oberflächensprache ein Satz Screenshots */
export const LANGS = ['en', 'de'] as const satisfies readonly Language[];
export const MESSAGES = { de, en } as const;

/** Zielordner der Doku-Screenshots einer Sprache (relativ zu apps/web) */
export const shotsDir = (lang: Language) => `../../docs/screenshots/${lang}`;

const save = JSON.stringify({ format: 1, savedAt: 0, session: createDemoSession() });

/** Öffnet das Spiel mit der Demo-Partie in der gewählten Sprache, Standard-Theme und gelesenen Neuigkeiten. */
export async function openDemo(page: Page, lang: Language) {
  await page.goto('/');
  await page.evaluate(
    ([saveKey, saveValue, settingsKey, newsKey, version, language]) => {
      localStorage.clear();
      localStorage.setItem(saveKey!, saveValue!);
      localStorage.setItem(settingsKey!, JSON.stringify({ language, theme: 'blue' }));
      localStorage.setItem(newsKey!, version!);
    },
    [SAVE_KEY, save, SETTINGS_KEY, NEWS_SEEN_KEY, LATEST_VERSION, lang],
  );
  await page.reload();
  await expect(page.getByRole('button', { name: MESSAGES[lang].status.nextTickButton })).toBeVisible();
}

const navButton = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name, exact: true });

/**
 * Öffnet einen Reiter. Die Reiter stehen in Gruppen (erste Zeile); ist der Reiter nicht sichtbar,
 * zuerst seine Gruppe öffnen.
 */
export async function openTab(page: Page, lang: Language, id: TabId) {
  const m = MESSAGES[lang];
  const target = navButton(page, m.app.tabs[id]);
  if (!(await target.isVisible())) {
    const group = tabGroupOf(id);
    if (group === null) throw new Error(`Reiter ohne Gruppe: ${id}`);
    await navButton(page, m.app.groups[group]).click();
  }
  await target.click();
}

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
