import {
  BUILDING_IDS,
  getFreeQuadrants,
  getActiveMissions,
  getMissionProgress,
  getResourceDeltaPerTick,
  getShipProduction,
  MISSIONS,
  TUTORIAL_MISSION_COUNT,
  type Empire,
  type EmpireSample,
  type GameEvent,
} from '@quadrant-reign/game-core';
import { Fragment, useState, type CSSProperties } from 'react';
import { LineChart } from '../components/LineChart';
import type { ScaleOptions } from '../components/chartScale';
import { Meter, Num, Panel } from '../components/ui';
import { BuildingShare } from '../components/BuildingShare';
import { EventIcon } from '../components/EventIcon';
import { Amount, IconText } from '../components/Icon';
import { questTab } from '../game/quests';
import type { GameApi } from '../game/useGame';
import { Emblem } from '../components/Emblem';
import { FleetMovements } from '../components/FleetMovements';
import { describeEvent, eventTone, hasReportDetails, missionTarget, shipList, SHIP_KINDS } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { routeHash } from '../route';
import type { Navigate } from '../tabs';

/**
 * Aktive Aufträge mit Fortschritt, Belohnung und Sprung in die passende Ansicht (Phase 56: mehrere gleichzeitig).
 * Sind mehrere offen, zeigt das Panel einen davon; ‹ und › blättern (am Ende geht es von vorn los, 0.60.3).
 * Sind alle erledigt, erscheint der Glückwunsch nur, solange der Abschluss unter „Letzte Ereignisse“ steht (0.71.1).
 */
function QuestPanel({ empire, recent, navigate }: { empire: Empire; recent: readonly GameEvent[]; navigate: Navigate }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.quests;
  const active = getActiveMissions(empire);
  const [selected, setSelected] = useState(0);
  if (empire.missionsDone.length >= MISSIONS.length) {
    if (!recent.some((ev) => ev.type === 'MISSION_COMPLETED')) return null;
    return (
      <Panel title={t.allDoneTitle} className="quest-panel">
        <p className="dim">{t.allDone}</p>
      </Panel>
    );
  }
  const tutorialIds = new Set(MISSIONS.slice(0, TUTORIAL_MISSION_COUNT).map((q) => q.id));
  const inTutorial = active.some((q) => tutorialIds.has(q.id));
  // Erledigte Aufträge fallen weg: die Auswahl bleibt in der Liste
  const index = Math.min(selected, Math.max(0, active.length - 1));
  const shown = active.slice(index, index + 1);
  return (
    <Panel help="quests"
      className="quest-panel"
      title={t.title(fmt(empire.missionsDone.length), fmt(MISSIONS.length))}
      aside={inTutorial ? <span className="tag">{t.tutorial}</span> : undefined}
    >
      {active.length === 0 && <p className="dim">{t.waiting}</p>}
      {active.length > 1 && (
        <div className="quest-nav" role="group" aria-label={t.navLabel}>
          <button type="button" className="icon" aria-label={t.previous} title={t.previous} onClick={() => setSelected((index + active.length - 1) % active.length)}>
            ‹
          </button>
          <span className="dim" aria-live="polite">
            {t.position(fmt(index + 1), fmt(active.length))}
          </span>
          <button type="button" className="icon" aria-label={t.next} title={t.next} onClick={() => setSelected((index + 1) % active.length)}>
            ›
          </button>
        </div>
      )}
      {shown.map((mission) => {
        const progress = getMissionProgress(empire, mission.goal);
        const text = t.items[mission.id];
        return (
          <div className="quest" key={mission.id} data-mission={mission.id}>
            <p>
              <strong>{text.title(fmt(missionTarget(mission.goal)))}</strong>
            </p>
            <p className="dim">{text.hint}</p>
            <p>
              {t.progress(fmt(progress.current), fmt(progress.target))}{' '}
              <Meter value={progress.current} max={progress.target} label={t.progressLabel} />
            </p>
            <p>
              {t.reward}{' '}
              <span className="good">
                <Amount resource="credits" value={mission.reward.credits} exact />
                {mission.reward.titanium > 0 && (
                  <>
                    {' · '}
                    <Amount resource="titanium" value={mission.reward.titanium} exact />
                  </>
                )}
              </span>
            </p>
            <button onClick={() => navigate(questTab(mission.goal))}>{t.open}</button>
          </div>
        );
      })}
    </Panel>
  );
}

