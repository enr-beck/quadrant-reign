import { mkdirSync, readFileSync } from 'node:fs';
import { expect, type Browser, type Page } from '@playwright/test';
import { RACE_IDS } from '@quadrant-reign/game-core';
import { WEBSITE_PICTURES_DIR, racePicture, websitePicture } from '../build/website';
import { WEBSITE_CROPS, WEBSITE_ICONS, WEBSITE_THEMES, type WebsiteCrop } from '../build/website-texts';
import { SETTINGS_KEY } from '../src/settings';
import { LANGS, shoot, shootTransparent, shotsDir, test } from './load';
import { FLEET_STYLE, iconSvg, SCENE, sceneSvg } from './websiteArt';

/** Bilder für softcapgames.com. Ohne Text eines für alle Sprachen, und dreifach scharf */
test.use({ deviceScaleFactor: 3 });
test.beforeAll(() => mkdirSync(WEBSITE_PICTURES_DIR, { recursive: true }));

/** Startbildschirm im Standard-Theme, mit allen Rassen */
async function openRaces(page: Page) {
  await page.goto('/solo/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', /./);
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ language: 'en', theme: 'blue' })), SETTINGS_KEY);
  await page.reload();
  await expect(page.locator('.race-fleet')).toHaveCount(RACE_IDS.length);
}

test('Website: Flotten aller Rassen', async ({ page }) => {
  await openRaces(page);
  // Ohne Rahmen und runde Ecken: Die Website rundet ihre Bilder selbst. Jede Flotte als Kopie in fester Größe auf ganzen
  // Pixeln oben links, sonst scheinen Rahmen und Ecken der Rassenkarte (Phase 176) am Bildrand durch.
  await page.addStyleTag({ content: '.website-shot { position: fixed; z-index: 99; top: 0; left: 0; width: 360px; height: 108px; max-width: none; margin: 0; border: 0; border-radius: 0; }' });
  for (const id of RACE_IDS) {
    await page.evaluate((race) => {
      document.querySelector('.website-shot')?.remove();
      const copy = document.querySelector(`.race-fleet.race-${race}`)!.cloneNode(true) as SVGElement;
      copy.classList.add('website-shot');
      document.body.append(copy);
    }, id);
    await shoot(page, racePicture(id), page.locator('.website-shot'));
  }
});

test('Website: Embleme der Rassen und Symbole', async ({ page }) => {
  await openRaces(page);
  const emblems = await page.evaluate(
    (ids) =>
      ids.map((id) => {
        const svg = document.querySelector(`.race-title .race-emblem.race-${id}`)!;
        return svg.outerHTML;
      }),
    RACE_IDS,
  );
  // Im Spiel, damit dessen Farben gelten; der Rest der Seite ist für durchsichtigen Grund ausgeblendet
  await page.addStyleTag({
    content: `html, body { background: none !important; } body > :not(.website-shot) { display: none !important; }
.website-shot { position: fixed; top: 0; left: 0; width: 40px; height: 40px; } .website-shot svg { display: block; width: 40px; height: 40px; }`,
  });
  const drawings = [...RACE_IDS.map((id, i) => [`emblem-${id}`, emblems[i]!] as const), ...WEBSITE_ICONS.map((icon) => [`icon-${icon}`, iconSvg(icon)] as const)];
  for (const [name, svg] of drawings) {
    await page.evaluate((html) => {
      document.querySelector('.website-shot')?.remove();
      document.body.insertAdjacentHTML('beforeend', `<div class="website-shot">${html}</div>`);
    }, svg);
    await shootTransparent(page, websitePicture(name), { x: 0, y: 0, width: 40, height: 40 });
  }
});

/** Einfach scharfe Aufnahme von Inhalt in fester Größe */
async function shootContent(browser: Browser, size: { width: number; height: number }, html: string, path: string) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1 });
  try {
    const page = await context.newPage();
    await page.setContent(`<style>body { margin: 0; overflow: hidden; }</style>${html}`);
    await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode())));
    await shoot(page, path);
  } finally {
    await context.close();
  }
}

test('Website: Startszene', async ({ browser }) => {
  const context = await browser.newContext({ viewport: SCENE, deviceScaleFactor: 1 });
  try {
    const page = await context.newPage();
    await openRaces(page);
    await page.addStyleTag({ content: `.website-shot { position: fixed; inset: 0; z-index: 99; } .website-shot > svg:first-child { display: block; }\n${FLEET_STYLE}` });
    await page.evaluate((sky) => {
      const fleet = document.querySelector('.race-fleet.race-terran')!.outerHTML;
      document.body.insertAdjacentHTML('beforeend', `<div class="website-shot">${sky}${fleet}</div>`);
    }, sceneSvg());
    await shoot(page, websitePicture('scene'));
  } finally {
    await context.close();
  }
});

/**
 * Ausschnitte der Screenshots der Anleitung, die vorher in diesem Lauf entstanden sind: links oben im Panel, groß genug
 * zum Lesen. Ändert sich der Aufbau einer Ansicht, hier den Ausschnitt anpassen und das Bild ansehen.
 */
const CROP = { width: 720, height: 540 };
const CROPS: Record<WebsiteCrop, { shot: string; x: number; y: number }> = {
  ranking: { shot: '09-ranking', x: 10, y: 135 },
  report: { shot: '10-reports', x: 10, y: 135 },
  research: { shot: '06-research', x: 10, y: 950 },
};
/** Größe eines Bilds der Collage 18-themes.webp und Abstand dazwischen (GRID_GAP in load.ts) */
const THEME = { width: 640, height: 400, gap: 8, columns: 2 };

for (const lang of LANGS)
  test(`Website: Ausschnitte und Farbschemas (${lang})`, async ({ browser }) => {
    const part = (shot: string, x: number, y: number) =>
      `<img src="data:image/webp;base64,${readFileSync(`${shotsDir(lang)}/${shot}.webp`).toString('base64')}" style="display: block; margin: ${-y}px 0 0 ${-x}px">`;
    for (const name of WEBSITE_CROPS) await shootContent(browser, CROP, part(CROPS[name].shot, CROPS[name].x, CROPS[name].y), websitePicture(`${name}-${lang}`));
    for (const [i, theme] of WEBSITE_THEMES.entries()) {
      const [column, row] = [i % THEME.columns, Math.floor(i / THEME.columns)];
      const html = part('18-themes', column * (THEME.width + THEME.gap), row * (THEME.height + THEME.gap));
      await shootContent(browser, { width: THEME.width, height: THEME.height }, html, websitePicture(`theme-${theme}-${lang}`));
    }
  });
