import { expect } from '@playwright/test';
import { SETTINGS_KEY } from '../src/settings';
import { LANGS, MESSAGES, openDemo, openTab, shoot, shootPage, shotsDir, test } from './load';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Fester Textanfang einer Meldung, z. B. „Angriff auf “ aus attackRepelled(name) */
const prefixOf = (text: (name: string) => string) => text('\u0000').split('\u0000')[0]!;

for (const lang of LANGS) {
  const m = MESSAGES[lang];
  const SHOTS = shotsDir(lang);

  test(`Startbildschirm (${lang})`, async ({ page }) => {
    await page.goto('/');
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
    await shootPage(page, `${SHOTS}/01-start.webp`);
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

    // Berichte: nur Kämpfe, mit aufgeklapptem eigenen Kampfbericht
    await openTab(page, lang, 'reports');
    await page.getByRole('button', { name: m.reports.filters.combat, exact: true }).click();
    // Seit 0.63.4 steht das Ergebnis-Icon (z. B. „Für dich verloren“) vor dem Text
    const ownAttack = new RegExp(`^T\\d+ (?:.+ )?${escape(prefixOf(m.events.attackRepelled))}`);
    await page.getByRole('button', { name: ownAttack }).first().click();
    await shootPage(page, `${SHOTS}/10-reports.webp`);

    await openTab(page, lang, 'help');
    await expect(page.getByRole('searchbox').or(page.getByRole('textbox')).first()).toBeVisible();
    await shoot(page, `${SHOTS}/11-help.webp`);
  });
}
