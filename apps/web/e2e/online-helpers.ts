import { WORLD_PATH } from './paths';
import { expect, type Browser, type Page, type WebSocketRoute } from '@playwright/test';

export const E2E_PASSWORD = 'e2e-passwort';

let counter = 0;
/** Eindeutiger Benutzername (3–20 Zeichen) je Testlauf, Projekt und Aufruf */
export function uniqueUsername(prefix: string): string {
  counter += 1;
  const suffix = `${Date.now().toString(36).slice(-5)}${Math.floor(Math.random() * 1296).toString(36)}${counter}`;
  return `${prefix.replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 10)}_${suffix}`.slice(0, 20);
}

interface RegisterOptions {
  username?: string;
  /** Name des Imperiums */
  empire: string;
  /** angezeigter Name der Rasse, z. B. „Terraner“ */
  race?: string;
  server?: string;
  /** Smartphone: tippen statt klicken */
  touch?: boolean;
  /** Zusätzliche Eingaben vor „Imperium gründen“, z. B. das Wappen (Phase 67) */
  beforeFound?: (page: Page) => Promise<void>;
}

/** Seite der Welt → Konto anlegen → Imperium gründen; wartet auf „● online“. Liefert den Benutzernamen. */
export async function registerOnline(page: Page, options: RegisterOptions): Promise<string> {
  const username = options.username ?? uniqueUsername(options.empire);
  const press = (name: string, exact = true) => {
    const button = page.getByRole('button', { name, exact });
    return options.touch ? button.tap() : button.click();
  };
  // Konto und Imperium entstehen auf der Seite der Welt (Phase 165)
  if (!new URL(page.url()).pathname.startsWith('/w/')) await page.goto(WORLD_PATH);
  await press('Registrieren');
  await page.getByLabel('Benutzername').fill(username);
  await page.getByLabel('Passwort').fill(E2E_PASSWORD);
  if (options.server) await page.getByLabel('Server').fill(options.server);
  await press('Konto anlegen');
  await expect(page.getByText(`Angemeldet als ${username}`)).toBeVisible();
  await page.getByLabel('Name deines Imperiums').fill(options.empire);
  if (options.race) await page.getByText(options.race, { exact: true }).click();
  if (options.beforeFound) await options.beforeFound(page);
  await press('Imperium gründen');
  await expect(page.getByText('● online')).toBeVisible();
  return username;
}

/**
 * Hall of Fame (Phase 104): Der Testserver hat keine beendete Season. Diese Route beantwortet SEASONS_INFO_QUERY
 * mit einer laufenden und einer beendeten Season (12 Imperien, Sieger ist ein KI-Imperium); alles andere geht zum Server.
 */
export async function routeHallOfFame(page: Page): Promise<void> {
  const races = ['collective', 'terran', 'drakonid', 'lumen'];
  const standings = Array.from({ length: 12 }, (_, i) => ({
    rank: i + 1,
    points: 50_000 - i * 3_000,
    name: i === 0 ? 'Schwarm Omega' : i === 1 ? 'Ruhmreich' : `Imperium ${i + 1}`,
    race: races[i % races.length]!,
    emblem: null,
    isAI: i !== 1,
    quadrants: 400 - i * 20,
  }));
  const base = { plannedEndAt: null, tick: 900, tickSeconds: 900, tickChanged: false, humans: 3, empires: 12 };
  const reply = {
    type: 'SEASONS_INFO',
    current: { ...base, startedAt: Date.UTC(2026, 11, 1), endedAt: null, plannedEndAt: Date.UTC(2030, 0, 1), tick: 10, standings: [] },
    past: [{ ...base, startedAt: Date.UTC(2026, 10, 1), endedAt: Date.UTC(2026, 10, 30, 18), standings }],
  };
  await page.routeWebSocket(/:8788/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((data) => {
      if (typeof data === 'string' && data.includes('"SEASONS_INFO_QUERY"')) {
        const { requestId } = JSON.parse(data) as { requestId: number };
        ws.send(JSON.stringify({ ...reply, requestId }));
      } else server.send(data);
    });
  });
}

/** Wert einer Kennzahl in der Statusleiste (z. B. „Credits“, „Tick“) */
export const stat = (page: Page, label: string) =>
  page.locator('.stat').filter({ has: page.locator('.label', { hasText: new RegExp('^' + label + '$') }) }).locator('.value');
export const tickOf = async (page: Page) => Number((await stat(page, 'Tick').textContent())!.replace(/\./g, ''));

/** Neuer Browser-Kontext (eigener localStorage = eigener Spieler): Konto anlegen und Imperium gründen. */
export async function joinOnline(browser: Browser, name: string, race: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(WORLD_PATH);
  await expect(page.getByLabel('Server')).toHaveValue('ws://localhost:8788');
  await registerOnline(page, { empire: name, race });
  return page;
}

/**
 * Season-Wechsel vortäuschen (Phase 125): Dieser Browser hat zuletzt eine ältere Season des Servers gesehen. Beim
 * nächsten Anmelden erscheint dann der Hinweis „Neue Season gestartet“ – wie nach einem Wechsel ohne Verbindung.
 */
export async function rememberOlderSeason(page: Page, server = 'ws://localhost:8788'): Promise<void> {
  await page.evaluate((url) => window.localStorage.setItem('quadrant-reign.seasonSeen', JSON.stringify({ [url]: 1 })), server);
}

/**
 * Season-Termine vortäuschen (Phase 125): Der geteilte Testserver darf nicht enden. Diese Route ändert die Season in
 * WELCOME (`patch`); `push` schickt dem Spiel danach eine SEASON_UPDATE (z. B. die Pause nach dem Ende).
 */
