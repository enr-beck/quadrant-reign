import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { SettingsMenu } from './components/SettingsMenu';
import { StatusBar } from './components/StatusBar';
import { UpdateBanner } from './components/UpdateBanner';
import { defaultServerUrl } from './game/online';
import { browserStorage, useLocalGame, type GameApi } from './game/useGame';
import { useOnlineGame } from './game/useOnlineGame';
import { I18nContext, useI18n } from './i18n/I18nContext';
import { createI18n } from './i18n/i18n';
import { hasUnseenNews, LATEST_VERSION, loadSeenVersion, markNewsSeen } from './news';
import { useGameplayRoute } from './route';
import { useUpdateCheck } from './update';
import { useSettings } from './useSettings';
import { TAB_IDS, type Navigate, type TabId } from './tabs';
import { Galaxy } from './views/Galaxy';
import { Help } from './views/Help';
import { Market } from './views/Market';
import { NewGame } from './views/NewGame';
import { News } from './views/News';
import { Overview } from './views/Overview';
import { Quadrants } from './views/Quadrants';
import { Ranking } from './views/Ranking';
import { Reports } from './views/Reports';
import { Research } from './views/Research';
import { Shipyard } from './views/Shipyard';

// Eigener Chunk: Die Anleitung lädt erst, wenn sie jemand öffnet
const Gameplay = lazy(() => import('./views/Gameplay'));

type ViewComponent = (p: { game: GameApi; navigate: Navigate }) => React.JSX.Element;

const VIEWS: Record<TabId, ViewComponent> = {
  overview: Overview,
  quadrants: Quadrants,
  shipyard: Shipyard,
  research: Research,
  market: Market,
  galaxy: Galaxy,
  ranking: Ranking,
  reports: Reports,
  help: Help,
  news: News,
};
const TABS = TAB_IDS.map((id) => ({ id, View: VIEWS[id] }));

const DEFAULT_SERVER_URL = defaultServerUrl(
  import.meta.env,
  typeof location === 'undefined' ? undefined : location.hostname,
  typeof location === 'undefined' ? undefined : location.protocol,
);

export function App() {
  const [settings, setSettings] = useSettings();
  const i18n = useMemo(() => createI18n(settings.language), [settings.language]);
  const { update, dismiss } = useUpdateCheck();
  return (
    <I18nContext.Provider value={i18n}>
      {update && <UpdateBanner update={update} onDismiss={dismiss} />}
      <Game settingsMenu={<SettingsMenu settings={settings} onChange={setSettings} />} />
    </I18nContext.Provider>
  );
}

function Game({ settingsMenu }: { settingsMenu: React.ReactNode }) {
  const { m } = useI18n();
  const local = useLocalGame();
  const online = useOnlineGame();
  const [tab, setTab] = useState<TabId>('overview');
  const [newsSeen, setNewsSeen] = useState(() => loadSeenVersion(browserStorage()));
  const showGameplay = useGameplayRoute();

  // Wer die Neuigkeiten öffnet, hat sie gelesen
  useEffect(() => {
    if (tab !== 'news' || !hasUnseenNews(newsSeen)) return;
    markNewsSeen(browserStorage());
    setNewsSeen(LATEST_VERSION);
  }, [tab, newsSeen]);

  // Eine laufende Online-Partie hat Vorrang; der lokale Spielstand bleibt dabei erhalten.
  const game = online.game ?? (online.state.phase === 'connecting' ? null : local.game);

  // Die Anleitung ersetzt nur die Anzeige: Spielstand, Verbindung und Auto-Tick laufen in diesem Component weiter
  if (showGameplay) {
    return (
      <Suspense fallback={null}>
        <Gameplay inGame={game !== null} settingsMenu={settingsMenu} />
      </Suspense>
    );
  }

  if (!game) {
    return (
      <NewGame
        settingsMenu={settingsMenu}
        loadStatus={local.initialLoad.status}
        onStart={(options) => {
          setTab('overview');
          local.startNewGame(options);
        }}
        online={{
          phase: online.state.phase,
          error: online.state.error,
          savedRecord: online.savedRecord,
          defaultUrl: online.savedRecord?.url ?? DEFAULT_SERVER_URL,
          onJoin: (request) => {
            setTab('overview');
            online.join(request);
          },
          onResume: () => {
            setTab('overview');
            online.resume();
          },
          onForget: online.forget,
        }}
      />
    );
  }

  const { View } = TABS.find((t) => t.id === tab)!;

  return (
    <div className="app">
      <header className="top">
        <span className="logo small">QUADRANT REIGN</span>
        <StatusBar game={game} />
      </header>
      <nav className="tabs" aria-label={m.app.tabsLabel}>
        <div className="tab-list">
          {TABS.map((t) => (
            <button
              key={t.id}
              className={t.id === tab ? 'active' : undefined}
              aria-current={t.id === tab ? 'page' : undefined}
              onClick={(e) => {
                setTab(t.id);
                // Auf schmalen Bildschirmen scrollt die Tab-Leiste seitlich: gewählten Tab sichtbar halten
                e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              }}
            >
              {m.app.tabs[t.id]}
              {t.id === 'news' && hasUnseenNews(newsSeen) && (
                <span className="badge" title={m.news.newHint} aria-hidden="true">
                  {m.news.newBadge}
                </span>
              )}
            </button>
          ))}
        </div>
        <span className="spacer" />
        {settingsMenu}
        {game.online ? (
          <button className="danger" onClick={online.leave}>
            {m.app.leave}
          </button>
        ) : (
          <button
            className="danger"
            onClick={() => {
              if (window.confirm(m.app.confirmNewGame)) local.abandonGame();
            }}
          >
            {m.app.newGame}
          </button>
        )}
      </nav>
      <main className="content">
        <View game={game} navigate={setTab} />
      </main>
    </div>
  );
}
