import { expect } from '@playwright/test';
import { SETTINGS_KEY } from '../src/settings';
import type { ThemeId } from '../src/theme/themes';
import { LANGS, MESSAGES, openDemo, openTab, shoot, shootGrid, shootPage, shotsDir, SHOT_STYLE, test } from './load';

/** Themes der Collage: drei dunkle mit verschiedenen Akzentfarben und das helle, damit die Unterschiede sichtbar sind */
const COLLAGE_THEMES: readonly ThemeId[] = ['blue', 'imperial', 'terminal', 'light'];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Fester Textanfang einer Meldung, z. B. „Angriff auf “ aus attackRepelled(name) */
const prefixOf = (text: (name: string, ...rest: never[]) => string) => text('\u0000').split('\u0000')[0]!;

for (const lang of LANGS) {
  const m = MESSAGES[lang];
  const SHOTS = shotsDir(lang);

  test(`Startbildschirm (${lang})`, async ({ page }) => {
    await page.goto('/solo/');
    await page.evaluate(
      ([key, language]) => {
        localStorage.clear();
        localStorage.setItem(key!, JSON.stringify({ language, theme: 'blue' }));
      },
      [SETTINGS_KEY, lang],
    );
    await page.reload();
    await page.getByLabel(m.newGame.name).fill('Nova Dominion');
    // Weißes Symbol: Das gewürfelte Wappen (rotes Feld, magentafarbenes Symbol) ließ die Symbol-Kacheln leer aussehen.
    await page.getByRole('button', { name: `${m.emblem.symbolColor}: ${m.emblem.colors[10]}`, exact: true }).click();
    // Die ganze Seite wäre über 3000 px hoch: Kopf, Rassen und Wappen als eigene Bilder.
    // Der Klick auf die Wappenfarbe hat nach unten gescrollt.
    await page.evaluate(() => window.scrollTo(0, 0));
    await shoot(page, `${SHOTS}/01-start.webp`);
    await shoot(page, `${SHOTS}/14-races.webp`, page.locator('fieldset.races'));
    await shoot(page, `${SHOTS}/15-emblem.webp`, page.locator('fieldset.emblem-editor'));
  });

  test(`Themes (${lang})`, async ({ page }) => {
    const pngs: Buffer[] = [];
    for (const theme of COLLAGE_THEMES) {
      await openDemo(page, lang, theme);
      pngs.push(await page.screenshot({ style: SHOT_STYLE }));
    }
    await shootGrid(page, `${SHOTS}/18-themes.webp`, pngs, 2);
  });

  test(`Ansichten einer laufenden Partie (${lang})`, async ({ page }) => {
    await openDemo(page, lang);

    await shootPage(page, `${SHOTS}/02-command-center.webp`);
    const history = page.locator('.panel').filter({ has: page.getByRole('heading', { name: m.overview.history.title }) });
    await history.getByRole('button', { name: m.overview.history.metrics.rank }).click();
    await shoot(page, `${SHOTS}/03-history-rank.webp`, history);

    const views = [
      ['quadrants', '04-quadrants'],
      ['shipyard', '05-shipyard'],
      ['research', '06-research'],
      ['market', '07-market'],
      ['galaxy', '08-galaxy'],
      ['ranking', '09-ranking'],
    ] as const;
    for (const [id, file] of views) {
      await openTab(page, lang, id);
      // Galaxie: Angriffsformular für das erste Ziel geöffnet, alle Schiffe gewählt
      if (id === 'galaxy') {
        await page.getByRole('button', { name: m.galaxy.attack, exact: true }).first().click();
        // Reine Verteidigungsschiffe haben keinen Angriff; ihr „Alle“ ist deaktiviert
        const all = page.getByRole('button', { name: m.galaxy.all, exact: true }).and(page.locator(':enabled'));
        for (let i = 0; i < (await all.count()); i++) await all.nth(i).click();
      }
      await shootPage(page, `${SHOTS}/${file}.webp`);
    }

    // Berichte: nur Kämpfe, mit aufgeklapptem eigenen (gewonnenen) Kampfbericht
    await openTab(page, lang, 'reports');
    await page.getByRole('button', { name: m.reports.filters.combat, exact: true }).click();
    // Seit 0.63.4 steht das Ergebnis-Icon (z. B. „Für dich verloren“) vor dem Text
    const ownAttack = new RegExp(`^T\\d+ (?:.+ )?${escape(prefixOf(m.events.attackWon))}`);
    await page.getByRole('button', { name: ownAttack }).first().click();
    await shootPage(page, `${SHOTS}/10-reports.webp`);

    // Kampfrechner mit dem Gegner aus dem ersten Aufklärungsbericht
    await openTab(page, lang, 'calculator');
    await page.locator('.calc-source select').selectOption({ index: 1 });
    await expect(page.locator('table.calc-enemy-ships')).toBeVisible();
    await page.getByRole('button', { name: m.calculator.minimumFleet, exact: true }).click();
    await shootPage(page, `${SHOTS}/16-calculator.webp`);

    await openTab(page, lang, 'queue');
    await shootPage(page, `${SHOTS}/17-queue.webp`);

    await openTab(page, lang, 'help');
    await expect(page.getByRole('searchbox').or(page.getByRole('textbox')).first()).toBeVisible();
    await shoot(page, `${SHOTS}/11-help.webp`);
  });
}
