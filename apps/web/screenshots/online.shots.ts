/**
 * Online-Screenshots: Weltenauswahl, Allianz und Allianz-Chat auf dem Spielserver des Screenshot-Laufs
 * (playwright.screenshots.config.ts). Jede Sprache spielt mit eigenen Konten und einer eigenen Allianz, damit sich
 * deutsche und englische Nachrichten auf dem gemeinsamen Server nicht mischen.
 */
import { expect, type Browser, type Locator, type Page } from '@playwright/test';
import type { RaceId } from '@quadrant-reign/game-core';
import type { ContentLanguage as Language } from '../src/i18n/i18n';
import { LATEST_VERSION, NEWS_SEEN_KEY } from '../src/news';
import { SETTINGS_KEY } from '../src/settings';
import { SHOTS_SERVER_PORT } from '../playwright.screenshots.config';
import { LANGS, MESSAGES, openTab, seedRandom, shoot, shootPage, shotsDir, test } from './load';

const PASSWORD = 'screenshot-passwort';
/** Feste Zeitzone und Zeiten, damit die Bilder bei jedem Lauf gleich bleiben */
const TIMEZONE = 'Europe/Berlin';
/** Zeit der ersten Chatnachricht (14.12.2026, 20:14 MEZ); jede weitere eine Minute später */
const CHAT_START = Date.UTC(2026, 11, 14, 19, 14);
const MINUTE = 60_000;
/** Feste Browser-Uhr (Timer laufen weiter) und fester Abstand zum nächsten Tick: Der Countdown zeigt immer dasselbe */
const FIXED_NOW = new Date(CHAT_START + 10 * MINUTE);
const MS_UNTIL_NEXT_TICK = 42 * MINUTE;
/** Startwerte des festen Zufalls je Spieler (Gründer zuerst): bestimmen die gewürfelten Wappen */
const PLAYER_SEEDS = [7, 11, 23];
/** Rand über dem Element, ab dem `shootFrom` aufnimmt (Pixel) */
const CROP_MARGIN = 16;
const SERVER = new RegExp(`:${SHOTS_SERVER_PORT}`);

/** Spieler und Allianz je Sprache; Namen sind auf dem Server eindeutig, deshalb je Sprache verschieden */
const CAST: Record<Language, { alliance: string; tag: string; description: string; players: { user: string; empire: string; race: RaceId }[]; chat: string[] }> = {
  en: {
    alliance: 'Orion Compact',
    tag: 'ORC',
    description: 'Traders and scouts of the outer rim. We share every recon report and defend each other.',
    players: [
      { user: 'nova_en', empire: 'Nova Dominion', race: 'terran' },
      { user: 'kestrel_en', empire: 'Kestrel Reach', race: 'sylph' },
      { user: 'vanta_en', empire: 'Vanta Hold', race: 'korund' },
    ],
    chat: [
      'Welcome aboard! The leader of the ranking keeps growing, we should keep an eye on them.',
      'My scouts are ready. I can run a recon on them next tick.',
      'Good idea. I will build up the fleet in the meantime.',
      'Share the report with the alliance, then we plan the attack together.',
    ],
  },
  de: {
    alliance: 'Bund von Orion',
    tag: 'BVO',
    description: 'Händler und Späher am Rand der Galaxie. Wir teilen jeden Aufklärungsbericht und verteidigen uns gegenseitig.',
    players: [
      { user: 'sternwacht_de', empire: 'Sternwacht', race: 'terran' },
      { user: 'eisenfeld_de', empire: 'Eisenfeld', race: 'sylph' },
      { user: 'nachtfalke_de', empire: 'Nachtfalke', race: 'korund' },
    ],
    chat: [
      'Willkommen im Bund! Der Erste der Rangliste wächst schnell, den sollten wir im Auge behalten.',
      'Meine Spione stehen bereit. Ich kläre ihn im nächsten Tick auf.',
      'Gute Idee. Ich baue in der Zeit die Flotte aus.',
      'Teil den Bericht mit der Allianz, dann planen wir den Angriff gemeinsam.',
    ],
  },
};

/**
 * Spielwelten: Der Screenshot-Server hat keine Weltkonfiguration. Wie in den Browser-Tests (`routeWorlds`) beantwortet
 * diese Route die Season-Übersicht mit drei Welten; alle Adressen führen zum selben Server. Nur die Anzeige.
 * Chatnachrichten bekommen feste Zeiten (sonst stünde die Uhrzeit des Laufs im Bild).
 */
