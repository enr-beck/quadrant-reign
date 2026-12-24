import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppMenu } from './components/AppMenu';
import { WorldSwitch } from './components/WorldSwitch';
import { EggStage } from './components/EggStage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IconText, type IconName } from './components/Icon';
import { AwayPanel } from './components/AwayPanel';
import { FeedbackButton } from './components/FeedbackDialog';
import { HostileNotice } from './components/HostileNotice';
import { RevengeNotice } from './components/RevengeNotice';
import { ThreatNotice } from './components/ThreatNotice';
import { SeasonEndNotice } from './components/SeasonEndNotice';
import { NewSeasonNotice } from './components/NewSeasonNotice';
import { RaceEmblem } from './components/RaceEmblem';
import { SettingsMenu } from './components/SettingsMenu';
import { HeaderMenu } from './components/HeaderMenu';
import { StatusBar } from './components/StatusBar';
import { HolidayGreeting } from './components/HolidayGreeting';
import { SantaHat } from './components/SantaHat';
import { WinterEffects, WinterLights } from './components/WinterEffects';
import { UpdateBanner } from './components/UpdateBanner';
import { useHeightVar } from './components/useHeightVar';
import { feedbackContext, sendFeedbackOnce, type FeedbackDraft } from './game/feedback';
import type { OnlineRecord } from './game/online';
import { useHostileNotice } from './game/hostileNotice';
import { useRevengeNotice } from './game/revengeNotice';
import { useThreatNotice } from './game/threatNotice';
import { useAway } from './game/useAway';
import { browserStorage, useLocalGame, type GameApi } from './game/useGame';
import { useOnlineGame } from './game/useOnlineGame';
import { worldForUrl } from './game/worlds';
import { OVERVIEW_HREF, rememberLastPlayed } from './mode';
import { DEFAULT_SERVER_URL, SERVER_SELECTION, type Site } from './site';
import { SOLO_WEB_PATH, type FeedbackContext } from '@quadrant-reign/game-core';
import { I18nContext, useI18n } from './i18n/I18nContext';
import { useLanguageI18n } from './i18n/useLanguageI18n';
import { hasUnseenNews, LATEST_VERSION, loadSeenVersion, markNewsSeen } from './news';
import { routeHash, useRoute } from './route';
import { CURRENT_BUILD, useUpdateCheck } from './update';
import { SettingsContext, useIllustrations, useRaceStyle, useSettings, useSettingsContext, useWideScreen } from './useSettings';
import { useTabKeys } from './useTabKeys';
import { useWinterDecor, WinterContext } from './useWinter';
import { Toasts } from './components/Toasts';
import { useBackgroundAlerts } from './game/useBackgroundAlerts';
import { useNotifications } from './game/useNotifications';
import { usePushSync } from './game/pushSync';
import { ACCOUNT_ONLY_TABS, ADMIN_ONLY_TABS, keyOfTab, MENU_TABS, ONLINE_ONLY_TABS, TAB_GROUPS, TAB_IDS, tabGroupOf, type Navigate, type TabGroupId, type TabId } from './tabs';
// Kontoansicht nicht nachgeladen: Der Startbildschirm braucht ihr Löschformular ohnehin
import { Account, AccountPanels } from './views/Account';
import { NewGame } from './views/NewGame';
import { Overview } from './views/Overview';
import { InfoPage } from './views/InfoPage';
import { Legal, LegalLinks } from './views/Legal';

/** Icons der Menügruppen (0.63.3); auf dem Smartphone stehen nur die Icons, der Name bleibt zugänglich. */
const GROUP_ICONS: Record<TabGroupId, IconName> = { empire: 'empire', military: 'military', trade: 'trade', community: 'community', info: 'info' };

