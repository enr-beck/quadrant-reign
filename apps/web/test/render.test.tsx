import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  applyAction,
  MISSIONS,
  getPlayerView,
  getAvailableSpies,
  NEWBIE_PROTECTION_TICKS,
  updateEmpire,
  validateAction,
  getAdminView,
  summarizeSince,
  type AdminAction,
  type FeedbackEntry,
  type HostileLogEntry,
  type ChatMessage,
  type PlayerAction,
} from '@quadrant-reign/game-core';
import { createSession } from '../src/game/setup';
import { eventTone } from '../src/game/text';
import { nextTurnState, type AccountApi, type AdminApi, type ChatApi, type GameApi } from '../src/game/useGame';
import { Account } from '../src/views/Account';
import { Admin } from '../src/views/Admin';
import { parseEmpireSub } from '../src/views/admin/AdminEmpire';
import { adminChanges, parseAdminInput } from '../src/views/admin/draft';
import { HostileTable, IncomingFleets, parseHostilitySub } from '../src/views/admin/AdminHostility';
import { loadSettings } from '../src/settings';
import { SettingsContext } from '../src/useSettings';
import { Chat } from '../src/views/Chat';
import type { Session } from '../src/game/persistence';
import { Galaxy } from '../src/views/Galaxy';
import { Ranking } from '../src/views/Ranking';
import { NewGame } from '../src/views/NewGame';
import type { OnlineJoinProps } from '../src/views/OnlineStart';
import { worldEntries } from '../src/game/worlds';
import type { Site } from '../src/site';
import { NewSeasonNotice } from '../src/components/NewSeasonNotice';
import { Overview } from '../src/views/Overview';
import { Quadrants } from '../src/views/Quadrants';
import { Reports } from '../src/views/Reports';
import Gameplay from '../src/views/Gameplay';
import { Help } from '../src/views/Help';
import { Market } from '../src/views/Market';
import { News, NEWS_PAGE_SIZE } from '../src/views/News';
import { Research } from '../src/views/Research';
import { QueueView } from '../src/views/Queue';
import { Shipyard } from '../src/views/Shipyard';
import { Toasts } from '../src/components/Toasts';
import { StatusBar } from '../src/components/StatusBar';
import { AwayPanel } from '../src/components/AwayPanel';
import { FeedbackButton } from '../src/components/FeedbackDialog';
import { UpdateBanner } from '../src/components/UpdateBanner';
import { I18nContext } from '../src/i18n/I18nContext';
import { createI18n } from '../src/i18n/i18n';

/** fmtPct trennt Zahl und „%“ mit einem geschützten Leerzeichen */
const NBSP = String.fromCharCode(160);

/** Spielstand mitten in der Partie: Spieler hat gebaut, spioniert und angegriffen. */
function midGame(): Session {
  let s = createSession({ playerName: 'Testimperium', race: 'drakonid', opponents: 3, seed: 7 });
  const P = s.playerId;
  s = { ...s, state: updateEmpire(s.state, P, (e) => ({ ...e, ships: { drakonidFlameCruiser: 40, drakonidMistStalker: 20 } })) };
  for (let t = 0; t < NEWBIE_PROTECTION_TICKS; t++) s = nextTurnState(s);
  const act = (a: PlayerAction) => {
    if (validateAction(s.state, a).ok) s = { ...s, state: applyAction(s.state, a) };
  };
  const targets = Object.keys(s.state.empires).filter((id) => id !== P);
  for (const t of targets) {
    act({ type: 'SPY', empireId: P, targetId: t, mission: 'recon', spies: { drakonidMistStalker: Math.min(5, getAvailableSpies(s.state.empires[P]!)) } });
    act({ type: 'LAUNCH_ATTACK', empireId: P, targetId: t, ships: { drakonidFlameCruiser: 10 } });
  }
  act({ type: 'BUILD', empireId: P, building: 'dock', count: 1 });
  for (let t = 0; t < 12; t++) s = nextTurnState(s); // Drakoniden fliegen 10 Ticks
  return s;
}

const NO_FEEDBACK: AdminApi['feedback'] = { entries: [], unread: 0, markRead: () => {} };
const NO_HOSTILE: AdminApi['hostile'] = { last: null, query: () => 1 };
const NO_EMPIRE_DETAIL: AdminApi['empireDetail'] = { last: null, query: () => 1 };
const NO_SEASONS: AdminApi['seasons'] = { overview: null, detail: null, archived: null, queryOverview: () => 1, queryDetail: () => 1, archive: () => 1, scheduleEnd: () => 1, startNew: () => 1, setOpening: () => 1 };
const NO_SETTINGS: AdminApi['settings'] = { view: null, query: () => {}, set: () => 1 };
const NO_ACCOUNTS: AdminApi['accounts'] = { lastReset: null, resetPassword: () => 1 };

const NO_REPORTS: AdminApi['chatReports'] = { entries: [], open: 0, markDone: () => {} };

/** Chat einer Online-Partie für Render-Tests */
function chatApi(messages: ChatMessage[] = [], extra: Partial<ChatApi> = {}): ChatApi {
  return {
    messages,
    historySeq: 0,
    rooms: [],
    blocked: [],
    unread: {},
    unreadTotal: 0,
    lastResult: null,
    sendError: null,
    send: () => true,
    react: () => true,
    room: () => 1,
    block: () => 1,
    report: () => 1,
    markSeen: () => {},
    older: {},
    olderLoaded: null,
    loadOlder: () => 1,
    ...extra,
  };
}

function api(
  session: Session,
  mode: 'local' | 'online' = 'local',
  chat: ChatApi = chatApi(),
  admin: AdminApi | null = null,
  account: AccountApi | null = null,
): GameApi {
  return {
    view: getPlayerView(session.state, session.playerId),
    check: (a) => validateAction(session.state, a),
    dispatch: (a) => validateAction(session.state, a),
    local: mode === 'local' ? { nextTurn: () => {}, autoTickSeconds: 0, setAutoTick: () => {}, saveFailed: false } : null,
    online:
      mode === 'online'
        ? {
            serverUrl: 'ws://localhost:8787',
            connected: false,
            nextTickAt: Date.now() + 12_000,
            tickIntervalMs: 30_000,
            notice: 'INSUFFICIENT_CREDITS',
            noticeSeq: 1,
            dismissNotice: () => {},
            chat,
            admin,
            adminEmpires: [],
            account,
            push: null,
            reports: { pages: [], query: () => null },
            season: { endsAt: null, endedAt: null },
          }
        : null,
    achievements: { scope: mode === 'local' ? 'browser' : 'account', progress: { earned: [], best: {} }, available: true, fresh: null, query: () => {} },
  };
}

const onlineProps = (overrides: Partial<OnlineJoinProps> = {}): OnlineJoinProps => ({
  phase: 'idle',
  error: null,
  username: null,
  savedRecord: null,
  serverSelection: true,
  onJoin: () => {},
  onResume: () => {},
  onForget: () => {},
  onLogout: () => {},
  onCreateEmpire: () => {},
  onLinkEmpire: () => {},
  account: null,
  newSeason: false,
  onDismissNewSeason: () => {},
  ...overrides,
});

const WORLDS = worldEntries('wss://game.example', [
  { id: 'vega', name: 'Vega', path: '/w/vega' },
  { id: 'prisma', name: 'Prisma', path: '/' },
]);
/** Bereiche der Seite (Phase 165) */
const OVERVIEW: Site = { mode: { kind: 'overview' }, worlds: WORLDS, world: null, solo: '/solo/' };
const IN_VEGA: Site = { mode: { kind: 'world', id: 'vega' }, worlds: WORLDS, world: WORLDS[0]!, solo: '/solo/' };
const SOLO: Site = { mode: { kind: 'solo' }, worlds: WORLDS, world: null, solo: '/solo/' };
const startPage = { onStart: () => {}, loadStatus: 'none', loginUrl: 'wss://game.example', onEnter: () => {} } as const;