async function routeServer(page: Page) {
  const sentAt = new Map<number, number>();
  const fixTime = (message: { id: number; sentAt: number }) => {
    if (!sentAt.has(message.id)) sentAt.set(message.id, CHAT_START + sentAt.size * MINUTE);
    return { ...message, sentAt: sentAt.get(message.id)! };
  };
  const worlds = [
    { id: 'vega', name: 'Vega', path: '/w/vega' },
    { id: 'altair', name: 'Altair', path: '/w/altair' },
    { id: 'prisma', name: 'Prisma', path: '/' },
  ];
  const seasons: Record<string, { tickSeconds: number; tick: number; humans: number; empires: number }> = {
    vega: { tickSeconds: 3600, tick: 214, humans: 38, empires: 52 },
    altair: { tickSeconds: 1800, tick: 431, humans: 24, empires: 36 },
    prisma: { tickSeconds: 300, tick: 1890, humans: 9, empires: 21 },
  };
  await page.route('**/worlds.json*', (route) =>
    route.fulfill({ json: { formatVersion: 1, worlds: worlds.map((w) => ({ ...w, webPath: `/w/${w.id}/`, channel: 'edge', opensAt: null })), solo: { webPath: '/solo/' } } }),
  );
  await page.routeWebSocket(SERVER, (ws) => {
    const world = worlds.find((w) => w.path !== '/' && ws.url().includes(w.path)) ?? worlds[2]!;
    const server = ws.connectToServer();
    server.onMessage((raw) => {
      const data = typeof raw === 'string' ? raw.replace(/"msUntilNextTick":\d+/, `"msUntilNextTick":${MS_UNTIL_NEXT_TICK}`) : raw;
      if (typeof data === 'string' && data.startsWith('{"type":"SEASONS_INFO"')) {
        const msg = JSON.parse(data) as Record<string, unknown>;
        // Start und geplantes Ende jeweils 18:00 MEZ
        const current = { startedAt: Date.UTC(2026, 11, 1, 17), endedAt: null, plannedEndAt: Date.UTC(2027, 2, 1, 17), tickChanged: false, standings: [], ...seasons[world.id] };
        ws.send(JSON.stringify({ ...msg, current, past: [], world, worlds }));
      } else if (typeof data === 'string' && data.startsWith('{"type":"CHAT_MESSAGE"')) {
        const msg = JSON.parse(data) as { message: { id: number; sentAt: number } };
        ws.send(JSON.stringify({ ...msg, message: fixTime(msg.message) }));
      } else if (typeof data === 'string' && /^\{"type":"CHAT_(HISTORY|OLDER_PAGE)"/.test(data)) {
        const msg = JSON.parse(data) as { messages: { id: number; sentAt: number }[] };
        ws.send(JSON.stringify({ ...msg, messages: msg.messages.map(fixTime) }));
      } else ws.send(data);
    });
  });
}

/** Übersicht bzw. Seite einer Welt (Phase 165) in der Sprache, Standard-Theme, Neuigkeiten gelesen */
async function openStart(page: Page, lang: Language, path: string) {
  await page.goto(path);
  await page.evaluate(
    ([settingsKey, newsKey, version, language]) => {
      localStorage.clear();
      localStorage.setItem(settingsKey!, JSON.stringify({ language, theme: 'blue' }));
      localStorage.setItem(newsKey!, version!);
    },
    [SETTINGS_KEY, NEWS_SEEN_KEY, LATEST_VERSION, lang],
  );
  await page.reload();
}

/** Konto anlegen und Imperium gründen; die Seite steht danach im laufenden Online-Spiel */
async function register(page: Page, lang: Language, player: (typeof CAST)['en']['players'][number]) {
  const m = MESSAGES[lang];
  await page.getByRole('button', { name: m.newGame.register, exact: true }).click();
  await page.getByLabel(m.newGame.username).fill(player.user);
  await page.getByLabel(m.newGame.password).fill(PASSWORD);
  await page.getByRole('button', { name: m.newGame.registerSubmit, exact: true }).click();
  await expect(page.getByText(m.newGame.loggedInAs(player.user))).toBeVisible();
  await page.getByLabel(m.newGame.name).fill(player.empire);
  await page.locator('fieldset.races').getByText(m.races[player.race].name, { exact: true }).click();
  await page.getByRole('button', { name: m.newGame.createEmpire, exact: true }).click();
  await expect(page.getByText(m.status.online)).toBeVisible();
}

/** Neue Seite mit fester Zeitzone; `routed` setzt die Route für Welten und Chatzeiten */
async function newPage(browser: Browser, routed: boolean, seed: number) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US', timezoneId: TIMEZONE });
  // Je Spieler ein eigener Startwert, sonst würfeln alle dasselbe Wappen
  await context.addInitScript(seedRandom, seed);
  await context.clock.setFixedTime(FIXED_NOW);
  const page = await context.newPage();
  if (routed) await routeServer(page);
  return page;
}

