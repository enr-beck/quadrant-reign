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
import { codeText } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { Num } from './ui';

export function StatusBar({ game }: { game: GameApi }) {
  const { m, fmt } = useI18n();
  const t = m.status;
  const { view } = game;
  const e = view.self;
  const protectedNow = isNewbieProtected(view, e);
  return (
    <div className="statusbar">
      <div className="stat">
        <span className="label">{t.tick}</span>
        <span className="value">{fmt(view.tick)}</span>
      </div>
      <div className="stat">
        <span className="label">{m.common.credits}</span>
        <span className="value"><Num value={e.resources.credits} /></span>
        <span className="delta">+<Num value={getCreditsPerTick(e)} /></span>
      </div>
      <div className="stat">
        <span className="label">{m.common.titanium}</span>
        <span className="value"><Num value={e.resources.titanium} /></span>
        <span className="delta">+<Num value={getTitaniumPerTick(e)} /></span>
      </div>
      <div className="stat">
        <span className="label">{t.quadrants}</span>
        <span className="value">{fmt(e.quadrants)}</span>
        <span className="delta">{t.free(fmt(getFreeQuadrants(e)))}</span>
      </div>
      <div className="stat">
        <span className="label">{t.capacity}</span>
        <span className="value">
          {fmt(getUsedCapacity(e))} / {fmt(getShipCapacity(e))}
        </span>
      </div>
      <div className="stat">
        <span className="label">{t.protection}</span>
        <span className={protectedNow ? 'value good' : 'value'}>
          {protectedNow ? t.protectedUntil(fmt(e.protectedUntilTick)) : t.unprotected}
        </span>
      </div>
      {game.local && <LocalTickControls local={game.local} />}
      {game.online && <OnlineTickInfo online={game.online} />}
    </div>
  );
}

function LocalTickControls({ local }: { local: LocalControls }) {
  const { m } = useI18n();
  const t = m.status;
  return (
    <div className="controls">
      <button className="primary" onClick={local.nextTurn}>
        {t.nextTickButton}
      </button>
      <label className="autotick">
        {t.auto}
        <select value={local.autoTickSeconds} onChange={(ev) => local.setAutoTick(Number(ev.target.value) as AutoTickSeconds)}>
          {AUTO_TICK_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s === 0 ? t.autoOff : t.seconds(String(s))}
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
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.status;
  const seconds = useSecondsUntil(online.nextTickAt);
  return (
    <div className="controls online">
      <div className="stat">
        <span className="label">{t.nextTick}</span>
        <span className="value" aria-label={t.secondsLabel}>
          {seconds === null ? '–' : t.seconds(fmt(seconds))}
        </span>
        <span className="delta">{t.every(fmt(online.tickIntervalMs / 1000))}</span>
      </div>
      <span className={online.connected ? 'connection good' : 'connection bad'} title={online.serverUrl}>
        {online.connected ? t.online : t.reconnecting}
      </span>
      {online.notice && (
        <span className="notice-inline" role="alert">
          {codeText(i18n, online.notice)}{' '}
          <button className="link" onClick={online.dismissNotice} aria-label={t.dismiss}>
            ✕
          </button>
        </span>
      )}
    </div>
  );
}
