import { writeFileSync } from 'node:fs';
import { expect, test as base, type Locator, type Page } from '@playwright/test';
import { SAVE_KEY } from '../src/game/persistence';
import { de } from '../src/i18n/de';
import { en } from '../src/i18n/en';
import type { ContentLanguage as Language } from '../src/i18n/i18n';
import { LATEST_VERSION, NEWS_SEEN_KEY } from '../src/news';
import { SETTINGS_KEY } from '../src/settings';
import { tabGroupOf, type TabId } from '../src/tabs';
import { DEFAULT_THEME, type ThemeId } from '../src/theme/themes';
import { createDemoSession } from './demoGame';

/**
 * Fester Zufall in der Seite: `Math.random` wird vor jedem Laden durch mulberry32 mit festem Startwert ersetzt.
 * Sonst würfelt z. B. der Startbildschirm bei jedem Lauf ein anderes Wappen (`randomEmblem`), und `01-start.webp`
 * ändert sich ohne echte Änderung der Darstellung. Nur hier im Screenshot-Skript, nicht im Spiel.
 */
export function seedRandom(seed = 20261213) {
  let a = seed;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(seedRandom, undefined);
    await use(page);
  },
});

/** Je Oberflächensprache ein Satz Screenshots */
export const LANGS = ['en', 'de'] as const satisfies readonly Language[];
export const MESSAGES = { de, en } as const;

/** Zielordner der Doku-Screenshots einer Sprache (relativ zu apps/web) */
export const shotsDir = (lang: Language) => `../../docs/screenshots/${lang}`;

/**
 * Qualität der WebP-Screenshots (0–1). WebP statt PNG hält das Repo klein (etwa ein Drittel der Größe);
 * 0.85 lässt Schrift und Linien scharf.
 */
const WEBP_QUALITY = 0.85;
/** Abstand zwischen den Bildern einer Collage (Pixel, transparent) */
const GRID_GAP = 8;

/**
 * Speichert ein PNG als WebP. Playwright kann nur PNG und JPEG aufnehmen, deshalb wandelt der Browser
 * selbst um (Canvas in einer leeren Seite, unabhängig vom Spiel).
 */
async function saveWebp(page: Page, png: Buffer | Buffer[], path: string, columns = 1) {
  if (!path.endsWith('.webp')) throw new Error(`Screenshots als .webp ablegen: ${path}`);
  const pngs = Array.isArray(png) ? png : [png];
  const blank = await page.context().newPage();
  try {
    const webp = await blank.evaluate(
      async ([list, quality, cols, gap]) => {
        // Mehrere Bilder als Raster in halber Größe (Collage), ein Bild unverändert
        const imgs = await Promise.all(
          list.map(async (b64) => {
            const img = new Image();
            img.src = `data:image/png;base64,${b64}`;
            await img.decode();
            return img;
          }),
        );
        const scale = imgs.length > 1 ? 0.5 : 1;
        const w = Math.round(imgs[0]!.naturalWidth * scale);
        const h = Math.round(imgs[0]!.naturalHeight * scale);
        const rows = Math.ceil(imgs.length / cols);
        const pad = imgs.length > 1 ? gap : 0;
        const canvas = document.createElement('canvas');
        canvas.width = cols * w + (cols - 1) * pad;
        canvas.height = rows * h + (rows - 1) * pad;
        const ctx = canvas.getContext('2d')!;
        imgs.forEach((img, i) => ctx.drawImage(img, (i % cols) * (w + pad), Math.floor(i / cols) * (h + pad), w, h));
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
        if (!blob || blob.type !== 'image/webp') throw new Error('Browser kann kein WebP erzeugen');
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let bin = '';
        for (const b of bytes) bin += String.fromCharCode(b);
        return btoa(bin);
      },
      [pngs.map((p) => p.toString('base64')), WEBP_QUALITY, columns, GRID_GAP] as const,
    );
    writeFileSync(path, Buffer.from(webp, 'base64'));
  } finally {
    await blank.close();
  }
}

/**
 * Der Hinweis auf neue Erfolge (0.114.0) erscheint in jeder frisch geladenen Partie und läge auf allen Bildern über
 * dem Inhalt. Nur während der Aufnahme ausblenden.
 */
export const SHOT_STYLE = '[data-testid="achievement-toast"] { display: none !important; }';

/** Screenshot des sichtbaren Fensters bzw. eines Elements als WebP */
export async function shoot(page: Page, path: string, target: Page | Locator = page, clip?: { x: number; y: number; width: number; height: number }) {
  await saveWebp(page, await (clip ? page.screenshot({ clip, style: SHOT_STYLE }) : target.screenshot({ style: SHOT_STYLE })), path);
}

/** Ausschnitt des Fensters mit durchsichtigem Grund (kleine Zeichnungen für die Website) */
export async function shootTransparent(page: Page, path: string, clip: { x: number; y: number; width: number; height: number }) {
  await saveWebp(page, await page.screenshot({ clip, omitBackground: true }), path);
}

/** Mehrere PNG-Aufnahmen als Raster in halber Größe in einem WebP (z. B. dieselbe Ansicht in mehreren Themes) */
export async function shootGrid(page: Page, path: string, pngs: Buffer[], columns: number) {
  await saveWebp(page, pngs, path, columns);
}

const save = JSON.stringify({ format: 1, savedAt: 0, session: createDemoSession() });

/** Öffnet das Spiel mit der Demo-Partie in der gewählten Sprache, dem Theme (Standard: blau) und gelesenen Neuigkeiten. */
export async function openDemo(page: Page, lang: Language, theme: ThemeId = DEFAULT_THEME) {
  await page.goto('/solo/');
  // Erst den Start der Seite abwarten: Sie speichert dabei ihre Einstellungen (useSettings) und überschrieb sonst
  // manchmal die hier gesetzten mit dem Theme der vorigen Aufnahme (Collage 18-themes, 0.112.4).
  await expect(page.locator('html')).toHaveAttribute('data-theme', /./);
  await page.evaluate(
    ([saveKey, saveValue, settingsKey, newsKey, version, language, themeId]) => {
      localStorage.clear();
      localStorage.setItem(saveKey!, saveValue!);
      localStorage.setItem(settingsKey!, JSON.stringify({ language, theme: themeId }));
      localStorage.setItem(newsKey!, version!);
    },
    [SAVE_KEY, save, SETTINGS_KEY, NEWS_SEEN_KEY, LATEST_VERSION, lang, theme],
  );
  await page.reload();
  await expect(page.getByRole('button', { name: MESSAGES[lang].status.nextTickButton })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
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
  // Reiter laden als eigene Chunks nach (0.90.0): warten, bis die Ansicht gerendert ist
  await expect(page.locator(`main .view[data-view="${m.app.tabs[id]}"]`)).toBeAttached();
}

/**
 * Ganze Seite: Fenster auf Seitenhöhe vergrößern statt fullPage. Der Hintergrund ist `fixed` und würde
 * bei fullPage nur in Fensterhöhe gezeichnet.
 */
export async function shootPage(page: Page, path: string) {
  const size = page.viewportSize()!;
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: size.width, height: Math.max(size.height, height) });
  await shoot(page, path);
  await page.setViewportSize(size);
}