/** Icons der Reiter im Untermenü (0.97.1), neben dem Namen; Reiter im Menü rechts haben keins. */
const TAB_ICONS: Partial<Record<TabId, IconName>> = {
  overview: 'commandCenter',
  quadrants: 'quadrants',
  shipyard: 'ship',
  research: 'research',
  queue: 'queue',
  galaxy: 'galaxy',
  calculator: 'calculator',
  reports: 'reports',
  market: 'trade',
  ranking: 'ranking',
  achievements: 'achievements',
  alliance: 'alliance',
  chat: 'chat',
  help: 'info',
  news: 'news',
};

// Eigener Chunk: Die Anleitung lädt erst, wenn sie jemand öffnet
const Gameplay = lazy(() => import('./views/Gameplay'));

/** `sub`: Unterziel aus der Adresse, z. B. das Hilfe-Thema bei `#help/combat` */
type ViewProps = { game: GameApi; navigate: Navigate; sub?: string };
type ViewComponent = React.ComponentType<ViewProps>;

/**
 * Ansichten als eigene Chunks (0.90.0): Beim Start lädt nur, was der Startbildschirm und die Übersicht brauchen;
 * die übrigen Reiter laden beim ersten Öffnen (der Service Worker hält sie vorab im Cache, auch offline).
 */
function lazyView(load: () => Promise<ViewComponent>): ViewComponent {
  return lazy(async () => ({ default: await load() }));
}
const Quadrants = lazyView(() => import('./views/Quadrants').then((m) => m.Quadrants));
const Shipyard = lazyView(() => import('./views/Shipyard').then((m) => m.Shipyard));
const Research = lazyView(() => import('./views/Research').then((m) => m.Research));
const QueueView = lazyView(() => import('./views/Queue').then((m) => m.QueueView));
const Market = lazyView(() => import('./views/Market').then((m) => m.Market));
const Galaxy = lazyView(() => import('./views/Galaxy').then((m) => m.Galaxy));
const Calculator = lazyView(() => import('./views/Calculator').then((m) => m.Calculator));
const Ranking = lazyView(() => import('./views/Ranking').then((m) => m.Ranking));
const Achievements = lazyView(() => import('./views/Achievements').then((m) => m.Achievements));
const Alliance = lazyView(() => import('./views/Alliance').then((m) => m.Alliance));
const Reports = lazyView(() => import('./views/Reports').then((m) => m.Reports));
const Chat = lazyView(() => import('./views/Chat').then((m) => m.Chat));
const SettingsView = lazyView(() => import('./views/Settings').then((m) => m.SettingsView));
const Admin = lazyView(() => import('./views/Admin').then((m) => m.Admin));
/** Hilfe und Neuigkeiten erscheinen auch ohne Spiel (Infoseite vom Startbildschirm) */
const Help = lazy(() => import('./views/Help').then((m) => ({ default: m.Help })));
const News = lazy(() => import('./views/News').then((m) => ({ default: m.News })));

const VIEWS: Record<TabId, ViewComponent> = {
  overview: Overview,
  quadrants: Quadrants,
  shipyard: Shipyard,
  research: Research,
  queue: QueueView,
  market: Market,
  galaxy: Galaxy,
  calculator: Calculator,
  ranking: Ranking,
  achievements: Achievements,
  alliance: Alliance,
  reports: Reports,
  help: Help,
  news: News,
  chat: Chat,
  account: Account,
  settings: SettingsView,
  admin: Admin,
};
const TABS = TAB_IDS.map((id) => ({ id, View: VIEWS[id] }));

