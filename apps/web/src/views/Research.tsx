import { getResearchCost, RESEARCH, RESEARCH_DURATION_TICKS, RESEARCH_IDS } from '@star-attack/game-core';
import { ActionButton, Cost, Meter, Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';

export function Research({ game }: { game: GameApi }) {
  const { state, playerId } = game.session;
  const e = state.empires[playerId]!;
  const cost = getResearchCost(e);
  const active = e.activeResearch;

  return (
    <div className="grid">
      <Panel title="Forschung" aside={<span className="dim">Nächste Forschung: <Cost cost={{ credits: cost, titanium: 0 }} available={e.resources} /> · {RESEARCH_DURATION_TICKS} Ticks</span>}>
        {active && (
          <p className="active-research">
            Läuft: <strong>{RESEARCH[active.research].name}</strong> – noch {active.ticksLeft} Tick(s){' '}
            <Meter value={RESEARCH_DURATION_TICKS - active.ticksLeft} max={RESEARCH_DURATION_TICKS} label="Forschungsfortschritt" />
          </p>
        )}
        <table className="data">
          <thead>
            <tr>
              <th>Technologie</th>
              <th>Wirkung</th>
              <th className="num">Stufe</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {RESEARCH_IDS.map((id) => (
              <tr key={id} className={active?.research === id ? 'highlight' : undefined}>
                <td>{RESEARCH[id].name}</td>
                <td className="dim">{RESEARCH[id].description}</td>
                <td className="num">{e.research[id]}</td>
                <td className="actions">
                  <ActionButton game={game} action={{ type: 'START_RESEARCH', empireId: playerId, research: id }}>
                    Erforschen
                  </ActionButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="dim small">Jede abgeschlossene Stufe verteuert alle weiteren Forschungen. Es läuft immer nur eine Forschung gleichzeitig.</p>
      </Panel>
    </div>
  );
}
