import {
  BUILDING_IDS,
  getBuildingsInProgress,
  getFreeQuadrants,
  getPendingQuadrants,
  getActiveMissions,
  getMissionProgress,
  getResourceDeltaPerTick,
  getShipProduction,
  getAvailableMissions,
  MISSIONS,
  OVERVIEW_HISTORY_METRICS,
  TUTORIAL_MISSION_COUNT,
  type Empire,
  type EmpireSample,
  type GameEvent,
  defaultOverviewLayout,
  filterFleets,
  getHistoryTrend,
  getHistoryWindow,
  getOverviewPanelOptions,
  getThreatOverview,
  isThreatened,
  setOverviewPanelOption,
  type ConfigurableOverviewPanel,
  type OverviewOptionValue,
  type OverviewPanelOptions,
  getRecentEvents,
  getVisibleIdleWarnings,
  isConfigurablePanel,
  moveOverviewPanel,
  OVERVIEW_ROWS,
  OVERVIEW_SPANS,
  setOverviewCollapsed,
  setOverviewHidden,
  setOverviewRows,
  setOverviewSpan,
  type OverviewLayout,
  type OverviewPanelId,
} from '@quadrant-reign/game-core';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { LineChart } from '../components/LineChart';
import type { ScaleOptions } from '../components/chartScale';
import { Meter, Num, Panel, PanelChrome } from '../components/ui';
import { BuildingShare } from '../components/BuildingShare';
import { EventIcon } from '../components/EventIcon';
import { Amount, IconText } from '../components/Icon';
import { questTab } from '../game/quests';
import { browserStorage, type GameApi } from '../game/useGame';
import { Emblem } from '../components/Emblem';
import { FleetMovements } from '../components/FleetMovements';
import { missionTarget, shipList, SHIP_KINDS } from '../game/text';
import { useI18n } from '../i18n/I18nContext';
import { routeHash } from '../route';
import type { Navigate } from '../tabs';
import { LateJoinHint } from '../components/LateJoinHint';
import { ForecastPanel, IdlePanel, MarketPanel, NotesPanel, QueueOverviewPanel, RankingPanel, RecentPanel, ThreatsPanel } from './OverviewPanels';
import { PanelSettings, SettingsButton } from './OverviewSettings';
import { loadSeenTick, saveSeenTick, useOverviewLayout } from '../game/overviewLayout';

/**
 * Aktive Aufträge mit Fortschritt, Belohnung und Sprung in die passende Ansicht (Phase 56: mehrere gleichzeitig).
 * Sind mehrere offen, zeigt das Panel einen davon; ‹ und › blättern (am Ende geht es von vorn los, 0.60.3).
 * Sind alle erledigt, erscheint der Glückwunsch nur, solange der Abschluss unter „Letzte Ereignisse“ steht (0.71.1).
 */
/** Sind alle Aufträge erledigt, bleibt das Panel nur, solange der Abschluss unter „Letzte Ereignisse“ steht. */
function questPanelVisible(empire: Empire, recent: readonly GameEvent[]): boolean {
  return empire.missionsDone.length < getAvailableMissions(empire).length || recent.some((ev) => ev.type === 'MISSION_COMPLETED');
}

/** Einstellungen (Phase 123): nur der nächste Auftrag (ohne Blättern), Belohnung anzeigen. */
function QuestPanel({ empire, recent, options, navigate }: { empire: Empire; recent: readonly GameEvent[]; options: OverviewPanelOptions['quest']; navigate: Navigate }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.quests;
  const active = getActiveMissions(empire);
  const [selected, setSelected] = useState(0);
  if (!questPanelVisible(empire, recent)) return null;
  const total = getAvailableMissions(empire).length;
  if (empire.missionsDone.length >= total) {
    return (
      <Panel title={t.allDoneTitle} className="quest-panel">
        <p className="dim">{t.allDone}</p>
      </Panel>
    );
  }
  const tutorialIds = new Set(MISSIONS.slice(0, TUTORIAL_MISSION_COUNT).map((q) => q.id));
  const inTutorial = active.some((q) => tutorialIds.has(q.id));
  // Erledigte Aufträge fallen weg: die Auswahl bleibt in der Liste
  const index = options.onlyNext ? 0 : Math.min(selected, Math.max(0, active.length - 1));
  const shown = active.slice(index, index + 1);
  return (
    <Panel help="quests"
      className="quest-panel"
      title={t.title(fmt(empire.missionsDone.length), fmt(total))}
      aside={inTutorial ? <span className="tag">{t.tutorial}</span> : undefined}
    >
      {active.length === 0 && <p className="dim">{t.waiting}</p>}
      {active.length > 1 && !options.onlyNext && (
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
            <div className="quest-text">
              <p>
                <strong>{text.title(fmt(missionTarget(mission.goal)))}</strong>
              </p>
              <p className="dim">{text.hint}</p>
            </div>
            <div className="quest-status">
            <p>
              {t.progress(fmt(progress.current), fmt(progress.target))}{' '}
              <Meter value={progress.current} max={progress.target} label={t.progressLabel} />
            </p>
            {options.reward && (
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
            )}
            <button onClick={() => navigate(questTab(mission.goal))}>{t.open}</button>
            </div>
          </div>
        );
      })}
    </Panel>
  );
}