type Metric = keyof EmpireSample;
const METRICS: readonly Metric[] = ['points', 'rank', 'quadrants', 'credits', 'titanium'];
/**
 * Mengen nie unter 0, Plätze ab 1; alle Kennzahlen sind ganzzahlig.
 * Bei Mengen umfasst die Achse mindestens diesen Anteil des größten Werts, damit kleine Änderungen klein aussehen.
 */
const MIN_SPAN_SHARE = 0.1;
const SCALES: Record<Metric, ScaleOptions> = {
  points: { integer: true, floor: 0 },
  rank: { integer: true, floor: 1 },
  quadrants: { integer: true, floor: 0 },
  credits: { integer: true, floor: 0 },
  titanium: { integer: true, floor: 0 },
};

/** Verlauf des eigenen Imperiums je Kennzahl; beim Platz steht Platz 1 oben. */
function HistoryPanel({ empire, tick }: { empire: Empire; tick: number }) {
  const { m, fmt, fmtShort } = useI18n();
  const t = m.overview.history;
  const [metric, setMetric] = useState<Metric>('points');
  const values = empire.history.map((s) => s[metric]);
  const n = values.length;
  if (n === 0) return null;
  const format = metric === 'rank' ? (v: number) => t.rankValue(fmt(v)) : fmtShort;
  const name = t.metrics[metric];
  return (
    <Panel
      title={t.title}
      wide
      aside={
        <span className="filters metric-switch" role="group" aria-label={t.metricLabel}>
          {METRICS.map((id) => (
            <button key={id} className={id === metric ? 'active' : undefined} aria-pressed={id === metric} onClick={() => setMetric(id)}>
              {t.metrics[id]}
            </button>
          ))}
        </span>
      }
    >
      <LineChart
        className="history-chart"
        values={values}
        lastTick={tick}
        format={format}
        caption={t.caption(name, fmt(n))}
        summary={t.summary(
          name,
          fmt(tick - (n - 1)),
          fmt(tick),
          format(values[0]!),
          format(values[n - 1]!),
          format(Math.min(...values)),
          format(Math.max(...values)),
        )}
        valueHeader={name}
        invert={metric === 'rank'}
        scale={metric === 'rank' ? SCALES.rank : { ...SCALES[metric], minSpan: Math.max(...values) * MIN_SPAN_SHARE }}
      />
    </Panel>
  );
}

const RECENT_EVENTS = 10;
/** Zeilen je Spalte, wenn die Einrichtungen auf breiten Bildschirmen zweispaltig stehen */
const buildingRows = Math.ceil(BUILDING_IDS.length / 2);

