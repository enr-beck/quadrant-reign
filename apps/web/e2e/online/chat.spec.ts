import { WORLD_PATH } from '../paths';
import { expect, test } from '../test';
import type { Page } from '@playwright/test';
import { joinOnline, registerOnline } from '../online-helpers';
import { group, openTab, tab } from '../nav';

// Online-Spiel: Chat zwischen Spielern, Chaträume, Direktnachrichten, Blockieren/Melden, ältere Nachrichten.
// Jeder Test legt eigene Konten und Imperien an und läuft parallel (fullyParallel).

test('Online: Chat zwischen zwei Spielern, ungelesen, Verlauf nach Neuladen', async ({ browser }) => {
  test.slow(); // zwei Spieler und mehrmaliges Neuladen: allein 13 bis 19 s, unter Last über der Grenze von 30 s
  const alpha = await joinOnline(browser, 'Funkturm', 'Terraner');
  const beta = await joinOnline(browser, 'Nachtwache', 'Drakoniden');

  // Alpha schreibt; HTML bleibt Text
  await openTab(alpha, 'Chat');
  await expect(alpha.getByRole('tab', { name: 'Allgemein' })).toHaveAttribute('aria-selected', 'true');
  const alphaLog = alpha.getByRole('log', { name: 'Chatnachrichten' });
  await alpha.getByLabel('Nachricht', { exact: true }).fill('Hallo <b>Nachtwache</b>!');
  await expect(alpha.getByText('24/300')).toBeVisible();
  await alpha.getByLabel('Nachricht', { exact: true }).press('Enter');
  await expect(alphaLog.getByRole('listitem').last()).toContainText('Hallo <b>Nachtwache</b>!');
  await expect(alphaLog.getByRole('listitem').last()).toContainText('Funkturm (du)');
  // Trennlinie mit dem Tag vor der ersten Nachricht (0.63.2)
  await expect(alphaLog.getByRole('separator', { name: 'Heute' })).toHaveCount(1);
  await expect(alpha.getByLabel('Nachricht', { exact: true })).toHaveValue('');

  // Beta sieht den Zähler an der Gruppe und am Reiter, nach dem Öffnen ist er weg
  const betaTab = tab(beta, 'Chat');
  await expect(group(beta, 'Gemeinschaft').locator('.badge')).toHaveText(/^\d+$/);
  await group(beta, 'Gemeinschaft').click();
  await expect(betaTab.locator('.badge')).toHaveText(/^\d+$/);
  await betaTab.click();
  const betaLog = beta.getByRole('log', { name: 'Chatnachrichten' });
  await expect(betaLog).toContainText('Hallo <b>Nachtwache</b>!');
  await expect(betaTab.locator('.badge')).toHaveCount(0);
  await beta.getByLabel('Nachricht', { exact: true }).fill('Grüße zurück');
  await beta.getByRole('button', { name: 'Senden' }).click();
  await expect(alphaLog.getByRole('listitem').last()).toContainText('Grüße zurück');

  // Emojis: Textsmileys erscheinen als Emoji, der Knopf fügt Emojis an der Schreibmarke ein
  const betaInput = beta.getByLabel('Nachricht', { exact: true });
  await betaInput.fill('Bis später :) <3');
  await betaInput.press('Enter');
  await expect(alphaLog.getByRole('listitem').last()).toContainText('Bis später 🙂 ❤️');
  await alpha.getByRole('button', { name: 'Emoji einfügen' }).click();
  const emojis = alpha.getByRole('group', { name: 'Emojis' });
  await alpha.getByLabel('Nachricht', { exact: true }).fill('Auf in den Kampf ');
  await emojis.getByRole('button', { name: '🚀' }).click();
  await emojis.getByRole('button', { name: '⚔️' }).click();
  await expect(alpha.getByLabel('Nachricht', { exact: true })).toHaveValue('Auf in den Kampf 🚀⚔️');
  await expect(alpha.getByLabel('Nachricht', { exact: true })).toBeFocused();
  await alpha.screenshot({ path: 'e2e-screenshots/44-online-chat.png', fullPage: true });
  await alpha.getByLabel('Nachricht', { exact: true }).press('Enter');
  await expect(betaLog.getByRole('listitem').last()).toContainText('Auf in den Kampf 🚀⚔️');

  // Direktnachricht, während Beta den Chat offen hat: kein Hinweis nötig
  await alpha.getByLabel('Nachricht', { exact: true }).fill('/msg Nachtwache Schon bekannt');
  await alpha.getByLabel('Nachricht', { exact: true }).press('Enter');
  await expect(beta.getByRole('tab', { name: /^@Funkturm/ }).locator('.badge')).toHaveText('1');

  // Neuladen: Verlauf kommt vom Server, ohne ihn als neue Nachrichten zu melden (0.67.1)
  const chatToast = beta.getByRole('status', { name: 'Hinweise' }).locator('.toast', { hasText: 'Zum Chat' });
  await openTab(beta, 'Kommandozentrale');
  // Über das Internet kommt der Verlauf oft spürbar nach der Sicht: hier künstlich verzögert
  let historyDelivered = false;
  await beta.routeWebSocket(/:8788/, (ws) => {
    const server = ws.connectToServer();
    server.onMessage((data) => {
      if (typeof data === 'string' && data.includes('"CHAT_HISTORY"')) {
        setTimeout(() => {
          ws.send(data);
          historyDelivered = true;
        }, 300);
      } else ws.send(data);
    });
  });
  await beta.reload();
  await expect(beta.getByText('● online')).toBeVisible();
  await expect.poll(() => historyDelivered).toBe(true);
  await beta.waitForTimeout(300);
  await expect(chatToast).toHaveCount(0);
  // Eine wirklich neue Direktnachricht meldet sich weiterhin
  await alpha.getByLabel('Nachricht', { exact: true }).fill('/msg Nachtwache Wirklich neu');
  await alpha.getByLabel('Nachricht', { exact: true }).press('Enter');
  await expect(chatToast).toContainText('Wirklich neu');
  // Während Beta weg ist, kommt eine Direktnachricht: Nach der Rückkehr meldet sich genau diese
  await beta.goto('about:blank');
  // Alpha hat sein Chat-Kontingent (4 kurz hintereinander, dann 1 je 5 s) aufgebraucht
  await alpha.waitForTimeout(5_000);
  await alpha.getByLabel('Nachricht', { exact: true }).fill('/msg Nachtwache Waehrend du weg warst');
  await alpha.getByLabel('Nachricht', { exact: true }).press('Enter');
  await alpha.getByRole('tab', { name: /^@Nachtwache/ }).click();
  await expect(alpha.getByRole('log', { name: 'Chatnachrichten' })).toContainText('Waehrend du weg warst');
  historyDelivered = false;
  await beta.goto(WORLD_PATH);
  await expect(beta.getByText('● online')).toBeVisible();
  await expect.poll(() => historyDelivered).toBe(true);
  await expect(chatToast).toContainText('Funkturm: Waehrend du weg warst');
  await expect(chatToast).not.toContainText('neue Nachrichten');
  // Der Hinweis führt direkt in das Gespräch, aus dem die Nachricht kam (0.67.1)
  await chatToast.getByRole('button', { name: 'Zum Chat' }).click();
  await expect(beta).toHaveURL(/#chat\/dm%3A/);
  await expect(beta.getByRole('tab', { name: /^@Funkturm/ })).toHaveAttribute('aria-selected', 'true');
  await expect(beta.getByRole('log', { name: 'Chatnachrichten' })).toContainText('Waehrend du weg warst');
  // Präparierte Adressen öffnen keine fremden Räume oder Gespräche und täuschen keine Gesprächspartner vor
  const ids = decodeURIComponent(new URL(beta.url()).hash).replace('#chat/dm:', '').split(':');
  for (const hash of ['room:geheim', 'dm:empire-98:empire-99', ...ids.map((id) => ['Spielleitung', id].sort().join(':')).map((c) => `dm:${c}`)]) {
    await beta.goto('about:blank');
    await beta.goto(`${WORLD_PATH}#chat/${encodeURIComponent(hash)}`);
    await expect(beta.getByText('● online')).toBeVisible();
    await expect(beta.getByRole('tab', { name: 'Allgemein' })).toHaveAttribute('aria-selected', 'true');
    await expect(beta.getByRole('tab', { name: /geheim|empire-9|Spielleitung/ })).toHaveCount(0);
  }
  await beta.getByRole('tab', { name: 'Allgemein' }).click();
  await expect(beta.getByRole('log', { name: 'Chatnachrichten' })).toContainText('Hallo <b>Nachtwache</b>!');
});

test('Online: Chaträume, Direktnachrichten, Blockieren und Melden', async ({ browser }) => {
  const alpha = await joinOnline(browser, 'Raumfahrer', 'Terraner');
  const beta = await joinOnline(browser, 'Sternwind', 'Drakoniden');
  const gamma = await joinOnline(browser, 'Zaungast', 'Nyxari');
  for (const page of [alpha, beta, gamma]) await openTab(page, 'Chat');
  const input = (page: Page) => page.getByLabel('Nachricht', { exact: true });
  const log = (page: Page) => page.getByRole('log', { name: 'Chatnachrichten' });
  // Beim Öffnen des Chats steht der Cursor im Nachrichtenfeld (Maus/Touchpad)
  await expect(input(alpha)).toBeFocused();

  // Hilfe und unbekannte Befehle
  await input(alpha).fill('/help');
  await input(alpha).press('Enter');
  await expect(alpha.getByRole('heading', { name: 'Chat-Befehle' })).toBeVisible();
  await expect(alpha.getByText('/create <raum>')).toBeVisible();
  await input(alpha).fill('/tanzen');
  await input(alpha).press('Enter');
  await expect(alpha.getByRole('alert')).toHaveText('Unbekannter Befehl /tanzen. /help zeigt alle Befehle.');
  await expect(input(alpha)).toHaveValue('/tanzen');

  // Raum anlegen: Reiter erscheint erst jetzt, nur Mitglieder lesen mit
  await input(alpha).fill('/create #Allianz');
  await input(alpha).press('Enter');
  await expect(alpha.getByRole('status').filter({ hasText: 'Raum #Allianz angelegt.' })).toBeVisible();
  await expect(alpha.getByRole('tab', { name: '#Allianz' })).toHaveAttribute('aria-selected', 'true');
  await expect(beta.getByRole('tab', { name: '#Allianz' })).toHaveCount(0);
  await input(alpha).fill('Nur für Verbündete');
  await input(alpha).press('Enter');
  await expect(log(alpha)).toContainText('Nur für Verbündete');

  await input(beta).fill('/create allianz');
  await input(beta).press('Enter');
  await expect(beta.getByRole('alert')).toHaveText('Einen Raum mit diesem Namen gibt es schon – tritt ihm mit /join bei');
  await input(beta).fill('/join allianz');
  await input(beta).press('Enter');
  await expect(beta.getByRole('tab', { name: '#Allianz' })).toHaveAttribute('aria-selected', 'true');
  await expect(log(beta)).toContainText('Nur für Verbündete');
  await expect(alpha.getByText(/Raum #Allianz · 2 Mitglied\(er\)/)).toBeVisible();
  await input(beta).fill('Bin dabei');
  await input(beta).press('Enter');
  await expect(log(alpha)).toContainText('Bin dabei');
  await expect(gamma.getByRole('tab', { name: '#Allianz' })).toHaveCount(0);
  await alpha.screenshot({ path: 'e2e-screenshots/47-chat-raum.png', fullPage: true });

  // Direktnachricht per Namensmenü: eigener Reiter bei beiden
  await alpha.getByRole('tab', { name: 'Allgemein' }).click();
  await input(gamma).fill('Hallo zusammen');
  await input(gamma).press('Enter');
  await log(alpha).getByRole('button', { name: 'Zaungast' }).last().click();
  await alpha.getByRole('group', { name: 'Aktionen für Zaungast' }).getByRole('button', { name: 'Direktnachricht' }).click();
  await expect(alpha.getByRole('tab', { name: '@Zaungast' })).toHaveAttribute('aria-selected', 'true');
  await input(alpha).fill('Unter uns');
  await input(alpha).press('Enter');
  await expect(log(alpha)).toContainText('Unter uns');
  const gammaDm = gamma.getByRole('tab', { name: /^@Raumfahrer/ });
  await expect(gammaDm.locator('.badge')).toHaveText('1');
  await gammaDm.click();
  await expect(log(gamma)).toContainText('Unter uns');
  await expect(beta.getByRole('tab', { name: /^@/ })).toHaveCount(0);
  // Auch per Befehl, mit eindeutigem Namensanfang
  await input(gamma).fill('/msg raum Antwort per Befehl');
  await input(gamma).press('Enter');
  await expect(log(alpha)).toContainText('Antwort per Befehl');
  await gamma.screenshot({ path: 'e2e-screenshots/48-chat-direkt.png', fullPage: true });

  // Alpha blockiert Zaungast: Nachrichten weg, Direktnachrichten neutral abgelehnt
  await alpha.getByRole('tab', { name: 'Allgemein' }).click();
  await log(alpha).getByRole('button', { name: 'Zaungast' }).last().click();
  await alpha.getByRole('group', { name: 'Aktionen für Zaungast' }).getByRole('button', { name: 'Blockieren' }).click();
  await expect(alpha.getByRole('status').filter({ hasText: 'Zaungast ist blockiert.' })).toBeVisible();
  // Ohne andere Nachrichten in „Allgemein“ (Test allein gestartet) fehlt das Protokoll ganz: nach Einträgen fragen
  await expect(alpha.getByRole('listitem').filter({ hasText: 'Hallo zusammen' })).toHaveCount(0);
  const blockedPanel = alpha.locator('.panel').filter({ has: alpha.getByRole('heading', { name: 'Blockiert' }) });
  await expect(blockedPanel).toContainText('Zaungast');
  await input(gamma).fill('Hörst du mich?');
  await input(gamma).press('Enter');
  // Der Grund steht am Chat (nicht in der Statusleiste), der Text kommt zurück ins Eingabefeld
  const refused = gamma.getByText('Dieser Spieler nimmt keine Direktnachrichten von dir an');
  await expect(refused).toHaveCount(1);
  await expect(gamma.locator('main').getByRole('alert').filter({ hasText: 'keine Direktnachrichten' })).toBeVisible();
  await expect(gamma.locator('.statusbar')).not.toContainText('keine Direktnachrichten');
  await expect(input(gamma)).toHaveValue('Hörst du mich?');
  await input(gamma).fill('');

  // Melden über das Formular
  await log(beta).getByRole('button', { name: 'Raumfahrer' }).first().click();
  await beta.getByRole('group', { name: 'Aktionen für Raumfahrer' }).getByRole('button', { name: 'Melden' }).click();
  const report = beta.locator('.panel').filter({ has: beta.getByRole('heading', { name: 'Raumfahrer melden' }) });
  await expect(report.getByRole('button', { name: 'Meldung abschicken' })).toBeDisabled();
  await report.getByLabel('Grund').fill('Nur ein Test');
  await beta.screenshot({ path: 'e2e-screenshots/49-chat-melden.png', fullPage: true });
  await report.getByRole('button', { name: 'Meldung abschicken' }).click();
  await expect(beta.getByRole('status').filter({ hasText: 'Die Meldung über Raumfahrer ist abgeschickt. Danke!' })).toBeVisible();

  // Freigeben bringt die Nachrichten zurück; Raum verlassen entfernt den Reiter
  await blockedPanel.getByRole('button', { name: 'Aufheben' }).click();
  await expect(log(alpha)).toContainText('Hallo zusammen');
  await beta.getByRole('tab', { name: '#Allianz' }).click();
  await beta.getByRole('button', { name: 'Raum verlassen' }).click();
  await expect(beta.getByRole('tab', { name: '#Allianz' })).toHaveCount(0);
  await alpha.getByRole('tab', { name: '#Allianz' }).click();
  await expect(alpha.getByText(/Raum #Allianz · 1 Mitglied\(er\)/)).toBeVisible();
  for (const page of [alpha, beta, gamma]) await page.context().close();
});

test('Online: ältere Chatnachrichten nachladen (Phase 108)', async ({ browser }) => {
  const alpha = await joinOnline(browser, 'Chronist', 'Terraner');
  await openTab(alpha, 'Chat');
  const input = (page: Page) => page.getByLabel('Nachricht', { exact: true });
  const room = `archiv${Date.now() % 100_000}`;
  await input(alpha).fill(`/create #${room}`);
  await input(alpha).press('Enter');
  await expect(alpha.getByRole('tab', { name: `#${room}` })).toHaveAttribute('aria-selected', 'true');
  // Raum anlegen und drei Nachrichten passen in den Burst der Chat-Ratenbegrenzung (4)
  for (const n of [1, 2, 3]) {
    await input(alpha).fill(`Eintrag ${n}`);
    await input(alpha).press('Enter');
    await expect(alpha.getByRole('log', { name: 'Chatnachrichten' })).toContainText(`Eintrag ${n}`);
  }

  // Beta bekommt beim Betreten nur die letzte Nachricht (wie bei einem langen Verlauf über der Grenze des Servers);
  // die älteren holt der Knopf vom echten Server
  const context = await browser.newContext();
  const beta = await context.newPage();
  await beta.routeWebSocket(/:8788/, (ws) => {
    const server = ws.connectToServer();
    server.onMessage((data) => {
      if (typeof data === 'string' && data.includes('"CHAT_HISTORY"') && data.includes(`"room:${room}"`)) {
        const msg = JSON.parse(data) as { messages: unknown[] };
        ws.send(JSON.stringify({ ...msg, messages: msg.messages.slice(-1) }));
      } else ws.send(data);
    });
  });
  await beta.goto(WORLD_PATH);
  await registerOnline(beta, { empire: 'Spaetleser', race: 'Nyxari' });
  await openTab(beta, 'Chat');
  await input(beta).fill(`/join #${room}`);
  await input(beta).press('Enter');
  const log = beta.getByRole('log', { name: 'Chatnachrichten' });
  await expect(log).toContainText('Eintrag 3');
  await expect(log).not.toContainText('Eintrag 1');
  await beta.getByRole('button', { name: 'Ältere Nachrichten laden' }).click();
  await expect(log.locator('.chat-text')).toHaveText(['Eintrag 1', 'Eintrag 2', 'Eintrag 3']);
  await expect(beta.getByText('Anfang des Verlaufs')).toBeVisible();
  await expect(beta.getByRole('button', { name: 'Ältere Nachrichten laden' })).toHaveCount(0);
  await beta.screenshot({ path: 'e2e-screenshots/49b-chat-aeltere.png', fullPage: true });
});

test('Online: Reaktionen auf Chatnachrichten (Phase 118)', async ({ browser }) => {
  test.setTimeout(60_000);
  const alpha = await joinOnline(browser, 'Leuchtfeuer', 'Terraner');
  const beta = await joinOnline(browser, 'Kometenjäger', 'Drakoniden');
  for (const page of [alpha, beta]) await openTab(page, 'Chat');
  const input = (page: Page) => page.getByLabel('Nachricht', { exact: true });
  const log = (page: Page) => page.getByRole('log', { name: 'Chatnachrichten' });
  const room = `reakt${Date.now() % 100_000}`;
  await input(alpha).fill(`/create ${room}`);
  await input(alpha).press('Enter');
  await expect(alpha.getByRole('tab', { name: `#${room}` })).toHaveAttribute('aria-selected', 'true');
  await input(beta).fill(`/join ${room}`);
  await input(beta).press('Enter');
  await expect(beta.getByRole('tab', { name: `#${room}` })).toHaveAttribute('aria-selected', 'true');
  await input(alpha).fill('Wer greift mit an?');
  await input(alpha).press('Enter');

  // Beta reagiert über die Auswahl an der Nachricht
  const betaMsg = log(beta).getByRole('listitem').filter({ hasText: 'Wer greift mit an?' });
  await betaMsg.hover();
  await betaMsg.getByRole('button', { name: 'Reagieren' }).click();
  const picker = betaMsg.getByRole('group', { name: 'Reaktion wählen' });
  await expect(picker.getByRole('button')).toHaveCount(6);
  await picker.getByRole('button', { name: 'Daumen hoch' }).click();
  await expect(picker).toHaveCount(0);
  const betaLike = betaMsg.getByRole('button', { name: /^Daumen hoch: 1/ });
  await expect(betaLike).toHaveAttribute('aria-pressed', 'true');
  await expect(betaLike).toHaveAccessibleName('Daumen hoch: 1 – du');

  // Alpha sieht den Chip mit Anzahl und Tooltip und schaltet die eigene Reaktion per Tippen ein und aus
  const alphaMsg = log(alpha).getByRole('listitem').filter({ hasText: 'Wer greift mit an?' });
  const alphaLike = alphaMsg.locator('.chat-reaction');
  await expect(alphaLike).toHaveText('👍 1');
  await expect(alphaLike).toHaveAttribute('aria-pressed', 'false');
  await expect(alphaLike).toHaveAttribute('title', 'Kometenjäger');
  await alphaLike.click();
  await expect(alphaLike).toHaveText('👍 2');
  await expect(alphaLike).toHaveAttribute('aria-pressed', 'true');
  await expect(betaMsg.locator('.chat-reaction')).toHaveAccessibleName('Daumen hoch: 2 – du, Leuchtfeuer');
  await alphaLike.click();
  await expect(alphaLike).toHaveText('👍 1');
  await expect(alphaLike).toHaveAttribute('aria-pressed', 'false');

  // Langes Drücken zeigt die Reagierenden als Zeile und schaltet nichts um
  const box = (await alphaLike.boundingBox())!;
  await alpha.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await alpha.mouse.down();
  await alpha.waitForTimeout(700);
  await alpha.mouse.up();
  await expect(alphaMsg.locator('.chat-reactors')).toHaveText('👍 Kometenjäger');
  await expect(alphaLike).toHaveAttribute('aria-pressed', 'false');

  // Höchstens drei verschiedene Reaktionen je Nachricht und Konto
  for (const name of ['Herz', 'Feuer']) {
    await betaMsg.hover();
    await betaMsg.getByRole('button', { name: 'Reagieren' }).click();
    await picker.getByRole('button', { name }).click();
    await expect(betaMsg.getByRole('button', { name: new RegExp(`^${name}: 1`) })).toBeVisible();
  }
  await betaMsg.hover();
  await betaMsg.getByRole('button', { name: 'Reagieren' }).click();
  await expect(picker.getByRole('button', { name: 'Lachen' })).toBeDisabled();
  await expect(picker.getByRole('button', { name: 'Herz' })).toBeEnabled();
  await expect(alphaMsg.locator('.chat-reaction')).toHaveText(['👍 1', '❤️ 1', '🔥 1']);
  await beta.screenshot({ path: 'e2e-screenshots/49c-chat-reaktionen.png', fullPage: true });
  await alpha.screenshot({ path: 'e2e-screenshots/49d-chat-reaktionen-andere.png', fullPage: true });
  await betaMsg.getByRole('button', { name: 'Reagieren' }).click();
  await expect(picker).toHaveCount(0);

  // Nach dem Neuladen kommen die Reaktionen mit dem Verlauf
  await alpha.reload();
  await expect(alpha.getByText('● online')).toBeVisible();
  await openTab(alpha, 'Chat');
  await alpha.getByRole('tab', { name: `#${room}` }).click();
  await expect(log(alpha).getByRole('listitem').filter({ hasText: 'Wer greift mit an?' }).locator('.chat-reaction')).toHaveText(['👍 1', '❤️ 1', '🔥 1']);

  // Hinweis bei einer neuen Reaktion auf die eigene Nachricht, solange der Chat nicht offen ist; „Zum Chat“ öffnet den Raum
  await openTab(alpha, 'Kommandozentrale');
  await betaMsg.getByRole('button', { name: /^Feuer: 1/ }).click();
  await expect(betaMsg.locator('.chat-reaction')).toHaveCount(2);
  await betaMsg.hover();
  await betaMsg.getByRole('button', { name: 'Reagieren' }).click();
  await picker.getByRole('button', { name: 'Lachen' }).click();
  const toast = alpha.getByRole('status', { name: 'Hinweise' }).locator('.toast', { hasText: 'Reaktion' });
  await expect(toast).toContainText('Kometenjäger hat mit 😂 auf „Wer greift mit an?“ reagiert');
  await expect(toast).toHaveCount(1);
  await alpha.screenshot({ path: 'e2e-screenshots/49e-chat-reaktion-hinweis.png' });
  await toast.getByRole('button', { name: 'Zum Chat' }).click();
  await expect(alpha.getByRole('tab', { name: `#${room}` })).toHaveAttribute('aria-selected', 'true');
  await expect(log(alpha).getByRole('listitem').filter({ hasText: 'Wer greift mit an?' }).locator('.chat-reaction')).toHaveText(['👍 1', '❤️ 1', '😂 1']);
});

test('Online: /dance und /snowball erscheinen beim anderen als Szene in dessen Sprache (Phase 169)', async ({ browser }) => {
  test.slow();
  const alpha = await joinOnline(browser, 'Eiszapfen', 'Terraner');
  const beta = await joinOnline(browser, 'Schneemond', 'Drakoniden');
  await openTab(alpha, 'Chat');
  await openTab(beta, 'Chat');
  const input = alpha.getByLabel('Nachricht', { exact: true });
  const betaLog = beta.getByRole('log', { name: 'Chatnachrichten' });
  await input.fill('/dance');
  await input.press('Enter');
  await expect(betaLog.getByRole('listitem').filter({ hasText: 'Eiszapfen' }).last()).toContainText('tanzt quer durch den Hangar.');
  await expect(alpha.getByTestId('egg-find')).toContainText('Tanz im Chat');
  await input.fill('/snowball schneemond');
  await input.press('Enter');
  await expect(betaLog.getByRole('listitem').filter({ hasText: 'Eiszapfen' }).last()).toContainText('wirft einen Schneeball auf Schneemond.');
  await beta.screenshot({ path: 'e2e-screenshots/169-chat.png' });
  await input.fill('/snowball');
  await input.press('Enter');
  await expect(alpha.getByText('So geht es: /snowball <spieler>')).toBeVisible();
  await alpha.context().close();
  await beta.context().close();
});