async function join(browser: Browser, lang: Language, player: (typeof CAST)['en']['players'][number], seed: number) {
  const page = await newPage(browser, false, seed);
  await openStart(page, lang, '/w/test/');
  await register(page, lang, player);
  return page;
}

async function send(page: Page, lang: Language, text: string) {
  const input = page.getByLabel(MESSAGES[lang].chat.messageLabel, { exact: true });
  await input.fill(text);
  await input.press('Enter');
  await expect(page.getByRole('log').getByText(text)).toBeVisible();
}

/** Ganze Seite ab einem Element (z. B. ohne die Einführung oben auf der Startseite) */
async function shootFrom(page: Page, path: string, from: Locator) {
  const size = page.viewportSize()!;
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: size.width, height: Math.max(size.height, height) });
  const top = Math.max(0, Math.floor((await from.boundingBox())!.y) - CROP_MARGIN);
  await shoot(page, path, page, { x: 0, y: top, width: size.width, height: Math.max(size.height, height) - top });
  await page.setViewportSize(size);
}

for (const lang of LANGS) {
  test(`Online: Welten, Allianz und Allianz-Chat (${lang})`, async ({ browser }) => {
    const m = MESSAGES[lang];
    const SHOTS = shotsDir(lang);
    const cast = CAST[lang];
    const [founder, ...others] = cast.players;

    // Weltenauswahl mit Season-Übersicht, ohne die Einführung darüber
    const page = await newPage(browser, true, PLAYER_SEEDS[0]!);
    await openStart(page, lang, '/');
    await expect(page.getByTestId('world-card')).toHaveCount(3);
    await expect(page.getByRole('heading', { name: m.newGame.worlds.seasonsOf('Vega') })).toBeVisible();
    // erst fotografieren, wenn alle Welten und die Season-Übersicht geantwortet haben (sonst „lädt …“ im Bild)
    await expect(page.getByTestId('world-card').filter({ hasText: m.newGame.worlds.loading })).toHaveCount(0);
    await expect(page.getByText(m.newGame.seasons.loading)).toHaveCount(0);
    await shootFrom(page, `${SHOTS}/19-online-worlds.webp`, page.locator('.world-picker'));

    // Gründer und zwei Mitspieler
    await register(page, lang, founder!);
    const members: Page[] = [];
    for (const [i, player] of others.entries()) members.push(await join(browser, lang, player, PLAYER_SEEDS[i + 1]!));

    await openTab(page, lang, 'alliance');
    await page.getByLabel(m.alliance.name, { exact: true }).fill(cast.alliance);
    await page.getByLabel(m.alliance.tag).fill(cast.tag);
    await page.getByRole('button', { name: m.alliance.found, exact: true }).click();
    const heading = m.alliance.label(cast.alliance, cast.tag);
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    for (const player of others) {
      await page.getByLabel(m.alliance.inviteTarget).selectOption({ label: player.empire });
      await page.getByRole('button', { name: m.alliance.invite, exact: true }).click();
    }
    for (const member of members) {
      await openTab(member, lang, 'alliance');
      await member.locator('.alliance-invitations li').filter({ hasText: heading }).getByRole('button', { name: m.alliance.accept }).click();
      await expect(member.getByRole('heading', { name: heading })).toBeVisible();
    }
    await expect(page.locator('table.alliance-members tbody tr')).toHaveCount(cast.players.length);
    // Profil: Beschreibung und Aufnahme per Bewerbung
    await page.getByLabel(m.alliance.description, { exact: true }).fill(cast.description);
    await page.locator('label.field').filter({ hasText: m.alliance.recruiting }).locator('select').selectOption('apply');
    await page.getByRole('button', { name: m.alliance.saveProfile, exact: true }).click();
    await expect(page.getByRole('row', { name: new RegExp(m.alliance.recruitingShort.apply) })).toBeVisible();

    // Allianz-Chat: abwechselnd Gründer und Mitglieder
    const speakers = [page, members[0]!, members[1]!, page];
    for (const speaker of [page, ...members]) {
      await openTab(speaker, lang, 'chat');
      await speaker.getByRole('tab', { name: `[${cast.tag}]`, exact: true }).click();
    }
    for (let i = 0; i < cast.chat.length; i++) await send(speakers[i]!, lang, cast.chat[i]!);
    await expect(page.getByRole('log').getByRole('listitem')).toHaveCount(cast.chat.length);
    await shoot(page, `${SHOTS}/21-chat.webp`);

    await openTab(page, lang, 'alliance');
    await shootPage(page, `${SHOTS}/20-alliance.webp`);
    for (const p of [page, ...members]) await p.context().close();
  });
}
