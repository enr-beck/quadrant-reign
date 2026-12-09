/**
 * Rendert das App-Symbol (public/icons/icon.svg) als PNG für Manifest und Apple-Geräte.
 * Aufruf nach Änderungen am Symbol: `npm run icons -w apps/web`; die PNGs werden eingecheckt.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const dir = new URL('../public/icons/', import.meta.url);
const svg = readFileSync(new URL('icon.svg', dir), 'utf8');
const SIZES = { 'icon-192.png': 192, 'icon-512.png': 512, 'apple-touch-icon.png': 180 };

const browser = await chromium.launch();
for (const [name, size] of Object.entries(SIZES)) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: fileURLToPath(new URL(name, dir)) });
  await page.close();
}
await browser.close();
console.log('Symbole erzeugt:', Object.keys(SIZES).join(', '));
