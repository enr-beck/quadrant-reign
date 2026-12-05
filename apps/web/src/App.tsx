import { useState } from 'react';
import { StatusBar } from './components/StatusBar';
import { defaultServerUrl } from './game/online';
import { useLocalGame, type GameApi } from './game/useGame';
import { useOnlineGame } from './game/useOnlineGame';
import { Galaxy } from './views/Galaxy';
import { NewGame } from './views/NewGame';
import { Overview } from './views/Overview';
import { Quadrants } from './views/Quadrants';
import { Reports } from './views/Reports';
import { Research } from './views/Research';
import { Shipyard } from './views/Shipyard';

const TABS = [
  { id: 'overview', label: 'Kommandozentrale', View: Overview },
  { id: 'quadrants', label: 'Quadranten', View: Quadrants },
  { id: 'shipyard', label: 'Werft & Flotte', View: Shipyard },
  { id: 'research', label: 'Forschung', View: Research },
  { id: 'galaxy', label: 'Galaxie', View: Galaxy },
  { id: 'reports', label: 'Berichte', View: Reports },
] as const satisfies readonly { id: string; label: string; View: (p: { game: GameApi }) => React.JSX.Element }[];

type TabId = (typeof TABS)[number]['id'];

const DEFAULT_SERVER_URL = defaultServerUrl(import.meta.env, typeof location === 'undefined' ? undefined : location.hostname);

export function App() {
  const local = useLocalGame();
  const online = useOnlineGame();
  const [tab, setTab] = useState<TabId>('overview');

  // Eine laufende Online-Partie hat Vorrang; der lokale Spielstand bleibt dabei erhalten.
  const game = online.game ?? (online.state.phase === 'connecting' ? null : local.game);

  if (!game) {
    return (
      <NewGame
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
      <nav className="tabs" aria-label="Ansichten">
        {TABS.map((t) => (
          <button key={t.id} className={t.id === tab ? 'active' : undefined} aria-current={t.id === tab ? 'page' : undefined} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
        <span className="spacer" />
        {game.online ? (
          <button className="danger" onClick={online.leave}>
            Partie verlassen
          </button>
        ) : (
          <button
            className="danger"
            onClick={() => {
              if (window.confirm('Aktuelles Spiel verwerfen und ein neues beginnen?')) local.abandonGame();
            }}
          >
            Neues Spiel
          </button>
        )}
      </nav>
      <main className="content">
        <View game={game} />
      </main>
    </div>
  );
}