/** `site`: Bereich der Seite (Übersicht, Welt oder Einzelspiel) und die Welten, geladen in main.tsx (Phase 165) */
export function App({ site }: { site: Site }) {
  const [settings, setSettings] = useSettings();
  const i18n = useLanguageI18n(settings.language);
  const { update, dismiss } = useUpdateCheck();
  const winter = useWinterDecor(settings.seasonalEffects);
  const settingsContext = useMemo(() => ({ settings, setSettings }), [settings, setSettings]);
  return (
    <I18nContext.Provider value={i18n}>
      <SettingsContext.Provider value={settingsContext}>
        <WinterContext.Provider value={winter}>
          {update && <UpdateBanner update={update} onDismiss={dismiss} />}
          <ErrorBoundary>
            <Game site={site} settingsMenu={<SettingsMenu settings={settings} onChange={setSettings} />} />
            <WinterEffects />
            <EggStage />
          </ErrorBoundary>
        </WinterContext.Provider>
      </SettingsContext.Provider>
    </I18nContext.Provider>
  );
}

function Game({ site, settingsMenu }: { site: Site; settingsMenu: React.ReactNode }) {
  const i18n = useI18n();
  const { m, fmt, lang } = i18n;
  const { mode, worlds, world } = site;
  const overview = mode.kind === 'overview';
  /** Mit Serverwahl (Tests) kann die gespeicherte Anmeldung zu einem Server gehören, den die Weltliste nicht kennt; der gilt dann */
  const foreignServer = (record: OnlineRecord | null): record is OnlineRecord =>
    SERVER_SELECTION && record !== null && record.url !== DEFAULT_SERVER_URL && worldForUrl(worlds, record.url) === null;
  const serverFor = (record: OnlineRecord | null) => (foreignServer(record) ? record.url : (world?.url ?? DEFAULT_SERVER_URL));
  const local = useLocalGame(mode.kind === 'solo');
  const online = useOnlineGame({ fixedUrl: SERVER_SELECTION ? null : DEFAULT_SERVER_URL, serverFor, play: world !== null });
  const pageServer = serverFor(online.savedRecord);
  /** Seite eines anderen Bereichs öffnen; in eine Welt mit derselben Anmeldung (Phase 165) */
  const goTo = (path: string) => {
    const target = worlds.find((w) => w.webPath === path);
    if (target && !foreignServer(online.savedRecord)) online.prepareSwitch(target.url);
    window.location.assign(path);
  };
  // Der Reiter steht nur in der Adresse: Lesezeichen, Zurück-Taste und Neuladen führen in denselben Reiter
  const { route, hash, go, clear } = useRoute();
  const tab: TabId = route.kind === 'tab' ? route.tab : 'overview';
  const sub = route.kind === 'tab' ? route.sub : undefined;
  const navigate = useCallback<Navigate>((next, nextSub) => go(routeHash(next, nextSub)), [go]);
  // Rückweg aus der Anleitung und den rechtlichen Seiten: der zuletzt offene Reiter
  const [backHash, setBackHash] = useState('#');
  useEffect(() => {
    if (route.kind !== 'gameplay' && route.kind !== 'legal') setBackHash(hash || '#');
  }, [route.kind, hash]);
  const [newsSeen, setNewsSeen] = useState(() => loadSeenVersion(browserStorage()));
  const showGameplay = route.kind === 'gameplay';
  const legalPage = route.kind === 'legal' ? route.page : null;
  const game = online.game ?? local.game;
  const playing = game !== null;
  useEffect(() => {
    if (playing) rememberLastPlayed(browserStorage(), mode);
  }, [playing, mode]);
  // Ohne Spiel sind Hilfe und Neuigkeiten eigene Seiten (0.63.1); im Spiel bleiben sie Reiter
  const infoPage = game === null && route.kind === 'tab' && (route.tab === 'help' || route.tab === 'news') ? route.tab : null;
  // Konto ohne Spiel (Phase 165): auf der Übersicht mit der gespeicherten Sitzung, ohne einem Imperium beizutreten
  const accountPage = overview && route.kind === 'tab' && route.tab === 'account' && online.savedRecord?.session != null;
  const { join: connect } = online;
  const accountSession = accountPage && online.state.phase === 'idle' ? online.savedRecord!.session : null;
  useEffect(() => {
    if (accountSession !== null) connect({ url: pageServer, session: accountSession });
  }, [accountSession, connect, pageServer]);
  const away = useAway(game);
  const hostile = useHostileNotice(game);
  const revenge = useRevengeNotice(game);
  const threat = useThreatNotice(game);
  const { settings } = useSettingsContext();
  const illustrations = useIllustrations();
  const racePattern = illustrations && settings.racePattern;
  useRaceStyle(game && !showGameplay && !legalPage ? game.view.self.race : null, settings.raceStyle);
  const background = useBackgroundAlerts(i18n, settings.notifications, game?.online?.chat.unreadTotal ?? 0);
  const notifications = useNotifications(game, settings.notifications, route.kind === 'tab' && route.tab === 'chat', background.onBatch);
  // Phase 158: Push-Abo dieses Geräts mit dem Server abgleichen (Auswahl und Sprache)
  usePushSync(game?.online ?? null, settings.notifications, i18n.m);
  // Zuletzt offener Reiter je Gruppe: ein Klick auf die Gruppe führt dorthin zurück
  const [lastTab, setLastTab] = useState<Partial<Record<TabGroupId, TabId>>>({});
  useEffect(() => {
    const group = tabGroupOf(tab);
    if (group) setLastTab((last) => (last[group] === tab ? last : { ...last, [group]: tab }));
  }, [tab]);

  // Feedback: in einer Online-Partie über deren Verbindung, sonst über eine kurze eigene Verbindung
  const feedbackServer = game?.online ? null : pageServer;
  const { sendFeedback: sendOnlineFeedback } = online;
  const sendFeedback = useCallback(
    (draft: FeedbackDraft, context: FeedbackContext) =>
      sendOnlineFeedback(draft, context) ?? sendFeedbackOnce(pageServer, draft, context),
    [sendOnlineFeedback, pageServer],
  );
  const routeTab = route.kind === 'tab' ? route.tab : null;
  const gameView = game?.view ?? null;
  const gameOnline = game?.online != null;
  const currentFeedbackContext = useCallback(
    () =>
      feedbackContext({
        version: CURRENT_BUILD.version,
        online: gameOnline,
        language: lang,
        view: gameView,
        tab: gameView ? (routeTab ?? 'overview') : null,
        width: window.innerWidth,
      }),
    [gameOnline, lang, gameView, routeTab],
  );
  const feedbackButton = <FeedbackButton context={currentFeedbackContext} send={sendFeedback} serverUrl={feedbackServer} />;
  // Phase 153/165: alle Welten und das Einzelspiel, am Desktop neben der Tick-Anzeige, auf dem Smartphone im Menü
  const wideScreen = useWideScreen();
  const worldSwitch = <WorldSwitch worlds={worlds} current={world?.webPath ?? SOLO_WEB_PATH} solo={mode.kind === 'solo' ? SOLO_WEB_PATH : site.solo} onGo={goTo} />;

  // Auf schmalen Bildschirmen scrollt die Tab-Leiste seitlich: den offenen Reiter sichtbar halten,
  // auch nach Direktaufruf oder Zurück-Taste. Nur die Leiste scrollt, nicht die Seite.
  const tabListRef = useRef<HTMLDivElement>(null);
  // Statuszeile und Menü sind auf dem Desktop oben fixiert; ihre Höhe hält Sprungziele darunter sichtbar
  const headRef = useRef<HTMLDivElement>(null);
  const inGame = game !== null && !showGameplay && legalPage === null;
  useHeightVar(headRef, '--app-head-height', inGame);
  useTabKeys(inGame && settings.tabKeys, navigate);
  useEffect(() => {
    const list = tabListRef.current;
    const active = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list || !active) return;
    const l = list.getBoundingClientRect();
    const a = active.getBoundingClientRect();
    if (a.left < l.left) list.scrollLeft -= l.left - a.left;
    else if (a.right > l.right) list.scrollLeft += a.right - l.right;
  }, [tab, inGame]);

  // Spiel gestartet, beigetreten oder fortgesetzt: oben beginnen, statt auf Höhe des Startknopfs (Smartphone).
  // Nennt die Adresse ein Unterziel (#help/…, #reports/…, #news/…), gilt der Sprung dorthin.
  const hasGame = game !== null;
  const hadGame = useRef(hasGame);
  useEffect(() => {
    if (hasGame && !hadGame.current && sub === undefined) window.scrollTo(0, 0);
    hadGame.current = hasGame;
  }, [hasGame, sub]);

  // Wer die Neuigkeiten öffnet, hat sie gelesen – im Spiel als Reiter oder ohne Spiel als eigene Seite
  const newsOpen = (inGame && tab === 'news') || infoPage === 'news';
  useEffect(() => {
    if (!newsOpen || !hasUnseenNews(newsSeen)) return;
    markNewsSeen(browserStorage());
    setNewsSeen(LATEST_VERSION);
  }, [newsOpen, newsSeen]);

  // Wer die Berichte offen hat, sieht neue Angriffe und Spionage dort; der Hinweis entfällt
  const { markSeen: markHostileSeen } = hostile;
  const hostileUnseen = hostile.events.length;
  useEffect(() => {
    if (inGame && tab === 'reports' && hostileUnseen > 0) markHostileSeen();
  }, [inGame, tab, hostileUnseen, markHostileSeen]);

  // Konto gelöscht: Der Startbildschirm erklärt es; die Adresse des Konto-Reiters gilt nicht mehr
  const accountDeleted = online.state.error === 'ACCOUNT_DELETED';
  useEffect(() => {
    if (accountDeleted) clear();
  }, [accountDeleted, clear]);

  // Datenschutz und Impressum (Phase 138) ersetzen wie die Anleitung nur die Anzeige
  if (legalPage) {
    return <Legal page={legalPage} inGame={game !== null} backHref={backHash} settingsMenu={<HeaderMenu>{settingsMenu}</HeaderMenu>} />;
  }

  // Die Anleitung ersetzt nur die Anzeige: Spielstand, Verbindung und Auto-Tick laufen in diesem Component weiter
  if (showGameplay) {
    return (
      <Suspense fallback={null}>
        <Gameplay inGame={game !== null} backHref={backHash} settingsMenu={<HeaderMenu>{settingsMenu}</HeaderMenu>} />
      </Suspense>
    );
  }

  if (infoPage) {
    const InfoView = infoPage === 'help' ? Help : News;
    return (
      <InfoPage title={m.app.tabs[infoPage]} settingsMenu={<HeaderMenu>{settingsMenu}</HeaderMenu>}>
        <Suspense fallback={null}>
          <InfoView navigate={navigate} sub={sub} />
        </Suspense>
      </InfoPage>
    );
  }

  if (accountPage) {
    const { account, state } = online;
    return (
      <InfoPage title={m.account.title} settingsMenu={<HeaderMenu>{settingsMenu}</HeaderMenu>}>
        {state.error && (
          <p className="notice" role="alert">
            {m.online[state.error]}
          </p>
        )}
        {account ? (
          <AccountPanels account={account} connected={state.phase === 'authenticated'} seasons={false} />
        ) : (
          !state.error && <p className="dim">{m.newGame.connecting}</p>
        )}
      </InfoPage>
    );
  }

  if (!game) {
    const record = online.savedRecord;
    return (
      <NewGame
        site={site}
        loginUrl={pageServer}
        onEnter={(target) => goTo(target.webPath)}
        newsNew={hasUnseenNews(newsSeen)}
        settingsMenu={
          <>
            {feedbackButton}
            <HeaderMenu>{settingsMenu}</HeaderMenu>
          </>
        }
        loadStatus={local.initialLoad.status}
        // Ein Reiter-Hash bleibt stehen: nach dem Start öffnet sich der verlinkte Reiter
        onStart={local.startNewGame}
        online={{
          phase: online.state.phase,
          error: online.state.error,
          username: online.state.username,
          // Ein Imperium ohne Konto gibt es nur in seiner Welt
          savedRecord: overview || record?.session || record?.url === pageServer ? record : null,
          serverSelection: SERVER_SELECTION,
          onJoin: online.join,
          onResume: () => online.resume(pageServer),
          onForget: online.forget,
          onLogout: online.logout,
          onCreateEmpire: online.createEmpire,
          onLinkEmpire: online.linkEmpire,
          account: online.account,
          newSeason: online.newSeason,
          onDismissNewSeason: online.dismissNewSeason,
        }}
      />
    );
  }

  // Reiter nur für Online-Partien (Chat) fehlen im Einzelspiel, der Admin-Reiter fehlt ohne Admin-Recht, der Konto-Reiter ohne Konto;
  // ein solcher Reiter fällt dann auf die Übersicht zurück
  const tabs = TABS.filter(
    (t) =>
      (game.online || !ONLINE_ONLY_TABS.includes(t.id)) &&
      (game.online?.admin || !ADMIN_ONLY_TABS.includes(t.id)) &&
      (game.online?.account || !ACCOUNT_ONLY_TABS.includes(t.id)),
  );
  const { View } = tabs.find((t) => t.id === tab) ?? tabs[0]!;
  const current = tabs.some((t) => t.id === tab) ? tab : tabs[0]!.id;
  const available = (id: TabId) => tabs.some((t) => t.id === id);
  const currentGroup = tabGroupOf(current);
  const groups = TAB_GROUPS.map((g) => ({ ...g, tabs: g.tabs.filter(available) })).filter((g) => g.tabs.length > 0);
  const subTabs = groups.find((g) => g.id === currentGroup)?.tabs ?? [];
  const menuTabs = MENU_TABS.filter(available);
  const chatUnread = game.online?.chat.unreadTotal ?? 0;
  const feedbackUnread = game.online?.admin?.feedback.unread ?? 0;
  const reportsOpen = game.online?.admin?.chatReports.open ?? 0;
  const newsNew = hasUnseenNews(newsSeen);
  const hostileCount = hostile.events.length;

  /** Hinweis an einem Reiter: ungelesene Nachrichten bzw. seine Zifferntaste (Phase 164) */
  const tabTitle = (id: TabId) => {
    if (id === 'chat' && chatUnread > 0) return m.chat.unreadHint(fmt(chatUnread));
    const key = settings.tabKeys ? keyOfTab(id) : null;
    return key === null ? undefined : m.app.tabKey(key);
  };

  /** Zähler bzw. „Neu“ an einem Reiter (Ziffern, Sprache und Tooltip wie bisher) */
  const tabBadges = (id: TabId) => (
    <>
      {id === 'news' && newsNew && (
        <span className="badge" title={m.news.newHint} aria-hidden="true">
          {m.news.newBadge}
        </span>
      )}
      {id === 'reports' && hostileCount > 0 && current !== 'reports' && (
        <span className="badge bad" title={m.hostileNotice.badgeHint(fmt(hostileCount))} aria-hidden="true">
          {fmt(hostileCount)}
        </span>
      )}
      {id === 'admin' && feedbackUnread > 0 && (
        <span className="badge" title={m.adminFeedback.unread(fmt(feedbackUnread))} aria-hidden="true">
          {fmt(feedbackUnread)}
        </span>
      )}
      {id === 'admin' && reportsOpen > 0 && (
        <span className="badge" title={m.adminChatReports.open(fmt(reportsOpen))} aria-hidden="true">
          {fmt(reportsOpen)}
        </span>
      )}
      {id === 'chat' && chatUnread > 0 && current !== 'chat' && (
        <span className="badge" aria-hidden="true">
          {fmt(chatUnread)}
        </span>
      )}
    </>
  );
  /** An der Gruppe stehen die Hinweise ihrer Reiter, solange sie nicht offen ist */
  const groupBadges = (g: TabGroupId) =>
    g === currentGroup ? null : (
      <>
        {g === 'military' && hostileCount > 0 && (
          <span className="badge bad" title={m.hostileNotice.badgeHint(fmt(hostileCount))} aria-hidden="true">
            {fmt(hostileCount)}
          </span>
        )}
        {g === 'community' && chatUnread > 0 && (
          <span className="badge" title={m.chat.unreadHint(fmt(chatUnread))} aria-hidden="true">
            {fmt(chatUnread)}
          </span>
        )}
        {g === 'info' && newsNew && (
          <span className="badge" title={m.news.newHint} aria-hidden="true">
            {m.news.newBadge}
          </span>
        )}
      </>
    );
  const menuBadge = feedbackUnread + reportsOpen > 0 && current !== 'admin' && (
    <span className="badge" aria-hidden="true">
      {fmt(feedbackUnread + reportsOpen)}
    </span>
  );

  return (
    <div className="app">
      {/* Muster der eigenen Rasse dezent im Hintergrund (0.91.1), nur mit Zusatzgrafiken, einzeln abschaltbar (0.91.2) */}
      {racePattern && <div className={`race-backdrop race-${game.view.self.race}`} data-testid="race-backdrop" aria-hidden="true" />}
      <div className="app-head" ref={headRef}>
        {/* Auch hinter der fixierten Kopfzeile (0.91.3): dieselbe fensterfeste Ebene, auf den Kopf zugeschnitten, damit das Muster nahtlos anschließt */}
        {racePattern && (
          <div className="app-head-backdrop" aria-hidden="true">
            <div className={`race-backdrop race-${game.view.self.race}`} />
          </div>
        )}
        <header className="top">
          {settings.raceStyle !== 'off' && (
            <span className="race-mark" data-testid="race-mark">
              <RaceEmblem race={game.view.self.race} size={28} />
              <SantaHat />
            </span>
          )}
          <a className="logo small logo-link" href={routeHash('overview')} title={m.app.logoTitle}>
            {settings.raceStyle === 'off' && <span className="hat-spot"><SantaHat /></span>}
            QUADRANT REIGN
          </a>
          <StatusBar game={game} worldSwitch={wideScreen ? worldSwitch : undefined} />
        </header>
        <nav className="tabs" aria-label={m.app.tabsLabel}>
          <div className="tab-groups">
            {groups.map((g) => (
              <button
                key={g.id}
                className={g.id === currentGroup ? 'nav-icon-button active' : 'nav-icon-button'}
                title={m.app.groups[g.id]}
                aria-pressed={g.id === currentGroup}
                onClick={() => navigate(lastTab[g.id] && g.tabs.includes(lastTab[g.id]!) ? lastTab[g.id]! : g.tabs[0]!)}
              >
                <IconText name={GROUP_ICONS[g.id]} textClass="nav-label">{m.app.groups[g.id]}</IconText>
                {/* Smartphone: Im Kopf fehlt das Emblem, die Mütze sitzt dort auf dem Planeten (Phase 164) */}
                {g.id === 'empire' && <span className="nav-hat"><SantaHat /></span>}
                {groupBadges(g.id)}
              </button>
            ))}
          </div>
          <span className="spacer" />
          <div className="tab-tools">
            {feedbackButton}
            <AppMenu badge={menuBadge}>
              {(close) => (
                <>
                  {!wideScreen && worldSwitch}
                  {settingsMenu}
                  {menuTabs.map((id) => (
                    <button
                      key={id}
                      className={id === current ? 'active' : undefined}
                      aria-current={id === current ? 'page' : undefined}
                      onClick={() => {
                        close();
                        navigate(id);
                      }}
                    >
                      {m.app.tabs[id]}
                      {tabBadges(id)}
                    </button>
                  ))}
                  <button onClick={() => goTo(OVERVIEW_HREF)}>{m.app.toWorlds}</button>
                  {game.online ? (
                    online.state.username && (
                      <button
                        className="danger"
                        title={m.app.logoutTitle(online.state.username)}
                        onClick={() => {
                          clear();
                          online.logout();
                        }}
                      >
                        {m.app.logout}
                      </button>
                    )
                  ) : (
                    <button
                      className="danger"
                      onClick={() => {
                        if (!window.confirm(m.app.confirmNewGame)) return;
                        close();
                        clear();
                        local.abandonGame();
                      }}
                    >
                      {m.app.newGame}
                    </button>
                  )}
                </>
              )}
            </AppMenu>
          </div>
          {subTabs.length > 0 && (
            <div className="tab-list" ref={tabListRef} aria-label={m.app.groups[currentGroup!]} role="group">
              {subTabs.map((id) => (
                <button
                  key={id}
                  className={id === current ? 'active' : undefined}
                  aria-current={id === current ? 'page' : undefined}
                  title={tabTitle(id)}
                  aria-keyshortcuts={settings.tabKeys ? (keyOfTab(id) ?? undefined) : undefined}
                  onClick={() => navigate(id)}
                >
                  {TAB_ICONS[id] ? <IconText name={TAB_ICONS[id]}>{m.app.tabs[id]}</IconText> : m.app.tabs[id]}
                  {tabBadges(id)}
                </button>
              ))}
            </div>
          )}
        </nav>
        <WinterLights />
      </div>
      <main className="content">
        <h1 className="sr-only">{m.app.tabs[current]}</h1>
        {game.local?.saveFailed && (
          <div className="save-failed" role="status" data-testid="save-failed">
            <strong>{m.failure.saveTitle}</strong> {m.failure.saveBody}
          </div>
        )}
        {threat.threats.length > 0 && <ThreatNotice threats={threat.threats} view={game.view} navigate={navigate} onDismiss={threat.dismiss} />}
        {game.online && (
          <SeasonEndNotice
            season={game.online.season}
            rankingOpen={current === 'ranking'}
            tick={game.view.tick}
            nameOf={(id) => game.view.empires[id]?.name ?? id}
          />
        )}
        {game.online && online.newSeason && <NewSeasonNotice navigate={navigate} account={game.online.account !== null} onDismiss={online.dismissNewSeason} />}
        {away.summary && (
          <AwayPanel
            summary={away.summary}
            view={game.view}
            navigate={navigate}
            onDismiss={() => {
              away.dismiss();
              hostile.markSeen();
            }}
          />
        )}
        {!away.summary && hostileCount > 0 && current !== 'reports' && (
          <HostileNotice events={hostile.events} view={game.view} navigate={navigate} onSeen={hostile.markSeen} />
        )}
        {!away.summary && revenge.entries.length > 0 && <RevengeNotice entries={revenge.entries} game={game} navigate={navigate} onDismiss={revenge.dismiss} />}
        {current === 'overview' && <HolidayGreeting name={game.view.self.name} />}
        <Suspense fallback={null}>
          {/* Erscheint erst, wenn die nachgeladene Ansicht fertig ist; Browsertests warten darauf (`openTab`) */}
          <div className="view" data-view={m.app.tabs[current]}>
            <View game={game} navigate={navigate} sub={current === tab ? sub : undefined} />
          </div>
        </Suspense>
        <LegalLinks />
      </main>
      <Toasts
        toasts={notifications.toasts}
        view={game.view}
        navigate={navigate}
        onDismiss={notifications.dismiss}
        achievements={game.achievements.fresh}
        notice={game.online?.notice ? { code: game.online.notice, seq: game.online.noticeSeq, onDismiss: game.online.dismissNotice } : null}
      />
    </div>
  );
}
