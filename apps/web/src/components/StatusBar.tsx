import { useEffect, useState } from 'react';
import {
  getFreeQuadrants,
  getShipCapacity,
  getShipExcess,
  getResourceDeltaPerTick,
  getShipProduction,
  getUsedCapacity,
  isNewbieProtected,
} from '@quadrant-reign/game-core';
import { AUTO_TICK_OPTIONS, type AutoTickSeconds } from '../game/persistence';
import type { GameApi, LocalControls, OnlineInfo } from '../game/useGame';
import { codeText } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { Icon, type IconName } from './Icon';
import { Num } from './ui';

/**
 * Beschriftung eines Werts der Statusleiste (0.63.3): sichtbar nur das Icon, der Name steht als unsichtbarer Text
 * (Screenreader, Tests) und als Hinweis beim Überfahren daneben. Spart auf dem Smartphone die Zeile über jedem Wert.
 */
/** Änderung je Tick mit Vorzeichen; die Raffinerien können Credits und Titanium ins Minus drehen. */
function Delta({ value }: { value: number }) {
  return (
    <span className="delta">
      {value < 0 ? '−' : '+'}
      <Num value={Math.abs(value)} />
    </span>
  );
}

function StatLabel({ icon, text }: { icon: IconName; text: string }) {
  return (
    <span className="label" title={text}>
      <Icon name={icon} />
      <span className="sr-only">{text}</span>
    </span>
  );
}

export function StatusBar({ game }: { game: GameApi }) {
  const { m, fmt } = useI18n();
  const t = m.status;
  const { view } = game;
  const e = view.self;
  const protectedNow = isNewbieProtected(view, e);
  const excess = getShipExcess(e);
  const delta = getResourceDeltaPerTick(e);
  // Nexium erst zeigen, wenn es eine Rolle spielt (Vorrat oder Raffinerie), damit die Leiste am Anfang schlank bleibt
  const showNexium = e.resources.nexium > 0 || e.buildings.refinery > 0 || getShipProduction(e).nexium > 0;
  return (
    <div className="statusbar">
      <div className="stat">
        <StatLabel icon="tick" text={t.tick} />
        <span className="value">{fmt(view.tick)}</span>
      </div>
      <div className="stat">
        <StatLabel icon="credits" text={m.common.credits} />
        <span className="value"><Num value={e.resources.credits} /></span>
        <Delta value={delta.credits} />
      </div>
      <div className="stat">
        <StatLabel icon="titanium" text={m.common.titanium} />
        <span className="value"><Num value={e.resources.titanium} /></span>
        <Delta value={delta.titanium} />
      </div>
      {showNexium && (
        <div className="stat">
          <StatLabel icon="nexium" text={m.common.nexium} />
          <span className="value"><Num value={e.resources.nexium} /></span>
          <Delta value={delta.nexium} />
        </div>
      )}
      <div className="stat">
        <StatLabel icon="quadrants" text={t.quadrants} />
        <span className="value">{fmt(e.quadrants)}</span>
        <span className="delta">{t.free(fmt(getFreeQuadrants(e)))}</span>
      </div>
      <div className="stat">
        <StatLabel icon="capacity" text={t.capacity} />
        <span className={excess > 0 ? 'value bad' : 'value'}>
          {fmt(getUsedCapacity(e))} / {fmt(getShipCapacity(e))}
        </span>
        {excess > 0 && <span className="delta bad" data-testid="over-capacity">{t.overCapacity(fmt(excess))}</span>}
      </div>
      <div className="stat">
        <StatLabel icon="protection" text={t.protection} />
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
  const ended = online.season.endedAt !== null;
  return (
    <div className="controls online">
      <div className="stat">
        <StatLabel icon="tick" text={t.nextTick} />
        {ended ? (
          <span className="value">{t.seasonEnded}</span>
        ) : (
          <span className="value" aria-label={t.secondsLabel}>
            {seconds === null ? '–' : t.seconds(fmt(seconds))}
          </span>
        )}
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