type Metric = keyof EmpireSample;
const METRICS: readonly Metric[] = OVERVIEW_HISTORY_METRICS;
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

/**
 * Verlauf des eigenen Imperiums je Kennzahl; beim Platz steht Platz 1 oben. Einstellungen (Phase 123): die gewählte
 * Kennzahl wird gemerkt, Zeitraum, Trend je Tick.
 */
function HistoryPanel({ empire, tick, options, onMetric }: { empire: Empire; tick: number; options: OverviewPanelOptions['history']; onMetric: (metric: Metric) => void }) {
  const { m, fmt, fmtShort } = useI18n();
  const t = m.overview.history;
  const metric = options.metric;
  const setMetric = onMetric;
  const values = getHistoryWindow(empire.history, options.period).map((s) => s[metric]);
  const trend = options.trend ? getHistoryTrend(values) : null;
  const n = values.length;
  if (n === 0) return null;
  const format = metric === 'rank' ? (v: number) => t.rankValue(fmt(v)) : fmtShort;
  const name = t.metrics[metric];
  return (
    <Panel
      title={t.title}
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
      {trend && (
        <p className="dim small history-trend">
          {t.trend(`${trend.perTick > 0 ? '+' : trend.perTick < 0 ? '−' : '±'}${fmtShort(Math.abs(Math.round(trend.perTick * 10) / 10))}`, fmt(trend.ticks))}
        </p>
      )}
    </Panel>
  );
}

/** Zeilen je Spalte, wenn die Einrichtungen auf breiten Bildschirmen zweispaltig stehen */
const buildingRows = Math.ceil(BUILDING_IDS.length / 2);

