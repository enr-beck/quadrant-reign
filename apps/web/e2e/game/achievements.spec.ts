import { expect, test } from '../test';
import { openTab } from '../nav';
import { startGame, ticks } from './helpers';

// Einzelspiel: Achievements (Phase 170)
test.describe.configure({ mode: 'parallel' });

test('Erfolge: Ansicht im Einzelspiel, Hinweis bei einer neuen Stufe, bleibt nach dem Neuladen', async ({ page }) => {
  await startGame(page);
  await openTab(page, 'Erfolge');
  await expect(page).toHaveURL(/#achievements$/);
  await expect(page.getByTestId('achievements-count')).toHaveText('0 von 48 Abzeichen gesammelt');
  await expect(page.getByTestId('achievement-seasonRank')).toHaveCount(0);
  const points = page.getByTestId('achievement-points');
  await expect(points).toContainText('von 10.000');

  // Spielstand mit 1.200 Quadranten: erste Stufe bei Quadranten und Verteidigungskraft bzw. Punkten
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => localStorage.getItem(k)!.includes('"playerId"'))!;
    const saved = JSON.parse(localStorage.getItem(key)!);
    const session = saved.session ?? saved;
    session.state.empires[session.playerId].quadrants = 1_200;
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  const toast = page.getByTestId('achievement-toast');
  await expect(toast).toContainText('2 neue Erfolge');
  await ticks(page, 1);
  await toast.getByRole('button', { name: 'Ansehen' }).click();
  await expect(toast).toHaveCount(0);
  const quadrants = page.getByTestId('achievement-quadrants');
  await expect(quadrants).toContainText(/Zuletzt am \d+\.\d+\.\d{4}$/);
  await expect(quadrants).toContainText('1.200 von 5.000');
  await expect(page.getByTestId('achievements-count')).toHaveText('2 von 48 Abzeichen gesammelt');
  await page.screenshot({ path: 'e2e-screenshots/170-erfolge.png', fullPage: true });

  await page.reload();
  await expect(quadrants).toContainText('Zuletzt am');
  await expect(toast).toHaveCount(0);
});
