import { expect, test } from '../test';
import type { Page } from '@playwright/test';
import { startLocalGame } from '../nav';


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
export const WIDTHS = { chromium: [412, 360], webkit: [390, 375] } as const;
/** Kleinere Schrift in Eingabefeldern lässt iOS-Safari beim Antippen hineinzoomen */
export const MIN_INPUT_FONT_PX = 16;
export const MIN_TAP_PX = 40;
export const TABS = ['Kommandozentrale', 'Quadranten', 'Werft & Flotte', 'Forschung', 'Markt', 'Galaxie', 'Kampfrechner', 'Rangliste', 'Erfolge', 'Berichte', 'Hilfe', 'Neuigkeiten'] as const;


export const startGame = (page: Page) => startLocalGame(page, { how: 'tap' });

export interface LayoutReport {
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

/** Schmuck, der absichtlich über den Bildrand fliegt (Schlitten, Flotten, Funken). Ob er die Seite verbreitert, zeigt weiterhin pageWidth. */
const FLYING_DECORATION = '.winter-sleigh, .egg-fleet, .egg-sparks';

export async function layoutReport(page: Page, width: number): Promise<LayoutReport> {
  return page.evaluate(([minTap, minFont, edge, flying]) => {
    const describe = (el: Element) =>
      `${el.tagName.toLowerCase()}${el.getAttribute('class') ? '.' + String(el.getAttribute('class')).trim().replace(/\s+/g, '.') : ''} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}"`;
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
      // rechter und (seit 0.90.0) linker Rand: justify-content: flex-end schiebt zu breiten Inhalt sonst unbemerkt nach links hinaus
      // Teile einer SVG-Grafik schneidet ihr <svg> ab (overflow nicht visible, z. B. die Heimatwelt am linken Bildrand seit 0.90.6): dort zählt nur das <svg> selbst
      const clippedBySvg = el instanceof SVGElement && !(el instanceof SVGSVGElement) && !!el.ownerSVGElement && getComputedStyle(el.ownerSVGElement).overflow !== 'visible';
      if (box.width > 0 && !clippedBySvg && (box.right + window.scrollX > edge + 0.5 || box.left + window.scrollX < -0.5) && !el.closest('.tab-list') && !el.closest(flying)) {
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
  }, [MIN_TAP_PX, MIN_INPUT_FONT_PX, width, FLYING_DECORATION] as const);
}

/** Browser-Grenze für Screenshots in Gerätepixeln */
export const MAX_SCREENSHOT_PX = 32_767;

/**
 * Ganzseitiger Screenshot, solange er in die Grenze der Browser passt, sonst nur der sichtbare Ausschnitt.
 * Lange Ansichten (z. B. Forschung als Karten auf dem iPhone mit dreifacher Pixeldichte) brächen sonst ab;
 * das Layout prüft expectMobileLayout ohnehin über die ganze Seite.
 */
export async function screenshot(page: Page, path: string) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight * window.devicePixelRatio);
  await page.screenshot({ path, fullPage: height < MAX_SCREENSHOT_PX });
}

/**
 * Wartet, bis das Layout steht (bis 5 s): Diagramme starten mit einer Standardbreite und messen sich erst nach
 * dem ersten Zeichnen (ResizeObserver). Bleibt ein Fehler, meldet der Test den letzten Bericht.
 */
export async function expectMobileLayout(page: Page, width: number, where: string) {
  await expect(async () => {
    const report = await layoutReport(page, width);
    expect(report, where).toEqual({ innerWidth: width, pageWidth: width, scrollers: [], overflowing: [], smallTargets: [], zoomingInputs: [], nativeSelects: [], beyondEdge: [] });
  }).toPass({ timeout: 5_000 });
}

/** Legt für jede Breite aus WIDTHS eine Gruppe „Smartphone <Breite> px“ an; Breiten der anderen Engine werden übersprungen (playwright.config.ts filtert sie zusätzlich per grepInvert aus). */
export function forEachWidth(body: (width: number) => void) {
  for (const width of [...WIDTHS.chromium, ...WIDTHS.webkit]) {
    test.describe(`Smartphone ${width} px`, () => {
      test.use({ viewport: { width, height: 800 } });
      test.skip(({ browserName }) => !(WIDTHS[browserName as keyof typeof WIDTHS] as readonly number[] | undefined)?.includes(width), 'andere Engine');

      body(width);
    });
  }
}
