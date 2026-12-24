import { useEffect, useRef, useState, type ReactNode } from 'react';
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
import { useI18n } from '../i18n/I18nContext';
import { Icon, type IconName } from './Icon';
import { ValueTip } from './ui';
import { useHeightVar } from './useHeightVar';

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

/** Ausführlicher Text, auf dem Smartphone durch eine Kurzform ersetzt (0.109.1); der Text bleibt dort für Screenreader. */
function Compact({ text, short }: { text: string; short: ReactNode }) {
  return (
    <>
      <span className="status-long">{text}</span>
      <span className="status-short" aria-hidden="true">{short}</span>
    </>
  );
}

/**
 * Zwei Gruppen (0.109.1): Rohstoffe und Quadranten, dazu Tick, Kapazität, Schutz und Tick-Steuerung. Am Desktop eine
 * gemeinsame Zeile (Tick per CSS vorn), auf dem Smartphone zwei kompakte Zeilen, die erste bleibt beim Scrollen oben.
 * `worldSwitch` (Phase 153): Weltauswahl neben der Tick-Anzeige (nur am Desktop, sonst im Menü).
 */
export function StatusBar({ game, worldSwitch }: { game: GameApi; worldSwitch?: ReactNode }) {
  const { m, fmt } = useI18n();
  const t = m.status;
  const { view } = game;
  const e = view.self;
  const protectedNow = isNewbieProtected(view, e);
  const excess = getShipExcess(e);
  const production = getProductionBreakdown(e);
  // Nexium erst zeigen, wenn es eine Rolle spielt (Vorrat oder Raffinerie), damit die Leiste am Anfang schlank bleibt
  const showNexium = e.resources.nexium > 0 || e.buildings.refinery > 0 || getShipProduction(e).nexium > 0;
  const resourcesRef = useRef<HTMLDivElement>(null);
  useHeightVar(resourcesRef, '--status-resources-height');
  return (
    <div className="statusbar">
      <div className="status-resources" ref={resourcesRef}>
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
      </div>
      <div className={game.local ? 'status-meta local' : 'status-meta'}>
        <div className="stat stat-tick">
          <StatLabel icon="tick" text={t.tick} />
          <span className="value">{fmt(view.tick)}</span>
        </div>
        <div className="stat">
          <StatLabel icon="capacity" text={t.capacity} />
          <span className={excess > 0 ? 'value bad' : 'value'}>
            {fmt(getUsedCapacity(e))}
            <span className="capacity-max"> / {fmt(getShipCapacity(e))}</span>
          </span>
          {excess > 0 && <span className="delta bad" data-testid="over-capacity">{t.overCapacity(fmt(excess))}</span>}
        </div>
        <div className={protectedNow ? 'stat' : 'stat stat-unprotected'}>
          <StatLabel icon="protection" text={t.protection} />
          <span className={protectedNow ? 'value good' : 'value'}>
            {protectedNow ? <Compact text={t.protectedUntil(fmt(e.protectedUntilTick))} short={fmt(e.protectedUntilTick)} /> : t.unprotected}
          </span>
        </div>
        {game.local && <LocalTickControls local={game.local} tick={view.tick} worldSwitch={worldSwitch} />}
        {game.online && <OnlineTickInfo online={game.online} worldSwitch={worldSwitch} />}
      </div>
    </div>
  );
}

function LocalTickControls({ local, tick, worldSwitch }: { local: LocalControls; tick: number; worldSwitch?: ReactNode }) {
  const { m, fmt } = useI18n();
  const t = m.status;
  return (
    <div className="controls">
      <button className="primary next-tick" onClick={local.nextTurn}>
        <Compact text={t.nextTickButton} short={<><Icon name="tick" /> {fmt(tick)} ▸</>} />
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
      {worldSwitch}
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

function OnlineTickInfo({ online, worldSwitch }: { online: OnlineInfo; worldSwitch?: ReactNode }) {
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
      {worldSwitch}
      <span className={online.connected ? 'connection good' : 'connection bad'} title={online.serverUrl}>
        {online.connected ? <Compact text={t.online} short="●" /> : t.reconnecting}
      </span>
    </div>
  );
}
