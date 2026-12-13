import { useEffect, useState } from 'react';
import {
  getFreeQuadrants,
  getProductionBreakdown,
  type ProductionBreakdown,
  type Resources,
  getShipCapacity,
  getShipExcess,
  getShipProduction,
  getUsedCapacity,
  isNewbieProtected,
} from '@quadrant-reign/game-core';
import { AUTO_TICK_OPTIONS, type AutoTickSeconds } from '../game/persistence';
import type { GameApi, LocalControls, OnlineInfo } from '../game/useGame';
import { codeText } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { Icon, type IconName } from './Icon';
import { ValueTip } from './ui';

/**
 * Beschriftung eines Werts der Statusleiste (0.63.3): sichtbar nur das Icon, der Name steht als unsichtbarer Text
 * (Screenreader, Tests) und als Hinweis beim Überfahren daneben. Spart auf dem Smartphone die Zeile über jedem Wert.
 */
/** Vorrat und Änderung je Tick; antippen bzw. überfahren zeigt, woher die Änderung kommt (0.90.0). */
function ResourceValue({ resource, amount, breakdown }: { resource: keyof Resources; amount: number; breakdown: ProductionBreakdown }) {
  const i18n = useI18n();
  const { m, fmt, fmtShort, fmtSignedPct } = i18n;
  const t = m.status.production;
  const b = breakdown;
  const signed = `${b.total < 0 ? '−' : '+'}${fmt(Math.abs(b.total))}`;
  // Große Vorräte abgekürzt; die genaue Zahl steht als erste Zeile im Tooltip (kein Umschalter im Knopf)
  const full = fmt(amount);
  const short = fmtShort(amount);
  const lines = [
    short !== full && m.common.exactNumber(full),
    b.count > 0 && t.buildings(fmt(b.count), m.buildings[b.building], fmt(b.perBuilding), fmt(b.base)),
    b.count > 0 && b.race !== 0 && t.race(fmtSignedPct(b.race)),
    b.count > 0 && b.research.level > 0 && t.research(m.research[b.research.id].name, fmt(b.research.level), fmtSignedPct(b.research.bonus)),
    b.count > 0 && t.produced(fmt(b.produced)),
    b.ships > 0 && t.ships(fmt(b.ships)),
    b.refinery < 0 && t.refinery(fmt(-b.refinery)),
  ].filter((line): line is string => typeof line === 'string');
  return (
    <ValueTip
      label={t.label(m.common[resource], signed)}
      tip={
        <>
          {lines.map((line) => (
            <span key={line} className="line">{line}</span>
          ))}
          <span className="line"><strong>{t.total(signed)}</strong></span>
        </>
      }
    >
      <span className="value">{short}</span>
      <Delta value={b.total} />
    </ValueTip>
  );
}

/** Änderung je Tick mit Vorzeichen; die Raffinerien können Credits und Titanium ins Minus drehen. */
function Delta({ value }: { value: number }) {
  const { fmtShort } = useI18n();
  return (
    <span className="delta">
      {value < 0 ? '−' : '+'}
      {fmtShort(Math.abs(value))}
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
  const production = getProductionBreakdown(e);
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
        <ResourceValue resource="credits" amount={e.resources.credits} breakdown={production.credits} />
      </div>
      <div className="stat">
        <StatLabel icon="titanium" text={m.common.titanium} />
        <ResourceValue resource="titanium" amount={e.resources.titanium} breakdown={production.titanium} />
      </div>
      {showNexium && (
        <div className="stat">
          <StatLabel icon="nexium" text={m.common.nexium} />
          <ResourceValue resource="nexium" amount={e.resources.nexium} breakdown={production.nexium} />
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