describe('Ansichten rendern ohne Fehler', () => {
  const session = midGame();
  const game = api(session);

  it('Spielstand enthält Kampf- und Spionageberichte des Spielers', () => {
    const types = new Set(session.state.events.filter((e) => e.empireId === session.playerId).map((e) => e.type));
    expect(types).toContain('COMBAT');
    expect(types).toContain('SPY_REPORT');
  });

  it.each([
    ['StatusBar', StatusBar],
    ['Overview', Overview],
    ['Quadrants', Quadrants],
    ['Shipyard', Shipyard],
    ['Research', Research],
    ['Market', Market],
    ['Galaxy', Galaxy],
    ['Ranking', Ranking],
    ['Reports', Reports],
    ['Help', Help],
    ['News', News],
  ] as const)('%s', (_name, View) => {
    const html = renderToStaticMarkup(<View game={game} navigate={() => {}} />);
    expect(html.length).toBeGreaterThan(100);
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('NaN');
  });

  it('Markt: Kursgraph mit Linie, Grundkurs, Beschreibung und Tabelle', () => {
    const html = renderToStaticMarkup(<Market game={game} />);
    const { history } = game.view.markets.titanium;
    expect(history.amount.length).toBeGreaterThan(1);
    expect(html).toMatch(/<path class="series" d="M[^"]+"/);
    // ein Punkt je abgeschlossenem Tick plus der laufende Tick
    expect(html.match(/<path class="series" d="([^"]+)"/)![1]!.split(' ')).toHaveLength(history.amount.length + 1);
    expect(html).toContain('class="base"');
    expect(html).toMatch(/role="img" aria-label="Kursverlauf von Tick \d+ bis \d+: zwischen/);
    // Tabellenzeilen erst beim Aufklappen (bis zu 1.000 Werte)
    expect(html).toContain('<details class="chart-table"><summary>Werte als Tabelle</summary>');
    expect(html.match(/<details class="chart-table">.*?<\/details>/)![0]).not.toContain('<td');
  });

  it('Kommandozentrale: Verlauf mit Kennzahl-Auswahl, Punkte zuerst, Tabelle', () => {
    const html = renderToStaticMarkup(<Overview game={game} navigate={() => {}} />);
    const { history } = game.view.self;
    expect(history.length).toBeGreaterThan(1);
    expect(html).toContain('<div class="overview-slot span-3" data-panel="history">');
    expect(html).toMatch(/role="group" aria-label="Kennzahl"/);
    expect(html.match(/aria-pressed="(true|false)"/g)).toHaveLength(5);
    expect(html).toMatch(/<button class="active" aria-pressed="true">Punkte<\/button>/);
    expect(html.match(/<figure class="line-chart history-chart">[\s\S]*?<path class="series" d="([^"]+)"/)![1]!.split(' ')).toHaveLength(history.length);
    expect(html).toMatch(/role="img" aria-label="Punkte von Tick \d+ bis \d+: von [\d.]+ auf [\d.]+, zwischen/);
    expect(html).not.toContain('<td class="num" data-label="Punkte">');
  });

  it('Kommandozentrale: Anteil je Gebäude an den Quadranten (0.71.1)', () => {
    const html = renderToStaticMarkup(<Overview game={game} navigate={() => {}} />);
    expect(html.match(/<td class="dim"><span class="value-tip"><button[^>]*aria-label="Anteil [^"]+ an deinen Quadranten: [\d,]+\xa0%"/g)!.length).toBeGreaterThan(0);
  });

  it('Kommandozentrale: Glückwunsch nach dem letzten Auftrag nur, solange der Abschluss unter den letzten Ereignissen steht (0.71.1)', () => {
    const P = session.playerId;
    const done = updateEmpire(session.state, P, (e) => ({ ...e, missionsDone: MISSIONS.map((q) => q.id), missionsActive: [] }));
    const last = MISSIONS[MISSIONS.length - 1]!.id;
    const fresh = { ...session, state: { ...done, events: [...done.events, { id: 9_999, tick: done.tick, empireId: P, type: 'MISSION_COMPLETED' as const, mission: last, reward: { credits: 1, titanium: 0, nexium: 0 } }] } };
    expect(renderToStaticMarkup(<Overview game={api(fresh)} navigate={() => {}} />)).toContain('Alle Aufträge erledigt');
    // später: der Abschluss ist aus den letzten Ereignissen verschwunden
    const later = { ...session, state: { ...done, events: done.events.filter((ev) => ev.type !== 'MISSION_COMPLETED') } };
    const html = renderToStaticMarkup(<Overview game={api(later)} navigate={() => {}} />);
    expect(html).not.toContain('Alle Aufträge erledigt');
    expect(html).not.toContain('data-mission=');
  });

  it('Rangliste: Treemap mit einer Kachel je Imperium, eigenes umrandet, Legende', () => {
    const html = renderToStaticMarkup(<Ranking game={game} />);
    const n = Object.keys(game.view.empires).length;
    // Eigene Kachel als Gruppe, fremde seit Phase 106 als Link in die Galaxie
    expect(html.match(/<g class="tile own" data-empire="([^"]+)"/g)).toHaveLength(1);
    expect(html.match(/<g class="tile own" data-empire="([^"]+)"/)![1]).toBe(game.view.playerId);
    expect(html.match(/<a class="tile" data-empire="[^"]+" href="#galaxy\/empire-[^"]+" aria-label="\d+\. Platz: [^"]+ – in der Galaxie öffnen"/g)).toHaveLength(n - 1);
    expect(html).toContain('class="own-ring"');
    expect(html).toMatch(/role="group" aria-label="Größe der \d+ Imperien nach Punkten: /);
    expect(html).toContain('<ul aria-label="Rassen">');
    expect(html).toContain('<radialGradient');
  });

  it('Rangliste: alle Imperien, eigenes hervorgehoben, Plätze aufsteigend', () => {
    const html = renderToStaticMarkup(<Ranking game={game} />);
    const rows = html.match(/<tr[ >]/g)!.length - 1; // ohne Kopfzeile
    expect(rows).toBe(Object.keys(game.view.empires).length);
    expect(html).toMatch(/<tr class="highlight" aria-current="true">/);
    expect(html).toContain('>Du</span>');
    expect(html).toMatch(/Dein Platz: \d+ von \d+/);
  });

  it('Rangliste der Allianzen: KI-Allianz gekennzeichnet (Phase 127)', () => {
    const s = createSession({ playerName: 'Rangler', race: 'terran', opponents: 3, seed: 4 });
    const [k1, k2] = Object.values(s.state.empires).filter((e) => e.isAI).map((e) => e.id);
    let state = applyAction(s.state, { type: 'ALLIANCE_FOUND', empireId: k1!, name: 'Stellar Foedus', tag: 'STEF' });
    state = applyAction(state, { type: 'ALLIANCE_INVITE', empireId: k1!, targetId: k2! });
    state = applyAction(state, { type: 'ALLIANCE_ACCEPT', empireId: k2!, allianceId: 1 });
    const html = renderToStaticMarkup(<Ranking game={api({ ...s, state })} />);
    expect(html).toMatch(/Stellar Foedus <span class="tag alliance-tag">\[STEF\]<\/span><span class="tag">KI<\/span>/);
  });

  it('Galaxie: erreichbare Ziele mit Aktionen, gesperrte gesammelt mit Grund', () => {
    const html = renderToStaticMarkup(<Galaxy game={game} navigate={() => {}} />);
    expect(html).toContain('Erreichbare Ziele');
    expect(html).toMatch(/Eigene Quadranten: [\d.,]+ · erreichbar: ab [\d.,]+ Quadranten/);
    const [targets, blocked = ''] = html.split('Derzeit nicht erreichbar');
    expect(targets).toContain('>Angriff</button>');
    expect(blocked).not.toContain('<button');
  });

  it('Galaxie: ein viel größeres Imperium ist erreichbar (Korridor nach oben offen, Phase 47)', () => {
    const s = midGame();
    const enemy = Object.keys(s.state.empires).find((id) => id !== s.playerId)!;
    const state = updateEmpire(s.state, enemy, (e) => ({ ...e, quadrants: e.quadrants * 20, protectedUntilTick: 0 }));
    const html = renderToStaticMarkup(<Galaxy game={api({ ...s, state })} navigate={() => {}} />);
    expect(html.split('Derzeit nicht erreichbar')[0]).toContain(state.empires[enemy]!.name);
  });

  it('Galaxie: Racherecht macht ein zu kleines Imperium erreichbar und ist markiert', () => {
    const s = midGame();
    const P = s.playerId;
    const enemy = Object.keys(s.state.empires).find((id) => id !== P)!;
    // Gegner weit unterhalb des Korridors: der Spieler wächst
    let state = updateEmpire(s.state, enemy, (e) => ({ ...e, protectedUntilTick: 0 }));
    state = updateEmpire(state, P, (e) => ({ ...e, quadrants: e.quadrants * 100 }));
    const name = state.empires[enemy]!.name;
    const blockedHtml = renderToStaticMarkup(<Galaxy game={api({ ...s, state })} navigate={() => {}} />);
    expect(blockedHtml.split('Derzeit nicht erreichbar')[1]).toContain(name);

    state = updateEmpire(state, P, (e) => ({ ...e, revengeUntilByTarget: { [enemy]: state.tick + 7 }, lastAttackTickByTarget: {} }));
    const html = renderToStaticMarkup(<Galaxy game={api({ ...s, state })} navigate={() => {}} />);
    const [targets] = html.split('Derzeit nicht erreichbar');
    expect(targets).toContain(name);
    expect(targets).toMatch(/<span class="tag revenge" title="[^"]+">Racherecht · noch 7 T<\/span>/);
  });

  it('Galaxie: spät beigetretenes, noch geschütztes Imperium sieht, wen es danach erreichen kann', () => {
    const s = midGame();
    const late = { ...s, state: updateEmpire(s.state, s.playerId, (e) => ({ ...e, protectedUntilTick: s.state.tick + 10 })) };
    const html = renderToStaticMarkup(<Galaxy game={api(late)} navigate={() => {}} />);
    expect(html).toContain(`Du stehst bis Tick ${late.state.tick + 10} unter Anfängerschutz`);
    expect(html).not.toContain('>Angriff</button>');
    expect(html).toContain('erreichbar nach Ende deines Anfängerschutzes');
  });

  it('Update-Hinweis: neue Version mit Link zum Neuladen und „Später“', () => {
    const html = renderToStaticMarkup(<UpdateBanner update={{ version: '0.16.0', build: 'abc123' }} onDismiss={() => {}} />);
    expect(html).toContain('role="status"');
    expect(html).toContain('Version 0.16.0 ist verfügbar.');
    expect(html).toContain('Dein Spielstand bleibt erhalten.');
    expect(html).toContain('<a class="button primary" href="?v=abc123#news/0.16.0">Jetzt neu laden</a>');
    expect(html).toContain('>Später</button>');
    // Gleiche Versionsnummer, neuer Build: ohne Nummer
    const same = renderToStaticMarkup(<UpdateBanner update={{ version: '0.0.0-test', build: 'other' }} onDismiss={() => {}} />);
    expect(same).toContain('Eine neue Version ist verfügbar.');
  });

  it('NewGame', () => {
    const html = renderToStaticMarkup(<NewGame {...startPage} site={SOLO} loadStatus="incompatible" online={onlineProps()} />);
    expect(html).toContain('Terraner');
    expect(html).toContain('älteren Version');
    expect(html).toContain('Spiel starten');
  });

  it('Bereiche der Seite (Phase 165): Übersicht mit Welten und Einzelspiel, Welt und Einzelspiel mit Rückweg', () => {
    const record = { url: 'wss://game.example/w/vega', active: true, session: 's', username: 'Cap', token: null, playerId: null, name: 'Liga' };
    const overview = renderToStaticMarkup(<NewGame {...startPage} site={OVERVIEW} online={onlineProps({ savedRecord: record })} />);
    expect(overview).toContain('data-world="vega"');
    expect(overview).toContain('data-testid="solo-card"');
    expect(overview).toContain('In Vega fortsetzen');
    expect(overview).toContain('href="#account"');
    expect(overview).not.toContain('href="/#worlds"');
    expect(overview).not.toContain('Spiel starten');
    // Angemeldet, aber gegründet wird nur in der Welt
    const authed = renderToStaticMarkup(<NewGame {...startPage} site={OVERVIEW} online={onlineProps({ phase: 'authenticated', savedRecord: record })} />);
    expect(authed).not.toContain('Imperium gründen');
    // Anmeldung hier nicht möglich: Verweis auf die Seite der Welt
    const elsewhere = renderToStaticMarkup(<NewGame {...startPage} site={OVERVIEW} online={onlineProps({ phase: 'failed', error: 'PROTOCOL_MISMATCH' })} />);
    expect(elsewhere).toContain('<a class="button primary" href="/w/vega/">In Vega anmelden</a>');
    // Ohne Weltliste bleibt das Einzelspiel
    const empty = renderToStaticMarkup(<NewGame {...startPage} site={{ ...OVERVIEW, worlds: [] }} online={onlineProps()} />);
    expect(empty).toContain('Server nicht erreichbar');
    expect(empty).toContain('href="/solo/"');
    for (const site of [IN_VEGA, SOLO]) {
      const html = renderToStaticMarkup(<NewGame {...startPage} site={site} online={onlineProps()} />);
      expect(html).toContain('<a class="button" href="/#worlds">Zur Weltauswahl</a>');
      expect(html).not.toContain('data-testid="solo-card"');
    }
  });

  it('Startbildschirm und Hilfe verlinken die Spielanleitung', () => {
    const start = renderToStaticMarkup(<NewGame {...startPage} site={OVERVIEW} online={onlineProps()} />);
    expect(start).toContain('<a class="button" href="#gameplay">Spielanleitung</a>');
    const session = midGame();
    const help = renderToStaticMarkup(<Help game={api(session)} navigate={() => {}} sub="combat" />);
    expect(help).toContain('href="#gameplay">Spielanleitung mit Bildern</a>');
    // Inhaltsverzeichnis mit eigener Adresse je Thema, nur das gewählte Thema (0.90.0)
    expect(help).toContain('<a href="#help/basics">');
    expect(help).toContain('<a href="#help/combat" aria-current="page">');
    expect(help).toContain('id="help-combat"');
    expect(help).not.toContain('id="help-basics"');
    // Rassen mit Boni und Schiffstabelle (Werte aus game-core), zuerst die eigene Rasse
    const races = renderToStaticMarkup(<Help game={api(session)} navigate={() => {}} sub="races" />);
    expect(races).toContain('Rassen &amp; ihre Schiffe');
    expect(races).toContain(`Boni: −30${NBSP}% Kampfverluste, +20${NBSP}% eroberte Quadranten, −10 Ticks Flugzeit`);
    expect(races).toContain('<td class="num" data-label="Angriff">54</td>');
    expect(races.match(/class="race-guide"/g)).toHaveLength(1);
    // Phase 89: keine geplanten Boni mehr
    expect(races).not.toContain('class="dim planned"');
    const collective = { ...session, state: updateEmpire(session.state, session.playerId, (e) => ({ ...e, race: 'collective' as const })) };
    expect(renderToStaticMarkup(<Help game={api(collective)} navigate={() => {}} sub="races" />)).toContain('<td class="num" data-label="Credits">850 (1.000)</td>');
  });

  it('Spielanleitung je Sprache, mit Rückweg ins Spiel oder zum Start', () => {
    const de = renderToStaticMarkup(<Gameplay inGame backHref="#market" />);
    expect(de).toContain('<h1>So spielt sich Quadrant Reign</h1>');
    expect(de).toContain('src="./gameplay/screenshots/de/02-command-center.webp"');
    // Rückweg in den zuletzt offenen Reiter
    expect(de).toContain('<a class="button" href="#market">Zurück zum Spiel</a>');
    const en = renderToStaticMarkup(
      <I18nContext.Provider value={createI18n('en')}>
        <Gameplay inGame={false} />
      </I18nContext.Provider>,
    );
    expect(en).toContain('src="./gameplay/screenshots/en/02-command-center.webp"');
    expect(en).toContain('<a class="button" href="#">Back to the start</a>');
    expect(en).not.toContain('Zurück');
  });

  it('Quadranten, Werft und Forschung zeigen laufende Aufträge mit Restdauer', () => {
    const s = createSession({ playerName: 'Bauherr', race: 'drakonid', opponents: 1, seed: 3 });
    const empty = api(s);
    expect(renderToStaticMarkup(<Quadrants game={empty} />)).toContain('Keine Einrichtungen im Bau und keine Quadrantenkäufe unterwegs.');
    expect(renderToStaticMarkup(<Shipyard game={empty} />)).toContain('Keine Schiffe im Bau.');
    expect(renderToStaticMarkup(<Research game={empty} />)).toContain('Gerade läuft keine Forschung.');

    const busy: Session = {
      ...s,
      state: updateEmpire(s.state, s.playerId, (e) => ({
        ...e,
        buildQueue: [
          { building: 'dock', count: 2, ticksLeft: 3 },
          { building: 'titaniumMine', count: 3, ticksLeft: 1 },
        ],
        shipQueue: [{ shipType: 'drakonidFlameCruiser', count: 4, ticksLeft: 7 }],
        activeResearch: { research: 'deepDrilling', ticksLeft: 9 },
      })),
    };
    const quadrants = renderToStaticMarkup(<Quadrants game={api(busy)} />);
    // Was zuerst fertig wird, steht oben
    expect(quadrants).toMatch(/3× Titanium-Mine.*noch 1 Tick\(s\).*2× Dock.*noch 3 Tick\(s\)/s);
    expect(quadrants).toContain('aria-label="Fortschritt: 3× Titanium-Mine"');
    expect(quadrants).not.toContain('fertig gegen');
    expect(renderToStaticMarkup(<Shipyard game={api(busy)} />)).toMatch(/4× Flammenkreuzer.*noch 7 Tick\(s\)/s);
    expect(renderToStaticMarkup(<Research game={api(busy)} />)).toMatch(/Tiefenbohrer, Stufe 1.*noch 9 Tick\(s\)/s);
    // Online mit voraussichtlicher Uhrzeit
    expect(renderToStaticMarkup(<Research game={api(busy, 'online')} />)).toMatch(/noch 9 Tick\(s\).*fertig gegen \d{1,2}:\d{2}/s);
  });

  it('Flottenbewegungen in Galaxie und Kommandozentrale, online mit Uhrzeit', () => {
    const s = createSession({ playerName: 'Flotte', race: 'drakonid', opponents: 1, seed: 3 });
    const enemy = Object.keys(s.state.empires).find((id) => id !== s.playerId)!;
    const enemyName = s.state.empires[enemy]!.name;
    const moving: Session = {
      ...s,
      state: updateEmpire(s.state, s.playerId, (e) => ({
        ...e,
        fleets: [
          { id: 1, targetId: enemy, ships: { drakonidFlameCruiser: 4 }, phase: 'outbound', ticksLeft: 5 },
          { id: 2, targetId: enemy, ships: { drakonidFlameCruiser: 1 }, phase: 'returning', ticksLeft: 2 },
        ],
      })),
    };
    const galaxy = renderToStaticMarkup(<Galaxy game={api(moving)} navigate={() => {}} />);
    expect(galaxy).toContain('Flottenbewegungen');
    expect(galaxy).toMatch(new RegExp(`#1 → ${enemyName}.*Ankunft in 5 Tick\\(s\\).*4× Flammenkreuzer`, 's'));
    expect(galaxy).toMatch(new RegExp(`#2 ← ${enemyName}.*Rückkehr in 2 Tick\\(s\\)`, 's'));
    expect(galaxy).not.toMatch(/\(gegen \d/);
    const online = renderToStaticMarkup(<Overview game={api(moving, 'online')} navigate={() => {}} />);
    expect(online).toMatch(/Ankunft in 5 Tick\(s\) \(gegen \d{1,2}:\d{2}\)/);
    // Ohne Flotten: Hinweis statt leerer Liste
    expect(renderToStaticMarkup(<Galaxy game={api(s)} navigate={() => {}} />)).toContain('Keine Flotten unterwegs.');
  });

  it('Warteschlangen: Einträge mit Status, Verschieben, Entfernen; Ereignisse', () => {
    const s = createSession({ playerName: 'Planer', race: 'drakonid', opponents: 1, seed: 3 });
    const P = s.playerId;
    const empty = api(s);
    // Leere Warteschlangen sind auf der Quadranten-Seite ausgeblendet
    expect(renderToStaticMarkup(<Quadrants game={empty} />)).not.toContain('Warteschlange:');
    // Reihenfolge: Im Bau, Quadranten annektieren, dann die Einrichtungen
    const page = renderToStaticMarkup(<Quadrants game={empty} />);
    expect(page.indexOf('>Im Bau<')).toBeLessThan(page.indexOf('>Quadranten annektieren<'));
    expect(page.indexOf('>Quadranten annektieren<')).toBeLessThan(page.indexOf('>Einrichtungen<'));
    expect(page.indexOf('>Im Bau<')).toBeGreaterThan(-1);

    let state = updateEmpire(s.state, P, (e) => ({ ...e, resources: { credits: 0, titanium: 0, nexium: 0 }, activeResearch: { research: 'weaponTech', ticksLeft: 4 } }));
    const add = (order: PlayerAction & { type: 'QUEUE_ADD' }) => (state = applyAction(state, order));
    add({ type: 'QUEUE_ADD', empireId: P, order: { kind: 'building', building: 'dock', count: 2 } });
    add({ type: 'QUEUE_ADD', empireId: P, order: { kind: 'building', building: 'spaceport', count: 5 } });
    add({ type: 'QUEUE_ADD', empireId: P, order: { kind: 'annex', count: 7 } });
    add({ type: 'QUEUE_ADD', empireId: P, order: { kind: 'ship', shipType: 'drakonidFlameCruiser', count: 3 } });
    add({ type: 'QUEUE_ADD', empireId: P, order: { kind: 'research', research: 'weaponTech' } });
    add({ type: 'QUEUE_ADD', empireId: P, order: { kind: 'research', research: 'deepDrilling' } });
    const game = api({ ...s, state });

    const quadrants = renderToStaticMarkup(<Quadrants game={game} />);
    expect(quadrants).toMatch(/2× Dock.*wartet: Nicht genug Credits.*5× Weltraumhafen/s);
    expect(quadrants).toContain('2 von 10');
    expect(quadrants).toContain('7 Quadrant(en)');
    expect(quadrants).toContain('aria-label="5× Weltraumhafen nach oben"');
    expect(quadrants).toContain('aria-label="2× Dock entfernen"');
    // Der erste Eintrag kann nicht weiter nach oben
    expect(quadrants).toMatch(/<button class="icon" aria-label="2× Dock nach oben" disabled=""/);
    expect(quadrants).toContain('>Einreihen</button>');

    // Streng (Standard): Das Dock wartet auf Credits, alles darunter wartet mit (Phase 126)
    expect(renderToStaticMarkup(<Shipyard game={game} />)).toMatch(/Warteschlange: Schiffe.*3× Flammenkreuzer.*wartet auf einen Eintrag darüber/s);
    // Forschung: Zielstufen nach laufender Forschung
    const research = renderToStaticMarkup(<Research game={game} />);
    expect(research).toMatch(/Waffentechnologie, Stufe 2.*wartet auf einen Eintrag darüber.*Tiefenbohrer, Stufe 1/s);
    // Online mit Uhrzeit des frühesten Endes, mit Tag nur, wenn es nicht heute ist
    const online = api({ ...s, state }, 'online');
    const researchAt = (nextTickAt: number) =>
      renderToStaticMarkup(<Research game={{ ...online, online: { ...online.online!, nextTickAt, tickIntervalMs: 1 } }} />);
    expect(researchAt(Date.now())).toMatch(/fertig frühestens in \d+ Tick\(s\) · gegen \d{1,2}:\d{2}</);
    expect(researchAt(Date.now() + 48 * 3_600_000)).toMatch(/fertig frühestens in \d+ Tick\(s\) · [A-Z][a-z]\., \d{1,2}\. \S+, gegen \d{1,2}:\d{2}</);
    // Je Art verschieben die Pfeile am nächsten Eintrag derselben Art vorbei
    expect(quadrants).toMatch(/<button class="icon" aria-label="7 Quadrant\(en\) nach oben" disabled=""/);

    // Reiter „Warteschlange“: alle Arten in einer Liste, Schalter, ganz nach oben
    const shared = renderToStaticMarkup(<QueueView game={game} navigate={() => {}} />);
    expect(shared).toMatch(/Gemeinsame Warteschlange.*2× Dock.*5× Weltraumhafen.*7 Quadrant\(en\).*3× Flammenkreuzer.*Waffentechnologie, Stufe 2.*Tiefenbohrer, Stufe 1/s);
    expect(shared).toContain('6 Einträge');
    expect(shared).toMatch(/aria-pressed="true"[^>]*>Streng</);
    expect(shared).toContain('aria-label="7 Quadrant(en) ganz nach oben"');
    expect(shared).toMatch(/<button class="icon" aria-label="2× Dock ganz nach oben" disabled=""/);
    // Erstes machbares: jeder Eintrag zeigt, worauf er selbst wartet
    const loose = api({ ...s, state: applyAction(state, { type: 'SET_QUEUE_MODE', empireId: P, mode: 'firstPossible' }) });
    const looseView = renderToStaticMarkup(<QueueView game={loose} navigate={() => {}} />);
    expect(looseView).toMatch(/aria-pressed="true"[^>]*>Erstes machbares</);
    expect(looseView).toMatch(/3× Flammenkreuzer.*wartet: /s);
    expect(looseView).not.toContain('wartet auf einen Eintrag darüber');

    // Ereignisse aus der Warteschlange
    const started = renderToStaticMarkup(
      <Overview game={api({ ...s, state: { ...state, events: [
        { id: 900, tick: 1, empireId: P, type: 'QUEUE_STARTED', order: { kind: 'building', building: 'dock', count: 2 } },
        { id: 901, tick: 1, empireId: P, type: 'QUEUE_DROPPED', order: { kind: 'research', research: 'reinforcedShields' }, reason: 'RESEARCH_LOCKED' },
      ] } })} navigate={() => {}} />,
    );
    expect(started).toContain('Warteschlange: 2× Dock gestartet');
    expect(started).toMatch(/Warteschlange: Verstärkte Schilde verworfen – /);
  });

  it('Berichte über die Adresse: aufgeklappt, markiert, Hinweis bei fehlendem Bericht; Links aus der Kommandozentrale', () => {
    const s = midGame();
    const view = getPlayerView(s.state, s.playerId);
    const combat = view.events.find((e) => e.type === 'COMBAT')!;
    const html = renderToStaticMarkup(<Reports game={api(s)} navigate={() => {}} sub={String(combat.id)} />);
    expect(html).toContain(`<li id="report-${combat.id}" class="${eventTone(combat)}" aria-current="true"><button class="link" aria-expanded="true">`);
    expect(html).toContain('Verluste Angreifer');
    expect(html).not.toContain('nicht mehr vorhanden');
    // Nur ein Bericht ist offen
    expect(html.match(/aria-expanded="true"/g)).toHaveLength(1);

    const missing = renderToStaticMarkup(<Reports game={api(s)} navigate={() => {}} sub="999999" />);
    expect(missing).toContain('Dieser Bericht ist nicht mehr vorhanden.');
    expect(missing).not.toContain('aria-expanded="true"');
    expect(renderToStaticMarkup(<Reports game={api(s)} navigate={() => {}} sub="abc" />)).toContain('nicht mehr vorhanden');

    const overview = renderToStaticMarkup(<Overview game={api(s)} navigate={() => {}} />);
    expect(overview).toMatch(/<a href="#reports\/\d+">/);
  });

  it('Kampfbericht zeigt Recycling nur, wenn eine Seite Credits bekommen hat', () => {
    const s = midGame();
    const combat = s.state.events.find((e) => e.empireId === s.playerId && e.type === 'COMBAT')!;
    const plain = renderToStaticMarkup(<Reports game={api(s)} navigate={() => {}} sub={String(combat.id)} />);
    expect(plain).not.toContain('Recycling');
    if (combat.type !== 'COMBAT') throw new Error('kein Kampf');
    const recycled = { ...combat, report: { ...combat.report, defenderRecycled: 1234 } };
    const state = { ...s.state, events: s.state.events.map((e) => (e === combat ? recycled : e)) };
    const html = renderToStaticMarkup(<Reports game={api({ ...s, state })} navigate={() => {}} sub={String(combat.id)} />);
    expect(html).toContain('<tr><th>Recycling Verteidiger</th><td>1.234 Credits</td></tr>');
    expect(html).not.toContain('Recycling Angreifer');
  });

  it('Kampfbericht zeigt Bergung nur, wenn eine Seite Titanium zurückbekommen hat', () => {
    const s = midGame();
    const combat = s.state.events.find((e) => e.empireId === s.playerId && e.type === 'COMBAT')!;
    if (combat.type !== 'COMBAT') throw new Error('kein Kampf');
    const plain = renderToStaticMarkup(<Reports game={api(s)} navigate={() => {}} sub={String(combat.id)} />);
    expect(plain).not.toContain('Bergung');
    const salvaged = { ...combat, report: { ...combat.report, attackerSalvaged: 2500 } };
    const state = { ...s.state, events: s.state.events.map((e) => (e === combat ? salvaged : e)) };
    const html = renderToStaticMarkup(<Reports game={api({ ...s, state })} navigate={() => {}} sub={String(combat.id)} />);
    expect(html).toContain('<tr><th>Bergung Angreifer</th><td>2.500 Titanium</td></tr>');
    expect(html).not.toContain('Bergung Verteidiger');
  });

  it('Neuigkeiten: jede Version mit eigener Adresse, zehn je Seite, Sprung auf die Seite der Version', () => {
    const first = renderToStaticMarkup(<News game={api(midGame())} navigate={() => {}} />);
    expect(first.match(/class="panel news-entry( collapsed)?"/g)).toHaveLength(NEWS_PAGE_SIZE);
    // Nur die neueste Version ist aufgeklappt (0.90.1)
    expect(first.match(/class="panel news-entry"/g)).toHaveLength(1);
    expect(first).not.toContain('Version 0.1.0');
    expect(first).toContain('Seite 1 von');
    const html = renderToStaticMarkup(<News game={api(midGame())} navigate={() => {}} sub="0.1.0" />);
    expect(html).toContain('<a href="#news/0.1.0">Version 0.1.0</a> · <time');
    expect(html).not.toContain('<span class="badge">aktuell</span>');
  });

  it('Neuigkeiten: Art jedes Punkts und Zeitpunkt der Veröffentlichung', () => {
    const html = renderToStaticMarkup(<News game={api(midGame())} navigate={() => {}} sub="0.17.0" />);
    expect(html).toContain('<time dateTime="2026-12-05T21:21:49+01:00">');
    expect(html).toContain('<span class="news-kind added">Neu</span> Eine Spielanleitung mit Screenshots');
    const v05 = renderToStaticMarkup(<News game={api(midGame())} navigate={() => {}} sub="0.5.0" />);
    expect(v05).toContain('<span class="news-kind changed">Geändert</span> Das Spiel heißt jetzt Quadrant Reign.');
    const en = renderToStaticMarkup(
      <I18nContext.Provider value={createI18n('en')}>
        <News game={api(midGame())} navigate={() => {}} sub="0.5.0" />
      </I18nContext.Provider>,
    );
    expect(en).toContain('<span class="news-kind changed">Changed</span> The game is now called Quadrant Reign.');
  });

  it('Chat: Reiter je Kanal, Nachrichten als Text, Namen mit Menü, Blockierliste vom Server', () => {
    const s = midGame();
    const others = Object.keys(s.state.empires).filter((id) => id !== s.playerId);
    const human = others[0]!;
    const dm = [s.playerId, human].sort().join(':');
    const messages: ChatMessage[] = [
      { id: 1, channel: 'general', empireId: human, name: 'Liga', text: '<b>Hallo</b> & willkommen', sentAt: Date.UTC(2026, 11, 5, 20, 0) },
      { id: 2, channel: 'general', empireId: s.playerId, name: 'Testimperium', text: 'Danke!', sentAt: Date.UTC(2026, 11, 5, 20, 1) },
      { id: 3, channel: 'room:handel', empireId: human, name: 'Liga', text: 'Nur im Raum', sentAt: Date.UTC(2026, 11, 5, 20, 2) },
      { id: 4, channel: `dm:${dm}`, empireId: human, name: 'Liga', text: 'Psst', sentAt: Date.UTC(2026, 11, 5, 20, 3) },
    ];
    const chat = chatApi(messages, {
      rooms: [{ key: 'handel', name: 'Handel', members: 2 }],
      blocked: [{ empireId: others[1]!, name: 'Störer' }],
      unread: { 'room:handel': 1, [`dm:${dm}`]: 1 },
      unreadTotal: 2,
    });
    const html = renderToStaticMarkup(
      <SettingsContext.Provider value={{ settings: loadSettings(null, ['de']), setSettings: () => {} }}>
        <Chat game={api(s, 'online', chat)} navigate={() => {}} />
      </SettingsContext.Provider>,
    );
    // Reiter: allgemein (gewählt), Raum und Direktgespräch mit Zähler
    expect(html).toContain('role="tablist" aria-label="Chat-Kanäle"');
    expect(html).toMatch(/aria-selected="true" class="active">Allgemein</);
    expect(html).toContain('title="1 ungelesen">#Handel<span class="badge" aria-hidden="true">1</span>');
    expect(html).toContain(`>@${s.state.empires[human]!.name}<`);
    // nur der gewählte Kanal; Text, kein HTML
    expect(html).toContain('&lt;b&gt;Hallo&lt;/b&gt; &amp; willkommen');
    expect(html).not.toContain('<b>Hallo</b>');
    expect(html).not.toContain('Nur im Raum');
    expect(html).not.toContain('Psst');
    expect(html).toContain('role="log"');
    expect(html).toContain('(du)');
    // fremde Namen öffnen ein Menü, der eigene nicht
    expect(html).toContain('<button type="button" class="chat-name');
    expect(html.match(/class="chat-name/g)).toHaveLength(1);
    expect(html).toContain('placeholder="Nachricht an alle … (/help für Befehle)"');
    // Blockierliste vom Server mit aktuellem Namen
    expect(html).toContain(`<span>${s.state.empires[others[1]!]!.name}</span><button type="button" disabled="">Aufheben</button>`);
    // Ohne Verbindung: Hinweis, Senden gesperrt
    expect(html).toContain('Keine Verbindung zum Server – Senden ist gerade nicht möglich.');
    expect(html).toContain('<button type="submit" class="primary" disabled="">Senden</button>');
    expect(html).toContain('0/300');
  });

  it('Admin: Chat-Meldungen mit Kontext, offene zuerst markiert', () => {
    const s = midGame();
    const reports: AdminApi['chatReports'] = {
      entries: [
        {
          id: 2,
          at: Date.UTC(2026, 11, 7, 9),
          reporterId: 'empire-02',
          reporterName: null,
          reportedId: 'empire-03',
          reportedName: 'Störer',
          reason: 'Spam <i>überall</i>',
          context: [{ id: 9, channel: 'room:handel', empireId: 'empire-03', name: 'Störer', text: 'Kauft Titan!', sentAt: Date.UTC(2026, 11, 7, 8) }],
          handledAt: null,
        },
        { id: 1, at: Date.UTC(2026, 11, 6, 9), reporterId: 'empire-02', reporterName: 'Nordreich', reportedId: 'empire-04', reportedName: 'Ruhig', reason: 'erledigt', context: [], handledAt: Date.UTC(2026, 11, 6, 10) },
      ],
      open: 1,
      markDone: () => {},
    };
    const admin: AdminApi = { view: getAdminView(s.state), log: [], lastResult: null, send: () => 1, feedback: NO_FEEDBACK, hostile: NO_HOSTILE, empireDetail: NO_EMPIRE_DETAIL, seasons: NO_SEASONS, settings: NO_SETTINGS, chatReports: reports, accounts: NO_ACCOUNTS, empireAccounts: {} };
    // Zähler am Untertab, Meldungen im eigenen Bereich
    const overview = renderToStaticMarkup(<Admin game={api(s, 'online', chatApi(), admin)} navigate={() => {}} />);
    // Phase 147: Benutzername je Imperium, ohne Konto ein Strich
    const ownId = s.playerId;
    const withAccounts = api(s, 'online', chatApi(), { ...admin, empireAccounts: { [ownId]: 'cap_konto' } });
    const table = renderToStaticMarkup(<Admin game={withAccounts} navigate={() => {}} />);
    expect(table).toContain('data-label="Konto">cap_konto</td>');
    expect(table).toContain('data-label="Konto">–</td>');
    expect(renderToStaticMarkup(<Admin game={withAccounts} navigate={() => {}} sub={ownId} />)).toContain('Konto: cap_konto');
    expect(overview).not.toContain('cap_konto');
    expect(overview).toMatch(/Chat-Meldungen<span class="badge"[^>]*>1<\/span>/);
    const html = renderToStaticMarkup(<Admin game={api(s, 'online', chatApi(), admin)} navigate={() => {}} sub="chat-reports" />);
    expect(html).toContain('Chat-Meldungen');
    expect(html).toContain('<span class="badge">1 offen</span>');
    expect(html).toContain('gelöschtes Konto meldet Störer');
    expect(html).toContain('Spam &lt;i&gt;überall&lt;/i&gt;');
    expect(html).toContain('Letzte sichtbare Nachrichten des Gemeldeten (1)');
    expect(html).toContain('#handel');
    expect(html).toContain('Kauft Titan!');
    expect(html).toContain('Der Melder konnte keine Nachrichten des Gemeldeten sehen.');
    expect(html.match(/>Erledigt</g)).toHaveLength(1);
  });

  it('Konto: Passwort ändern, Daten herunterladen, Konto löschen; Ergebnis der eigenen Anfrage', () => {
    const s = midGame();
    const account: AccountApi = {
      username: 'Cap',
      lastResult: null,
      changePassword: () => 1,
      exportData: () => 2,
      deleteAccount: () => 3,
      seasons: { available: true, seasons: [{ endedAt: Date.UTC(2026, 11, 1), startedAt: null, name: 'Altes Reich', race: 'terran', rank: 2, points: 1234, empires: 40 }] },
      querySeasons: () => 4,
    };
    const online = api(s, 'online', chatApi(), null, account);
    const html = renderToStaticMarkup(<Account game={{ ...online, online: { ...online.online!, connected: true } }} navigate={() => {}} />);
    expect(html).toContain('Angemeldet als Cap.');
    expect(html).toContain('Passwort ändern');
    expect(html).toContain('autoComplete="current-password"');
    expect(html).toContain('<button class="primary" type="submit" disabled="">Passwort ändern</button>');
    expect(html).toContain('>Daten herunterladen</button>');
    expect(html).toContain('von der KI weitergespielt');
    expect(html).toContain('<button class="danger" type="submit" disabled="">Konto löschen …</button>');
    // Meine Seasons (Phase 125)
    expect(html).toContain('Meine Seasons');
    expect(html).toContain('Altes Reich');
    expect(html).toContain('data-label="Platz">2 von 40</td>');
    // ohne Verbindung ist auch der Export gesperrt
    expect(renderToStaticMarkup(<Account game={online} navigate={() => {}} />)).toContain('<button disabled="">Daten herunterladen</button>');
    // ohne Konto (Imperium ohne Konto) leer
    expect(renderToStaticMarkup(<Account game={api(s, 'online')} navigate={() => {}} />)).toBe('');
  });

  it('Admin: Tabelle aller Imperien mit Links und Kartenbeschriftung', () => {
    const s = midGame();
    const admin: AdminApi = { view: getAdminView(s.state), log: [], lastResult: null, send: () => 1, feedback: NO_FEEDBACK, hostile: NO_HOSTILE, empireDetail: NO_EMPIRE_DETAIL, seasons: NO_SEASONS, settings: NO_SETTINGS, chatReports: NO_REPORTS, accounts: NO_ACCOUNTS, empireAccounts: {} };
    const html = renderToStaticMarkup(<Admin game={api(s, 'online', chatApi(), admin)} navigate={() => {}} />);
    for (const e of Object.values(s.state.empires)) expect(html).toContain(`href="#admin/${e.id}"`);
    expect(html).toContain('data-label="Quadranten"');
    expect(html).toMatch(/\(\d+ frei\)/);
    // unbekanntes Imperium: Hinweis und Tabelle
    const missing = renderToStaticMarkup(<Admin game={api(s, 'online', chatApi(), admin)} navigate={() => {}} sub="empire-99" />);
    expect(missing).toContain('Dieses Imperium gibt es nicht.');
    expect(missing).toContain('href="#admin/');
  });

  it('Admin: Seasons – laufende Partie, Archiv und Details mit Kartenbeschriftung (Phase 70)', () => {
    const s = midGame();
    const at = Date.UTC(2026, 11, 11, 12);
    const season = { matchId: 'aaaaaaaa-1111-2222-3333-444444444444', tick: 5200, endedAt: at, archivedAt: at, tickSeconds: 60, tickChanged: true, version: '0.69.0', empires: 53, humans: 3 };
    const seasons: AdminApi['seasons'] = {
      ...NO_SEASONS,
      overview: {
        requestId: 1,
        available: true,
        current: { matchId: 'bbbbbbbb-1111', tick: 12, tickSeconds: 60, tickChanged: false, version: '0.70.0', empires: 4, humans: 1, samples: 8, lastSampleTick: 10, archivedAt: null },
        seasons: [season],
      },
      detail: {
        requestId: 2,
        matchId: season.matchId,
        live: false,
        season,
        standings: [
          { rank: 1, points: 900, empireId: 'empire-01', name: 'Alpha', race: 'terran', emblem: { shape: 0, pattern: 0, symbol: 0, colors: [0, 1, 2] }, isAI: false, quadrants: 700, quadrantPoints: 500, buildingPoints: 300, shipPoints: 100, researchPoints: 50, researchLevels: 12 },
          { rank: 2, points: 800, empireId: 'empire-02', name: 'Beta', race: 'terran', emblem: null, isAI: true, quadrants: 600, quadrantPoints: 400, buildingPoints: 300, shipPoints: 100, researchPoints: 50, researchLevels: 10 },
        ],
        races: [{ race: 'terran', isAI: false, count: 1, avgRank: 1, bestRank: 1, avgPoints: 900, avgQuadrantPoints: 500, avgBuildingPoints: 300, avgShipPoints: 100, avgResearchPoints: 77, attacksWon: 4, attacksLost: 1, defensesWon: 2, defensesLost: 0 }],
        series: [{ empireId: 'empire-01', name: 'Alpha', samples: [{ tick: 100, points: 50, rank: 3 }, { tick: 200, points: 120, rank: 2 }, { tick: 250, points: 900, rank: 1 }] }],
      },
    };
    const admin: AdminApi = { view: getAdminView(s.state), log: [], lastResult: null, send: () => 1, feedback: NO_FEEDBACK, hostile: NO_HOSTILE, empireDetail: NO_EMPIRE_DETAIL, seasons, settings: NO_SETTINGS, chatReports: NO_REPORTS, accounts: NO_ACCOUNTS, empireAccounts: {} };
    const game = api(s, 'online', chatApi(), admin);
    const html = renderToStaticMarkup(<Admin game={game} navigate={() => {}} sub="seasons" />);
    expect(html).toContain('aria-current="page">Seasons');
    expect(html).toContain('Laufende Partie');
    expect(html).toContain('bbbbbbbb-1111');
    expect(html).toContain('8 (neuester bei Tick 10)');
    expect(html).toContain('Zwischenstand archivieren');
    expect(html).toContain('href="#admin/seasons/bbbbbbbb-1111"');
    expect(html).toContain('href="#admin/seasons/aaaaaaaa-1111-2222-3333-444444444444"');
    expect(html).toContain('data-label="Stand"');
    expect(html).toContain('53, davon Menschen: 3');
    // Phase 125: Startzeitpunkt der nächsten Season neben dem Ende
    expect(html).toContain('Start der nächsten Season (optional, deine Ortszeit)');
    expect(html).toContain('startet sofort beim Ende');
    const pausedGame = { ...game, online: { ...game.online!, season: { endsAt: 1000, endedAt: 1000, nextStartsAt: Date.UTC(2027, 0, 2, 12) } } };
    const paused = renderToStaticMarkup(<Admin game={pausedGame} navigate={() => {}} sub="seasons" />);
    expect(paused).toContain('Die nächste Season startet automatisch am');
    expect(paused).not.toContain('Start der nächsten Season (optional');

    const detail = renderToStaticMarkup(<Admin game={game} navigate={() => {}} sub={`seasons/${season.matchId}`} />);
    expect(detail).toContain('Season aaaaaaaa');
    expect(detail).toContain('Rangliste');
    expect(detail).toContain('Rassen-Auswertung');
    expect(detail).toContain('data-label="Punkte Schiffe"');
    expect(detail).toContain('data-label="Punkte Forschung">50</td>'); // Phase 85
    expect(detail).toContain('data-label="Ø Punkte Forschung">77</td>'); // Phase 105
    expect(detail).toContain('data-label="Angriffe gewonnen / verloren"');
    expect(detail).toContain('4 / 1');
    expect(detail).toContain('Terraner');
    expect(detail).toContain('Alpha: 3 Messpunkte');
    // Phase 71: Wappen vor dem Namen, ältere Zeilen ohne Wappen nur mit Namen
    expect(detail.match(/class="emblem"/g)).toHaveLength(1);
    expect(detail).toContain('Beta');
    expect(detail).toContain('href="#admin/seasons"');

    // andere Season als die geladene: Ladehinweis; ohne Archiv: Hinweis und kein Knopf
    expect(renderToStaticMarkup(<Admin game={game} navigate={() => {}} sub="seasons/andere" />)).toContain('Wird geladen');
    const off: AdminApi = { ...admin, seasons: { ...seasons, overview: { ...seasons.overview!, available: false, seasons: [] } } };
    const offHtml = renderToStaticMarkup(<Admin game={api(s, 'online', chatApi(), off)} navigate={() => {}} sub="seasons" />);
    expect(offHtml).toContain('kein Season-Archiv');
    expect(offHtml).not.toContain('Zwischenstand archivieren');
    // Phase 100: Tickdauer während der Season geändert
    expect(detail).toContain('60 s (geändert)');
  });

  it('Admin: Server-Einstellungen mit Standard, Markierung und Verlauf (Phase 100)', () => {
    const s = midGame();
    const settings: AdminApi['settings'] = {
      ...NO_SETTINGS,
      view: {
        settings: [
          { key: 'tickSeconds', value: 60, defaultValue: 30, min: 1, max: 86_400, overridden: true },
          { key: 'chatKeepDays', value: 90, defaultValue: 90, min: 0, max: 36_500, overridden: false },
        ],
        history: [{ at: Date.UTC(2026, 11, 12, 9), admin: 'Cap', key: 'tickSeconds', before: 30, after: 60, reset: false }],
      },
    };
    const admin: AdminApi = { view: getAdminView(s.state), log: [], lastResult: null, send: () => 1, feedback: NO_FEEDBACK, hostile: NO_HOSTILE, empireDetail: NO_EMPIRE_DETAIL, seasons: NO_SEASONS, settings, chatReports: NO_REPORTS, accounts: NO_ACCOUNTS, empireAccounts: {} };
    const html = renderToStaticMarkup(<Admin game={api(s, 'online', chatApi(), admin)} navigate={() => {}} sub="server" />);
    expect(html).toContain('aria-current="page">Server');
    expect(html).toContain('Tickdauer (Sekunden)');
    expect(html).toContain('Standard: 30');
    expect(html).toContain('value="60"');
    expect(html.match(/class="tag">geändert/g)).toHaveLength(1);
    // Zurücksetzen nur bei überschriebenen Werten
    expect(html.match(/>Standard<\/button>/g)).toHaveLength(1);
    expect(html).toContain('data-label="Änderung">30 → 60');
    expect(html).toContain('Neustart');
    // vor der Antwort des Servers nur ein Ladehinweis
    const loading = renderToStaticMarkup(<Admin game={api(s, 'online', chatApi(), { ...admin, settings: NO_SETTINGS })} navigate={() => {}} sub="server" />);
    expect(loading).toContain('Einstellungen werden geladen');
  });

  it('Admin: Editor mit aktuellen Werten; ohne Recht nur Hinweis', () => {
    const s = midGame();
    const view = getAdminView(s.state);
    const own = view.empires.find((e) => e.id === s.playerId)!;
    const log = [
      { id: 1, at: Date.UTC(2026, 11, 6, 9), tick: 3, adminId: 'empire-04', adminName: 'Cap', targetId: own.id, targetName: own.name, fields: [{ field: 'quadrants' as const, before: 597, after: 1597 }, { field: 'building' as const, id: 'dock' as const, before: 0, after: 2 }] },
      { id: 2, at: Date.UTC(2026, 11, 6, 10), tick: 4, adminId: 'empire-04', adminName: 'Cap', targetId: 'empire-99', targetName: 'Fremd', fields: [] },
    ];
    const admin: AdminApi = { view, log, lastResult: null, send: () => 1, feedback: NO_FEEDBACK, hostile: NO_HOSTILE, empireDetail: NO_EMPIRE_DETAIL, seasons: NO_SEASONS, settings: NO_SETTINGS, chatReports: NO_REPORTS, accounts: NO_ACCOUNTS, empireAccounts: {} };
    const html = renderToStaticMarkup(<Admin game={api(s, 'online', chatApi(), admin)} navigate={() => {}} sub={`${s.playerId}/edit`} />);
    expect(html).toContain(`Admin: ${own.name}`);
    expect(html).toContain(`value="${own.quadrants}"`);
    expect(html).toContain('Schiffe im Heimatsektor');
    expect(html).toMatch(/<button type="submit" class="primary" disabled="">Änderungen speichern<\/button>/);
    expect(html).not.toContain(`Änderungen an ${own.name}`);
    // Protokoll nur dieses Imperiums im Untertab „Änderungen“
    const changes = renderToStaticMarkup(<Admin game={api(s, 'online', chatApi(), admin)} navigate={() => {}} sub={`${s.playerId}/log`} />);
    expect(changes).toContain(`Änderungen an ${own.name}`);
    expect(changes).toContain('Quadranten: 597 → 1.597');
    expect(changes).toContain('Dock: 0 → 2');
    expect(changes).not.toContain('Fremd');
    expect(changes).not.toContain('Änderungen speichern');
    // Übersicht: alle Einträge, neueste zuerst, mit Link zum Imperium
    const overview = renderToStaticMarkup(<Admin game={api(s, 'online', chatApi(), admin)} navigate={() => {}} sub="log" />);
    expect(overview).toContain('Änderungsprotokoll');
    expect(overview.indexOf('Fremd')).toBeLessThan(overview.indexOf('Quadranten: 597'));
    expect(overview).toContain('keine Wertänderung');
    expect(renderToStaticMarkup(<Admin game={api(s, 'online')} navigate={() => {}} />)).toContain('Für diese Ansicht fehlen die Admin-Rechte.');
  });

  it('Admin: Untertabs, Angriffe & Spionage mit Filtern, Abschnitt im Editor', () => {
    const s = midGame();
    const view = getAdminView(s.state);
    const admin: AdminApi = { view, log: [], lastResult: null, send: () => 1, feedback: NO_FEEDBACK, hostile: NO_HOSTILE, empireDetail: NO_EMPIRE_DETAIL, seasons: NO_SEASONS, settings: NO_SETTINGS, chatReports: NO_REPORTS, accounts: NO_ACCOUNTS, empireAccounts: {} };
    const game = api(s, 'online', chatApi(), admin);
    const overview = renderToStaticMarkup(<Admin game={game} navigate={() => {}} />);
    // Untertabs: Imperien offen, die anderen Bereiche als Knöpfe
    expect(overview).toContain('aria-label="Admin-Bereiche"');
    expect(overview).toContain('<button class="active" aria-current="page">Imperien</button><button>Angriffe &amp; Spionage</button><button>Chat-Meldungen</button><button>Feedback</button><button>Änderungsprotokoll</button>');
    expect(overview).not.toContain('Anfliegende Flotten');

    const page = renderToStaticMarkup(<Admin game={game} navigate={() => {}} sub="hostility" />);
    expect(page).toContain('Anfliegende Flotten');
    // Ob KI-Flotten gerade anfliegen, hängt vom Balancing ab (Phase 46: Grundverteidigung 1 → mehr Angriffe)
    const outbound = Object.values(s.state.empires).some((e) => e.fleets.some((f) => f.phase === 'outbound'));
    if (outbound) expect(page).toContain('hostile-fleets');
    else expect(page).toContain('Keine Flotte auf dem Hinflug.');
    // Filter: Ziel und Täter mit allen Imperien, Art mit allen vier Arten
    for (const e of view.empires) expect(page).toContain(`<option value="${e.id}">${e.name}</option>`);
    for (const label of ['Angriff', 'Aufklärung', 'Ressourcenraub', 'Sabotage']) expect(page).toContain(`>${label}</option>`);
    // bis zur ersten Antwort: Ladehinweis
    expect(page).toContain('Wird geladen …');

    // Ziel aus der Adresse vorbelegt
    const filtered = renderToStaticMarkup(<Admin game={game} navigate={() => {}} sub={`hostility/${s.playerId}`} />);
    expect(filtered).toMatch(new RegExp(`<option value="${s.playerId}" selected="">`));

    const editor = renderToStaticMarkup(<Admin game={game} navigate={() => {}} sub={`${s.playerId}/hostility`} />);
    const own = view.empires.find((e) => e.id === s.playerId)!;
    expect(editor).toContain(`Angriffe &amp; Spionage: ${own.name}`);
    expect(editor).toContain(`href="#admin/hostility/${s.playerId}"`);

    // Imperium: Kopf mit Untertabs, Übersicht als Standard, nur der gewählte Bereich
    const empire = renderToStaticMarkup(<Admin game={game} navigate={() => {}} sub={s.playerId} />);
    expect(empire).toContain('aria-label="Bereiche des Imperiums"');
    expect(empire).toContain('<button class="active" aria-current="page">Übersicht</button><button>Bearbeiten</button><button>Bau &amp; Forschung</button><button>Flotte</button><button>Angriffe &amp; Spionage</button><button>Chat</button><button>Änderungen</button>');
    expect(empire).not.toContain('Änderungen speichern');
    expect(empire).not.toContain(`Angriffe &amp; Spionage: ${own.name}`);
    expect(renderToStaticMarkup(<Admin game={game} navigate={() => {}} sub={`${s.playerId}/fleet`} />)).toContain('<button class="active" aria-current="page">Flotte</button>');
    expect(parseEmpireSub('empire-02')).toEqual({ empireId: 'empire-02', part: 'overview' });
    expect(parseEmpireSub('empire-02/build')).toEqual({ empireId: 'empire-02', part: 'build' });
    expect(parseEmpireSub('empire-02/unbekannt')).toEqual({ empireId: 'empire-02', part: 'overview' });

    expect(parseHostilitySub('hostility')).toEqual({});
    expect(parseHostilitySub('hostility/empire-02')).toEqual({ targetId: 'empire-02' });
    expect(parseHostilitySub('empire-02')).toBeNull();
    expect(parseHostilitySub(undefined)).toBeNull();
  });

  it('Admin: Tabelle der Angriffe und Spionage und anfliegende Flotten mit Kartenbeschriftung', () => {
    const at = Date.UTC(2026, 11, 6, 9);
    const entries: HostileLogEntry[] = [
      { id: 3, at, eventId: 9, tick: 40, actorId: 'empire-01', actorName: 'Velathen', targetId: 'empire-15', targetName: 'Pseudophobia', success: true, kind: 'theft', spiesSent: 1399, spiesLost: 35, stolen: { credits: 10519, titanium: 249136, nexium: 0 } },
      { id: 2, at, eventId: 8, tick: 39, actorId: 'empire-02', actorName: 'Basaltis', targetId: 'empire-15', targetName: 'Pseudophobia', success: false, kind: 'attack', attackerLosses: { terranPatrolFighter: 3 }, defenderLosses: {}, quadrantsConquered: 0 },
      { id: 1, at, eventId: 7, tick: 38, actorId: 'empire-03', actorName: 'Elonis', targetId: 'empire-15', targetName: 'Pseudophobia', success: true, kind: 'sabotage', spiesSent: 10, spiesLost: 0, destroyed: { terranLineCruiser: 2 } },
    ];
    const html = renderToStaticMarkup(<HostileTable entries={entries} />);
    expect(html.indexOf('Velathen')).toBeLessThan(html.indexOf('Basaltis'));
    expect(html).toContain('href="#admin/empire-01"');
    expect(html).toContain('Ressourcenraub');
    expect(html).toContain('<strong>gelungen</strong>');
    expect(html).toContain('Beute: 10.519 Credits, 249.136 Titanium');
    expect(html).toContain('1.399 Spione geschickt, 35 verloren');
    expect(html).toContain('abgewehrt');
    expect(html).toContain('Verluste Angreifer: 3× Patrouillenjäger');
    expect(html).toContain('Verluste Verteidiger: keine');
    expect(html).toContain('Zerstört: 2× Linienkreuzer');
    for (const label of ['Tick', 'Art', 'Täter', 'Ziel', 'Ergebnis', 'Details']) expect(html).toContain(`data-label="${label}"`);

    const view = getAdminView(midGame().state);
    const [a, b] = view.empires;
    const fleets = renderToStaticMarkup(
      <IncomingFleets fleets={[{ fleetId: 4, ownerId: a!.id, targetId: b!.id, ships: { terranPatrolFighter: 5 }, ticksLeft: 7 }]} view={view} />,
    );
    expect(fleets).toContain(a!.name);
    expect(fleets).toContain(`href="#admin/${b!.id}"`);
    expect(fleets).toContain('in 7 Ticks');
    expect(fleets).toContain('data-label="Ankunft"');
  });

  it('Admin: nur geänderte Felder werden gesendet', () => {
    const own = getAdminView(midGame().state).empires[0]!;
    const changes: { changes: AdminAction['changes']; deltas: AdminAction['changes'] } | null = adminChanges(own, {
      quadrants: '+1000',
      credits: String(own.resources.credits),
      titanium: '-50',
      'building:dock': ' 7 ',
      'building:spaceport': '+0',
    });
    expect(changes).toEqual({ changes: { buildings: { dock: 7 } }, deltas: { quadrants: 1000, titanium: -50 } });
    expect(adminChanges(own, { credits: '1.5' })).toBeNull();
    expect(adminChanges(own, { titanium: '' })).toBeNull();
    expect(adminChanges(own, { titanium: '+-5' })).toBeNull();
    expect(parseAdminInput(' + 12 ')).toEqual({ kind: 'add', value: 12 });
    expect(parseAdminInput('−12')).toEqual({ kind: 'add', value: -12 });
    expect(parseAdminInput('12')).toEqual({ kind: 'set', value: 12 });
    expect(parseAdminInput('1e3')).toBeNull();
  });

  it('Chat ohne Nachrichten', () => {
    const html = renderToStaticMarkup(<Chat game={api(midGame(), 'online')} navigate={() => {}} />);
    expect(html).toContain('Noch keine Nachrichten. Schreib die erste!');
  });

  it('NewGame online ohne Serverwahl: kein Adressfeld, keine Serveradresse', () => {
    const html = renderToStaticMarkup(
      <NewGame
        {...startPage}
        site={IN_VEGA}
        online={onlineProps({
          serverSelection: false,
          savedRecord: { url: 'wss://5-222-85-223.sslip.io', active: false, session: 's', username: 'Cap', token: null, playerId: 'empire-04', name: 'Liga' },
        })}
      />,
    );
    expect(html).toContain('Cap');
    expect(html).toContain('autoComplete="current-password"');
    expect(html).not.toContain('5-222-85-223');
    expect(html).not.toContain('>Server<');
    const withSelection = renderToStaticMarkup(
      <NewGame {...startPage} site={IN_VEGA} loginUrl="wss://5-222-85-223.sslip.io" online={onlineProps()} />,
    );
    expect(withSelection).toContain('value="wss://5-222-85-223.sslip.io"');
  });

  it('NewGame im Online-Modus mit gespeichertem Imperium und Fehler', () => {
    const html = renderToStaticMarkup(
      <NewGame
        {...startPage}
        site={IN_VEGA}
        online={onlineProps({
          error: 'GAME_FULL',
          savedRecord: { url: 'ws://host:8787', active: false, session: null, username: null, token: 't', playerId: 'empire-05', name: 'Liga' },
        })}
      />,
    );
    expect(html).toContain('Ohne Konto fortsetzen');
    expect(html).toContain('Liga');
    expect(html).toContain('Die Partie ist voll');
    expect(html).toContain('autoComplete="current-password"');
    expect(html).not.toContain('Gegner (KI)');
  });

  it('NewGame online: gespeichertes Konto, Anmeldung ohne Imperium mit Übernahme', () => {
    const resume = renderToStaticMarkup(
      <NewGame
        {...startPage}
        site={IN_VEGA}
        online={onlineProps({ savedRecord: { url: 'ws://host:8787', active: true, session: 's', username: 'Cap', token: null, playerId: 'empire-04', name: 'Liga' } })}
      />,
    );
    expect(resume).toContain('Cap');
    expect(resume).toContain('In Vega fortsetzen');
    expect(resume).toContain('Abmelden');
    expect(resume).not.toContain('Ohne Konto fortsetzen');

    const authed = renderToStaticMarkup(
      <NewGame
        {...startPage}
        site={IN_VEGA}
        online={onlineProps({
          phase: 'authenticated',
          username: 'Cap',
          savedRecord: { url: 'ws://host:8787', active: true, session: 's', username: 'Cap', token: 't', playerId: 'empire-04', name: 'Liga' },
        })}
      />,
    );
    expect(authed).toContain('Cap');
    expect(authed).toContain('link-empire');
    expect(authed).toContain('Liga');
    expect(authed).not.toContain('type="password"');
    expect(authed).not.toContain('undefined');
    expect(authed).not.toContain('new-season-notice');

    // Phase 125: nach einem Season-Wechsel einmalig der Hinweis, auf dem Beitrittsbildschirm ohne Verweise
    const renewed = renderToStaticMarkup(
      <NewGame {...startPage} site={IN_VEGA} online={onlineProps({ phase: 'authenticated', username: 'Cap', newSeason: true })} />,
    );
    expect(renewed).toContain('Neue Season gestartet');
    expect(renewed).toContain('Gründe ein neues Imperium');
    expect(renewed).not.toContain('Abschlussrangliste (Hall of Fame)');
  });

  it('Hinweis „Neue Season gestartet“ im Spiel mit Verweisen (Phase 125)', () => {
    const html = renderToStaticMarkup(<NewSeasonNotice navigate={() => {}} account onDismiss={() => {}} />);
    expect(html).toContain('Neue Season gestartet');
    expect(html).toContain('Abschlussrangliste (Hall of Fame)');
    expect(html).toContain('Meine Seasons');
    expect(html).not.toContain('Gründe ein neues Imperium');
    // ohne Konto kein Verweis auf „Meine Seasons“
    expect(renderToStaticMarkup(<NewSeasonNotice navigate={() => {}} account={false} onDismiss={() => {}} />)).not.toContain('Meine Seasons');
  });

  it.each([
    ['StatusBar', StatusBar],
    ['Galaxy', Galaxy],
    ['Ranking', Ranking],
  ] as const)('%s im Online-Modus', (_name, View) => {
    const html = renderToStaticMarkup(<View game={api(session, 'online')} navigate={() => {}} />);
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('NaN');
    if (View === StatusBar) {
      expect(html).toContain('Verbindung wird wiederhergestellt');
      // Abgelehnte Aktionen stehen seit 0.98.0 als Hinweis unten statt in der Statusleiste (Feedback #30)
      expect(html).not.toContain('Nicht genug Credits');
      expect(html).not.toContain('Nächster Tick ▸');
    }
  });

  it('zeigt eine online abgelehnte Aktion als Hinweis', () => {
    const view = getPlayerView(session.state, session.playerId);
    const notice = { code: 'QUEUE_FULL', seq: 1, onDismiss: () => {} };
    const html = renderToStaticMarkup(<Toasts toasts={[]} view={view} navigate={() => {}} onDismiss={() => {}} notice={notice} />);
    expect(html).toContain('Nicht ausgeführt:');
    expect(html).toContain('Die Warteschlange ist voll');
    expect(html).toContain('role="alert"');
    expect(renderToStaticMarkup(<Toasts toasts={[]} view={view} navigate={() => {}} onDismiss={() => {}} notice={null} />)).not.toContain('role="alert"');
  });
});

describe('Ansichten auf Englisch', () => {
  const session = midGame();
  const game = api(session);
  const renderEn = (node: React.ReactNode) =>
    renderToStaticMarkup(<I18nContext.Provider value={createI18n('en')}>{node}</I18nContext.Provider>);

  it.each([
    ['StatusBar', StatusBar],
    ['Overview', Overview],
    ['Quadrants', Quadrants],
    ['Shipyard', Shipyard],
    ['Research', Research],
    ['Market', Market],
    ['Galaxy', Galaxy],
    ['Ranking', Ranking],
    ['Reports', Reports],
    ['Help', Help],
    ['News', News],
  ] as const)('%s enthält keine deutschen Texte', (_name, View) => {
    const html = renderEn(<View game={game} navigate={() => {}} />);
    expect(html).not.toMatch(/[äöüÄÖÜß]/);
    expect(html).not.toMatch(/Quadranten|Einrichtung|Forschung|Angriff|Schiffe|noch d/);
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('NaN');
  });

  it('NewGame auf Englisch', () => {
    const html = renderEn(<NewGame {...startPage} site={SOLO} loadStatus="corrupt" online={onlineProps()} />);
    expect(html).toContain('Start game');
    expect(html).toContain('Terrans');
    expect(html).toContain('damaged');
    expect(html).not.toMatch(/[äöüÄÖÜß]/);
  });
});


describe('Phase 28: Rückkehr und Feedback', () => {
  const session = midGame();
  const view = getPlayerView(session.state, session.playerId);

  it('Zusammenfassung „Während du weg warst“ mit Berichten und Knöpfen', () => {
    const summary = summarizeSince(view, { tick: 0, eventId: -1 });
    const html = renderToStaticMarkup(<AwayPanel summary={summary} view={view} navigate={() => {}} onDismiss={() => {}} />);
    expect(html).toContain('Während du weg warst');
    expect(html).toContain(`Tick 0 bis ${view.tick}`);
    expect(html).toContain('eigene Angriffe');
    expect(html).toContain('eigene Spionageberichte');
    expect(html).toContain('href="#reports/');
    expect(html).toContain('Verstanden');
  });

  it('Feedback-Knopf: geschlossener Dialog', () => {
    const context = () => ({ version: '0.28.0', mode: 'single' as const, language: 'de', tick: 3, race: 'lumen' as const, view: 'market', screen: 'wide' as const });
    const html = renderToStaticMarkup(<FeedbackButton context={context} send={async () => ({ ok: true })} serverUrl="ws://localhost:8787" />);
    expect(html).toMatch(/class="feedback-open[ "]/);
    // Inhalt erst nach dem Öffnen (prüft der Browser-Test)
    expect(html).toContain('<dialog class="feedback-dialog" aria-labelledby="feedback-title"></dialog>');
  });

  it('Admin: Feedback-Liste mit ungelesenen Einträgen', () => {
    const entries: FeedbackEntry[] = [
      { id: 2, at: Date.UTC(2026, 11, 6, 9), kind: 'bug', text: 'Knopf verschwindet', context: { version: '0.28.0', mode: 'online', language: 'de', tick: 12, race: 'korund', view: 'market', screen: 'narrow' }, username: 'anna', empireId: 'empire-02', empireName: 'Nordreich', read: false },
      { id: 1, at: Date.UTC(2026, 11, 5, 9), kind: 'idea', text: 'Mehr Karten', context: { version: '0.28.0', mode: 'single', language: 'en', tick: null, race: null, view: null, screen: 'wide' }, username: null, empireId: null, empireName: null, read: true },
    ];
    let marked = 0;
    const admin: AdminApi = { view: getAdminView(session.state), log: [], lastResult: null, send: () => 1, feedback: { entries, unread: 1, markRead: (id) => void (marked = id) }, hostile: NO_HOSTILE, empireDetail: NO_EMPIRE_DETAIL, seasons: NO_SEASONS, settings: NO_SETTINGS, chatReports: NO_REPORTS, accounts: NO_ACCOUNTS, empireAccounts: {} };
    const html = renderToStaticMarkup(<Admin game={api(session, 'online', chatApi(), admin)} navigate={() => {}} sub="feedback" />);
    expect(html).toContain('1 ungelesen');
    expect(html).toContain('Knopf verschwindet');
    expect(html).toContain('Nordreich');
    expect(html).toContain('ohne Konto');
    expect(html).toContain('Alle als gelesen markieren');
    expect(html.indexOf('Knopf verschwindet')).toBeLessThan(html.indexOf('Mehr Karten'));
    expect(marked).toBe(0);
    const empty = renderToStaticMarkup(<Admin game={api(session, 'online', chatApi(), { ...admin, feedback: NO_FEEDBACK })} navigate={() => {}} sub="feedback" />);
    expect(empty).toContain('Noch kein Feedback.');
  });
});
