import { useState } from 'react';
import { StatusBar } from './components/StatusBar';
import { useGame, type GameApi } from './game/useGame';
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

export function App() {
  const { game, initialLoad, startNewGame, abandonGame } = useGame();
  const [tab, setTab] = useState<TabId>('overview');

  if (!game) {
    return (
      <NewGame
        loadStatus={initialLoad.status}
        onStart={(options) => {
          setTab('overview');
          startNewGame(options);
        }}
      />
    );
  }

  const { View } = TABS.find((t) => t.id === tab)!;

  return (
    <div className="app">
      <header className="top">
        <span className="logo small">STAR ATTACK 2</span>
        <StatusBar game={game} />
      </header>
      <nav className="tabs" aria-label="Ansichten">
        {TABS.map((t) => (
          <button key={t.id} className={t.id === tab ? 'active' : undefined} aria-current={t.id === tab ? 'page' : undefined} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
        <span className="spacer" />
        <button
          className="danger"
          onClick={() => {
            if (window.confirm('Aktuelles Spiel verwerfen und ein neues beginnen?')) abandonGame();
          }}
        >
          Neues Spiel
        </button>
      </nav>
      <main className="content">
        <View game={game} />
      </main>
    </div>
  );
}
