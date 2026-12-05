import { useEffect, useState } from 'react';
import {
  getCreditsPerTick,
  getFreeQuadrants,
  getShipCapacity,
  getTitaniumPerTick,
  getUsedCapacity,
  isNewbieProtected,
} from '@quadrant-reign/game-core';
import { AUTO_TICK_OPTIONS, type AutoTickSeconds } from '../game/persistence';
import type { GameApi, LocalControls, OnlineInfo } from '../game/useGame';
import { codeText, fmt } from '../game/text';

export function StatusBar({ game }: { game: GameApi }) {
  const { view } = game;
  const e = view.self;
  const protectedNow = isNewbieProtected(view, e);
  return (
    <div className="statusbar">
      <div className="stat">
        <span className="label">Tick</span>
        <span className="value">{fmt(view.tick)}</span>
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
      {game.local && <LocalTickControls local={game.local} />}
      {game.online && <OnlineTickInfo online={game.online} />}
    </div>
  );
}

function LocalTickControls({ local }: { local: LocalControls }) {
  return (
    <div className="controls">
      <button className="primary" onClick={local.nextTurn}>
        Nächster Tick ▸
      </button>
      <label className="autotick">
        Auto
        <select value={local.autoTickSeconds} onChange={(ev) => local.setAutoTick(Number(ev.target.value) as AutoTickSeconds)}>
          {AUTO_TICK_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s === 0 ? 'aus' : `${s} s`}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

/** Sekunden bis zum nächsten Server-Tick, sekündlich aktualisiert. */
function useSecondsUntil(target: number | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const handle = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(handle);
  }, []);
  return target === null ? null : Math.max(0, Math.ceil((target - now) / 1000));
}

function OnlineTickInfo({ online }: { online: OnlineInfo }) {
  const seconds = useSecondsUntil(online.nextTickAt);
  return (
    <div className="controls online">
      <div className="stat">
        <span className="label">Nächster Tick</span>
        <span className="value" aria-label="Sekunden bis zum nächsten Tick">
          {seconds === null ? '–' : `${seconds} s`}
        </span>
        <span className="delta">alle {fmt(online.tickIntervalMs / 1000)} s</span>
      </div>
      <span className={online.connected ? 'connection good' : 'connection bad'} title={online.serverUrl}>
        {online.connected ? '● online' : '○ Verbindung wird wiederhergestellt …'}
      </span>
      {online.notice && (
        <span className="notice-inline" role="alert">
          {codeText(online.notice)}{' '}
          <button className="link" onClick={online.dismissNotice} aria-label="Hinweis schließen">
            ✕
          </button>
        </span>
      )}
    </div>
  );
}