export function Overview({ game, navigate }: { game: GameApi; navigate: Navigate }) {
  const i18n = useI18n();
  const { m, fmt, fmtShort, fmtPct } = i18n;
  const t = m.overview;
  const { view } = game;
  const e = view.self;
  const recent = view.events.slice(-RECENT_EVENTS).reverse();
  const delta = getResourceDeltaPerTick(e);
  const shipProduction = getShipProduction(e);
  const perTick = (v: number) => (v < 0 ? m.common.perTickLoss : m.common.perTick)(fmtShort(Math.abs(v)));

  return (
    <div className="grid two overview">
      <Panel className="empire-panel" title={`${e.name} · ${m.races[e.race].name}`} aside={<Emblem emblem={e.emblem} size={40} label={m.emblem.title} />}>
        {/* Drei Gruppen als eigene Tabellen: die breite „/ Tick“-Spalte der Ressourcen bestimmt nicht die Breite der Gebäudenamen.
            Auf breiten Bildschirmen (0.90.4) stehen Ressourcen und Gebiet in der ersten Spalte, die Einrichtungen auf zwei Spalten verteilt. */}
        <div className="empire-cols">
        <div className="empire-col">
        <h3 className="kv-group">{t.groups.resources}</h3>
        <table className="kv empire-kv" aria-label={t.groups.resources}>
          <tbody>
            <tr><th><IconText name="credits">{m.common.credits}</IconText></th><td><Num value={e.resources.credits} /></td><td className="dim">{perTick(delta.credits)}</td></tr>
            <tr><th><IconText name="titanium">{m.common.titanium}</IconText></th><td><Num value={e.resources.titanium} /></td><td className="dim">{perTick(delta.titanium)}</td></tr>
            {(e.resources.nexium > 0 || e.buildings.refinery > 0 || shipProduction.nexium > 0) && (
              <tr><th><IconText name="nexium">{m.common.nexium}</IconText></th><td><Num value={e.resources.nexium} /></td><td className="dim">{perTick(delta.nexium)}</td></tr>
            )}
          </tbody>
        </table>
        {(shipProduction.titanium > 0 || shipProduction.nexium > 0) && (
          <p className="dim small" data-testid="ship-production">{t.shipProduction(fmt(shipProduction.titanium), fmt(shipProduction.nexium))}</p>
        )}
        <h3 className="kv-group">{t.groups.territory}</h3>
        <table className="kv empire-kv" aria-label={t.groups.territory}>
          <tbody>
            <tr><th><IconText name="quadrants">{m.status.quadrants}</IconText></th><td>{fmt(e.quadrants)}</td><td className="dim">{m.status.free(fmt(getFreeQuadrants(e)))}</td></tr>
          </tbody>
        </table>
        </div>
        <div className="empire-col buildings">
        <h3 className="kv-group">{t.groups.buildings}</h3>
        <table className="kv empire-kv empire-buildings" aria-label={t.groups.buildings}>
          <tbody style={{ '--rows': buildingRows } as CSSProperties}>
            {BUILDING_IDS.map((b, i) => (
              <tr key={b} className={i >= buildingRows ? 'second' : undefined}><th><IconText name={b}>{m.buildings[b]}</IconText></th><td>{fmt(e.buildings[b])}</td><td className="dim"><BuildingShare empire={e} building={b} /></td></tr>
            ))}
          </tbody>
        </table>
        </div>
        </div>
      </Panel>

      {/* Die Zusammenfassung des Imperiums steht immer zuerst (User, 0.74.3), Aufträge danach;
          auf breiten Bildschirmen steht der Auftrag über die ganze Breite ganz oben (User, 0.90.4, per CSS-order) */}
      <QuestPanel empire={e} recent={recent} navigate={navigate} />

      <Panel title={t.queue}>
        {/* Nach Art gruppiert (Feedback #25); leere Gruppen entfallen */}
        {(
          [
            ['quadrants', e.annexQueue.map((o) => ({ label: m.queue.annexEntry(fmt(o.count)), ticksLeft: o.ticksLeft }))],
            ['buildings', e.buildQueue.map((o) => ({ label: m.common.countOf(fmt(o.count), m.buildings[o.building]), ticksLeft: o.ticksLeft }))],
            ['ships', e.shipQueue.map((o) => ({ label: m.common.countOf(fmt(o.count), m.ships[o.shipType]), ticksLeft: o.ticksLeft }))],
            ['research', e.activeResearch ? [{ label: m.research[e.activeResearch.research].name, ticksLeft: e.activeResearch.ticksLeft }] : []],
          ] as const
        )
          .filter(([, items]) => items.length > 0)
          .map(([group, items]) => (
            <Fragment key={group}>
              <h3 className="kv-group">{t.queueGroups[group]}</h3>
              <ul className="list" aria-label={t.queueGroups[group]}>
                {items.map((item, i) => (
                  <li key={i}>
                    {item.label} <span className="dim">– {m.common.ticksLeft(fmt(item.ticksLeft))}</span>
                  </li>
                ))}
              </ul>
            </Fragment>
          ))}
        {e.annexQueue.length === 0 && e.buildQueue.length === 0 && e.shipQueue.length === 0 && !e.activeResearch && (
          <ul className="list">
            <li className="dim">{t.noQueue}</li>
          </ul>
        )}
      </Panel>

      <Panel title={t.fleets}>
        <FleetMovements game={game} />
        <p className="dim">{t.home}</p>
        <ul className="list" data-testid="home-ships">
          {SHIP_KINDS.map((kind) => (
            <li key={kind}>
              <span className="dim">{m.common.shipKinds[kind]}:</span> {shipList(i18n, e.ships, kind)}
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title={t.recent}>
        <ul className="list events">
          {recent.map((ev) => (
            <li key={ev.id} className={eventTone(ev)}>
              <span className="tick">T{ev.tick}</span> <EventIcon event={ev} />{' '}
              {hasReportDetails(ev) ? (
                <a href={routeHash('reports', String(ev.id))}>{describeEvent(i18n, view, ev)}</a>
              ) : (
                describeEvent(i18n, view, ev)
              )}
            </li>
          ))}
          {recent.length === 0 && <li className="dim">{t.noEvents}</li>}
        </ul>
      </Panel>

      <HistoryPanel empire={e} tick={view.tick} />
    </div>
  );
}