export async function routeSeason(page: Page, patch: Record<string, unknown>): Promise<{ push: (season: Record<string, unknown>) => void }> {
  let game: WebSocketRoute | null = null;
  await page.routeWebSocket(/:8788/, (ws) => {
    const server = ws.connectToServer();
    server.onMessage((data) => {
      if (typeof data === 'string' && data.startsWith('{"type":"WELCOME"')) {
        game = ws;
        const msg = JSON.parse(data) as { season: Record<string, unknown> };
        ws.send(JSON.stringify({ ...msg, season: { ...msg.season, ...patch } }));
      } else ws.send(data);
    });
  });
  return { push: (season) => game?.send(JSON.stringify({ type: 'SEASON_UPDATE', season })) };
}

/**
 * Spielwelten (Phase 153): Der Testserver hat keine Weltkonfiguration. Diese Route ersetzt `/worlds.json` (Phase 165) und beantwortet SEASONS_INFO_QUERY mit
 * zwei Welten, Vega (`/w/vega`, 60 min je Tick) und Prisma (`/`, 2 s); beide Adressen führen zum selben Testserver,
 * der den Pfad nicht beachtet. `vegaOpensAt` zeigt Vega als noch nicht eröffnet (nur die Anzeige). Ein Imperium gibt es deshalb in beiden Welten. Alles andere geht unverändert durch.
 */
export async function routeWorlds(page: Page, options: { vegaOpensAt?: number } = {}): Promise<void> {
  const worlds = [
    { id: 'vega', name: 'Vega', path: '/w/vega' },
    { id: 'prisma', name: 'Prisma', path: '/' },
  ];
  const season = { startedAt: Date.UTC(2026, 11, 1), endedAt: null, plannedEndAt: Date.UTC(2030, 0, 1), tick: 10, tickChanged: false, humans: 2, empires: 12, standings: [] };
  await page.route('**/worlds.json*', (route) =>
    route.fulfill({ json: { formatVersion: 1, worlds: worlds.map((w) => ({ ...w, webPath: `/w/${w.id}/`, channel: 'edge', opensAt: null })), solo: { webPath: '/solo/' } } }),
  );
  await page.routeWebSocket(/:8788/, (ws) => {
    const vega = ws.url().includes('/w/vega');
    const server = ws.connectToServer();
    // Die Übersicht kommt vom echten Server (mit Sitzung samt Imperium des Kontos); Season und Welten werden ersetzt.
    server.onMessage((data) => {
      if (typeof data === 'string' && data.startsWith('{"type":"SEASONS_INFO"')) {
        const msg = JSON.parse(data) as Record<string, unknown>;
        const opening = vega && options.vegaOpensAt !== undefined ? { opensAt: options.vegaOpensAt } : {};
        const current = { ...season, tickSeconds: vega ? 3600 : 2, ...opening };
        // Phase 157: die Welten laufen auf verschiedenen Versionen
        ws.send(JSON.stringify({ ...msg, current, past: [], world: worlds[vega ? 0 : 1], worlds, serverVersion: vega ? '0.111.0' : '0.112.0' }));
      } else ws.send(data);
    });
  });
}

/**
 * Eröffnung einer Welt im Admin-Bereich vortäuschen (Phase 175): Der geteilte Admin-Testserver (:8789) darf nicht stillstehen.
 * Die Route zeigt die Welt mit `opensAt` als noch geschlossen und beantwortet ADMIN_WORLD_OPENING selbst, wie es der
 * Server täte (Prüfungen dort: seasonSafety.test.ts). `sent` sammelt die geschickten Zeitpunkte.
 */
export async function routeWorldOpening(page: Page, opensAt: number): Promise<{ sent: (number | null)[] }> {
  const sent: (number | null)[] = [];
  let opening: number | null = opensAt;
  await page.routeWebSocket(/:8789/, (ws) => {
    const server = ws.connectToServer();
    let season: Record<string, unknown> = {};
    const waiting = () => ({ ...season, ...(opening === null ? {} : { opensAt: opening }) });
    server.onMessage((data) => {
      // auch SEASON_UPDATE: parallele Tests ändern das Season-Ende desselben Servers
      if (typeof data === 'string' && /^\{"type":"(WELCOME|SEASON_UPDATE)"/.test(data)) {
        const msg = JSON.parse(data) as { season: Record<string, unknown> };
        season = msg.season;
        ws.send(JSON.stringify({ ...msg, season: waiting() }));
      } else ws.send(data);
    });
    ws.onMessage((data) => {
      if (typeof data === 'string' && data.startsWith('{"type":"ADMIN_WORLD_OPENING"')) {
        const msg = JSON.parse(data) as { requestId: number; opensAt: number | null };
        sent.push(msg.opensAt);
        opening = msg.opensAt;
        ws.send(JSON.stringify({ type: 'ADMIN_RESULT', requestId: msg.requestId, result: { ok: true } }));
        ws.send(JSON.stringify({ type: 'SEASON_UPDATE', season: waiting() }));
      } else server.send(data);
    });
  });
  return { sent };
}

/**
 * 18:00 Uhr Ortszeit in so vielen Tagen: als Zeitpunkt, für ein Feld `datetime-local` und so, wie die deutsche Oberfläche ihn zeigt.
 * Feste Daten in Tests laufen irgendwann ab, und der Server nimmt höchstens 366 Tage im Voraus an (SEASON_END_MAX_DAYS).
 */
export function inDays(days: number): { at: number; input: string; text: string } {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(18, 0, 0, 0);
  const [y, m, d] = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  const two = (n: number) => String(n).padStart(2, '0');
  return { at: date.getTime(), input: `${y}-${two(m)}-${two(d)}T18:00`, text: `${d}.${m}.${y}, 18:00` };
}
