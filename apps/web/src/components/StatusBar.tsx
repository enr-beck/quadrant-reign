import {
  getCreditsPerTick,
  getFreeQuadrants,
  getShipCapacity,
  getTitaniumPerTick,
  getUsedCapacity,
  isNewbieProtected,
} from '@star-attack/game-core';
import { AUTO_TICK_OPTIONS, type AutoTickSeconds } from '../game/persistence';
import type { GameApi } from '../game/useGame';
import { fmt } from '../game/text';

export function StatusBar({ game }: { game: GameApi }) {
  const { state, playerId, autoTickSeconds } = game.session;
  const e = state.empires[playerId]!;
  const protectedNow = isNewbieProtected(state, e);
  return (
    <div className="statusbar">
      <div className="stat">
        <span className="label">Tick</span>
        <span className="value">{fmt(state.tick)}</span>
      </div>
      <div className="stat">
        <span className="label">Credits</span>
        <span className="value">{fmt(e.resources.credits)}</span>
        <span className="delta">+{fmt(getCreditsPerTick(e))}</span>
      </div>
      <div className="stat">
        <span className="label">Titanium</span>
        <span className="value">{fmt(e.resources.titanium)}</span>
        <span className="delta">+{fmt(getTitaniumPerTick(e))}</span>
      </div>
      <div className="stat">
        <span className="label">Quadranten</span>
        <span className="value">{fmt(e.quadrants)}</span>
        <span className="delta">{fmt(getFreeQuadrants(e))} frei</span>
      </div>
      <div className="stat">
        <span className="label">Kapazität</span>
        <span className="value">
          {fmt(getUsedCapacity(e))} / {fmt(getShipCapacity(e))}
        </span>
      </div>
      <div className="stat">
        <span className="label">Schutz</span>
        <span className={protectedNow ? 'value good' : 'value'}>
          {protectedNow ? `bis Tick ${e.protectedUntilTick}` : 'keiner'}
        </span>
      </div>
      <div className="controls">
        <button className="primary" onClick={game.nextTurn}>
          Nächster Tick ▸
        </button>
        <label className="autotick">
          Auto
          <select
            value={autoTickSeconds}
            onChange={(ev) => game.setAutoTick(Number(ev.target.value) as AutoTickSeconds)}
          >
            {AUTO_TICK_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s === 0 ? 'aus' : `${s} s`}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