export function Overview({ game, navigate }: { game: GameApi; navigate: Navigate }) {
  const i18n = useI18n();
  const { m, fmt, fmtShort, fmtPct } = i18n;
  const t = m.overview;
  const { view } = game;
  const e = view.self;
  // Für den Auftrag zählen die letzten Ereignisse in der Standardeinstellung, unabhängig vom Filter des Panels
  const recent = getRecentEvents(view.events, getOverviewPanelOptions(null, 'recent'));
  const delta = getResourceDeltaPerTick(e);
  const shipProduction = getShipProduction(e);
  const perTick = (v: number) => (v < 0 ? m.common.perTickLoss : m.common.perTick)(fmtShort(Math.abs(v)));
  const [savedLayout, saveLayout, flushLayout] = useOverviewLayout(game);
  const [editing, setEditing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState<OverviewPanelId | null>(null);
  /** Ohne eigene Anordnung gilt die Standardanordnung, die gerade zu sehen ist */
  const currentLayout = () => savedLayout ?? defaultOverviewLayout(window.matchMedia(WIDE_QUERY).matches);
  const startEditing = () => {
    if (!savedLayout) saveLayout(currentLayout());
    setEditing(true);
  };
  const opt = <P extends ConfigurableOverviewPanel>(id: P) => getOverviewPanelOptions(savedLayout, id);
  const options = {
    recent: opt('recent'),
    queue: opt('queue'),
    idle: opt('idle'),
    empire: opt('empire'),
    fleets: opt('fleets'),
    history: opt('history'),
    threats: opt('threats'),
    forecast: opt('forecast'),
    ranking: opt('ranking'),
    market: opt('market'),
    quest: opt('quest'),
    notes: opt('notes'),
  };
  const setOption = (id: ConfigurableOverviewPanel, key: string, value: OverviewOptionValue) => saveLayout(setOverviewPanelOption(currentLayout(), id, key, value));
  const sections = options.empire.sections;
  // „Neu“ unter „Letzte Ereignisse“: seit dem letzten Besuch der Kommandozentrale (UI-Zustand im Browser)
  const [seenTick] = useState(() => loadSeenTick(browserStorage(), view.playerId, view.tick));
  useEffect(() => saveSeenTick(browserStorage(), view.playerId, view.tick), [view.playerId, view.tick]);

  const panels: Record<OverviewPanelId, ReactNode> = {
    empire: (
      <Panel className="empire-panel" title={`${e.name} · ${m.races[e.race].name}`} aside={options.empire.emblem ? <Emblem emblem={e.emblem} size={40} label={m.emblem.title} /> : undefined}>
        {/* Drei Gruppen als eigene Tabellen: die breite „/ Tick“-Spalte der Ressourcen bestimmt nicht die Breite der Gebäudenamen.
            Auf breiten Bildschirmen (0.90.4) stehen Ressourcen und Gebiet in der ersten Spalte, die Einrichtungen auf zwei Spalten verteilt. */}
        <div className="empire-cols">
        {(sections.includes('resources') || sections.includes('territory')) && (
        <div className="empire-col">
        {sections.includes('resources') && (
        <>
        <h3 className="kv-group">{t.groups.resources}</h3>
        <table className="kv empire-kv" aria-label={t.groups.resources}>
          <tbody>
            <tr><th><IconText name="credits">{m.common.credits}</IconText></th><td><Num value={e.resources.credits} /></td>{options.empire.production && <td className="dim">{perTick(delta.credits)}</td>}</tr>
            <tr><th><IconText name="titanium">{m.common.titanium}</IconText></th><td><Num value={e.resources.titanium} /></td>{options.empire.production && <td className="dim">{perTick(delta.titanium)}</td>}</tr>
            {(e.resources.nexium > 0 || e.buildings.refinery > 0 || shipProduction.nexium > 0) && (
              <tr><th><IconText name="nexium">{m.common.nexium}</IconText></th><td><Num value={e.resources.nexium} /></td>{options.empire.production && <td className="dim">{perTick(delta.nexium)}</td>}</tr>
            )}
          </tbody>
        </table>
        {options.empire.production && (shipProduction.titanium > 0 || shipProduction.nexium > 0) && (
          <p className="dim small" data-testid="ship-production">{t.shipProduction(fmt(shipProduction.titanium), fmt(shipProduction.nexium))}</p>
        )}
        </>
        )}
        {sections.includes('territory') && (
        <>
        <h3 className="kv-group">{t.groups.territory}</h3>
        <table className="kv empire-kv" aria-label={t.groups.territory}>
          <tbody>
            <tr><th><IconText name="quadrants">{m.status.quadrants}</IconText></th><td>{fmt(e.quadrants)}<InProgress count={options.empire.inProgress ? getPendingQuadrants(e) : 0} /></td><td className="dim">{m.status.free(fmt(getFreeQuadrants(e)))}</td></tr>
          </tbody>
        </table>
        </>
        )}
        </div>
        )}
        {sections.includes('buildings') && (
        <div className="empire-col buildings">
        <h3 className="kv-group">{t.groups.buildings}</h3>
        <table className="kv empire-kv empire-buildings" aria-label={t.groups.buildings}>
          <tbody style={{ '--rows': buildingRows } as CSSProperties}>
            {BUILDING_IDS.map((b, i) => (
              <tr key={b} className={i >= buildingRows ? 'second' : undefined}><th><IconText name={b}>{m.buildings[b]}</IconText></th><td>{fmt(e.buildings[b])}<InProgress count={options.empire.inProgress ? getBuildingsInProgress(e, b) : 0} /></td>{options.empire.shares && <td className="dim"><BuildingShare empire={e} building={b} /></td>}</tr>
            ))}
          </tbody>
        </table>
        </div>
        )}
        </div>
        {sections.length === 0 && <p className="dim">{t.settings.noneSelected}</p>}
      </Panel>
    ),
    quest: <QuestPanel empire={e} recent={recent} options={options.quest} navigate={navigate} />,
    idle: <IdlePanel empire={e} options={options.idle} navigate={navigate} />,
    queue: <QueueOverviewPanel game={game} options={options.queue} />,
    fleets: (
      <Panel title={t.fleets}>
        <div className="fleets-cols">
        <div className="fleets-moving">
        <FleetMovements game={game} fleets={filterFleets(e.fleets, options.fleets)} />
        </div>
        {options.fleets.home && (
        <div className="fleets-home">
        <p className="dim">{t.home}</p>
        <ul className="list" data-testid="home-ships">
          {SHIP_KINDS.filter((kind) => options.fleets.homeKinds.includes(kind)).map((kind) => (
            <li key={kind}>
              <span className="dim">{m.common.shipKinds[kind]}:</span> {shipList(i18n, e.ships, kind)}
            </li>
          ))}
        </ul>
        </div>
        )}
        </div>
      </Panel>
    ),
    recent: <RecentPanel game={game} options={options.recent} seenTick={seenTick} />,
    history: <HistoryPanel empire={e} tick={view.tick} options={options.history} onMetric={(metric) => setOption('history', 'metric', metric)} />,
    threats: <ThreatsPanel view={view} options={options.threats} navigate={navigate} />,
    forecast: <ForecastPanel empire={e} options={options.forecast} />,
    ranking: <RankingPanel view={view} options={options.ranking} navigate={navigate} />,
    market: <MarketPanel view={view} options={options.market} navigate={navigate} />,
    notes: <NotesPanel game={game} options={options.notes} />,
  };
  // Per Einstellung ausgeblendete Panels bleiben beim Anordnen und bei offenen Einstellungen sichtbar, sonst käme man nicht mehr ans Zahnrad (Phase 155)
  const autoHidden: Partial<Record<OverviewPanelId, boolean>> = {
    idle: options.idle.hideWhenEmpty && getVisibleIdleWarnings(e, options.idle).length === 0,
    threats: options.threats.onlyWhenThreatened && !isThreatened(getThreatOverview(view, options.threats)),
  };
  const visible: Record<OverviewPanelId, boolean> = {
    empire: true,
    quest: questPanelVisible(e, recent),
    idle: true,
    queue: true,
    fleets: true,
    recent: true,
    history: e.history.length > 0,
    threats: true,
    forecast: true,
    ranking: true,
    market: true,
    notes: true,
  };

  const layout = savedLayout ?? defaultOverviewLayout(false);

  return (
    <>
      <OverviewToolbar editing={editing} onEdit={startEditing} onDone={() => {
          flushLayout();
          setEditing(false);
        }} onReset={() => saveLayout(defaultOverviewLayout(window.matchMedia(WIDE_QUERY).matches))} />
      {!editing && <LateJoinHint game={game} navigate={navigate} />}
      {/* Ohne eigene Anordnung: Imperium zuerst (User, 0.74.3), auf breiten Bildschirmen der Auftrag ganz oben (User, 0.90.4, per CSS-order) */}
      <div className={['grid two overview', savedLayout ? 'custom-layout' : undefined, editing ? 'editing' : undefined].filter(Boolean).join(' ')}>
        {layout.map(({ id, span, rows = 1, hidden, collapsed }, index) => {
          const open = settingsOpen === id;
          if ((hidden || !visible[id] || (autoHidden[id] && !open)) && !editing) return null;
          const name = t.layout.panels[id];
          // Nur ein offenes Panel nutzt mehrere Zeilen; eingeklappt oder als Platzhalter belegt es eine
          const rowClass = rows > 1 && !hidden && !collapsed && visible[id] ? `rows-${rows}` : undefined;
          const chrome = {
            collapsed: collapsed === true,
            onToggle: () => saveLayout(setOverviewCollapsed(currentLayout(), id, !collapsed)),
            toggleLabel: collapsed ? t.settings.expand(name) : t.settings.collapse(name),
            tools: isConfigurablePanel(id) ? <SettingsButton panel={name} open={open} onClick={() => setSettingsOpen(open ? null : id)} /> : undefined,
            extra:
              open && isConfigurablePanel(id) ? (
                <PanelSettings id={id} layout={currentLayout()} online={game.online !== undefined && game.online !== null} onChange={saveLayout} onClose={() => {
                    flushLayout();
                    setSettingsOpen(null);
                  }} />
              ) : undefined,
          };
          return (
            <div key={id} className={['overview-slot', `span-${span}`, rowClass, hidden ? 'user-hidden' : undefined].filter(Boolean).join(' ')} data-panel={id}>
              {editing && <SlotControls layout={layout} id={id} span={span} rows={rows} hidden={hidden === true} index={index} onChange={saveLayout} />}
              {editing && !hidden && autoHidden[id] && <p className="dim small overview-auto-hidden">{t.layout.autoHidden}</p>}
              {hidden ? (
                <p className="dim overview-hidden">{t.layout.userHidden}</p>
              ) : visible[id] ? (
                <PanelChrome.Provider value={chrome}>{panels[id]}</PanelChrome.Provider>
              ) : (
                <p className="dim overview-hidden">{t.layout.hidden}</p>
              )}
            </div>
          );
        })}
      </div>
      {!editing && layout.every((p) => p.hidden) && <p className="dim overview-hidden">{t.layout.allHidden}</p>}
    </>
  );
}

/** Ab dieser Breite steht die Kommandozentrale dreispaltig (wie in styles.css). */
const WIDE_QUERY = '(min-width: 1100px)';

/** „Anordnen“ bzw. im Bearbeiten-Modus Hinweis, „Standard“ und „Fertig“. */
function OverviewToolbar({ editing, onEdit, onDone, onReset }: { editing: boolean; onEdit: () => void; onDone: () => void; onReset: () => void }) {
  const { m } = useI18n();
  const t = m.overview.layout;
  return (
    <div className={editing ? 'overview-toolbar editing' : 'overview-toolbar'}>
      {editing ? (
        <>
          <p className="dim small">{t.hint}</p>
          <span className="overview-toolbar-actions">
            <button type="button" onClick={onReset}>{t.reset}</button>
            <button type="button" className="primary" onClick={onDone}>{t.done}</button>
          </span>
        </>
      ) : (
        <button type="button" className="overview-edit" title={t.editTitle} onClick={onEdit}>
          {t.edit}
        </button>
      )}
    </div>
  );
}

/** Steuerung eines Panels im Bearbeiten-Modus: anzeigen, Breite in Spalten, Höhe in Zeilen (nur im dreispaltigen Raster, per CSS) und Reihenfolge (▲/▼). */
function SlotControls({ layout, id, span, rows, hidden, index, onChange }: { layout: OverviewLayout; id: OverviewPanelId; span: number; rows: number; hidden: boolean; index: number; onChange: (next: OverviewLayout) => void }) {
  const { m, fmt } = useI18n();
  const t = m.overview.layout;
  const name = t.panels[id];
  return (
    <div className="overview-slot-controls" role="group" aria-label={t.controlsLabel(name)}>
      <strong>{name}</strong>
      <span className="filters" role="group" aria-label={t.spanLabel}>
        <span className="dim small">{t.spanLabel}</span>
        {OVERVIEW_SPANS.map((n) => (
          <button key={n} type="button" className={n === span ? 'active' : undefined} aria-pressed={n === span} aria-label={t.span(fmt(n))} title={t.span(fmt(n))} onClick={() => onChange(setOverviewSpan(layout, id, n))}>
            {fmt(n)}
          </button>
        ))}
      </span>
      <span className="filters overview-rows" role="group" aria-label={t.rowsLabel}>
        <span className="dim small">{t.rowsLabel}</span>
        {OVERVIEW_ROWS.map((n) => (
          <button key={n} type="button" className={n === rows ? 'active' : undefined} aria-pressed={n === rows} aria-label={t.rows(fmt(n))} title={t.rows(fmt(n))} onClick={() => onChange(setOverviewRows(layout, id, n))}>
            {fmt(n)}
          </button>
        ))}
      </span>
      <span className="filters">
        <button type="button" className={hidden ? undefined : 'active'} aria-pressed={!hidden} aria-label={t.show(name)} title={t.show(name)} onClick={() => onChange(setOverviewHidden(layout, id, !hidden))}>
          {t.showShort}
        </button>
        <button type="button" className="icon" aria-label={t.up(name)} title={t.up(name)} disabled={index === 0} onClick={() => onChange(moveOverviewPanel(layout, id, -1))}>
          ▲
        </button>
        <button type="button" className="icon" aria-label={t.down(name)} title={t.down(name)} disabled={index === layout.length - 1} onClick={() => onChange(moveOverviewPanel(layout, id, 1))}>
          ▼
        </button>
      </span>
    </div>
  );
}

/** „+ n im Bau“ hinter einer Anzahl im Panel „Imperium“ (0.97.1); ohne laufende Aufträge nichts. */
function InProgress({ count }: { count: number }) {
  const { m, fmt } = useI18n();
  if (count <= 0) return null;
  return <> <span className="under-construction">{m.overview.inProgress(fmt(count))}</span></>;
}
