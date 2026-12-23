import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  getMissingRequirements,
  getResearchCostBreakdown,
  getResearchCost,
  getResearchNexiumCost,
  getResearchDuration,
  getResearchSlots,
  getMasterLevel,
  getUsedResearchSlots,
  hasFreeResearchSlot,
  hasMasterLevels,
  isResearchMaxed,
  RESEARCH,
  RESEARCH_IDS,
  RESEARCH_MASTER,
  type Empire,
  type RaceId,
  type ResearchId,
  type ResearchTier,
} from '@quadrant-reign/game-core';
import { InProgress, workSummary } from '../components/InProgress';
import { QueuePanel } from '../components/QueuePanel';
import { ActionButton, ConfirmAction, Cost, Panel, ValueTip } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { browserStorage } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { I18n } from '../i18n/i18n';
import { raceSpecialShip, researchLevelText } from '../game/text';
import { ResearchArt } from '../components/ResearchArt';
import { useIllustrations } from '../useSettings';
import { edgePath, TREE_TIERS, treeColumns, treeEdges } from './researchTree';

/** Prozentwerte als Prozent, absolute Werte (Ticks, Kapazität) als Zahl. */
const ABSOLUTE_EFFECT: ReadonlySet<ResearchId> = new Set([
  'modularShipyards',
  'extendedCapacity',
  'dockExtension',
  'hyperdrive',
  'settlementLogistics',
  'rapidDeployment',
  'operationsReserve',
  'pioneerProgram',
  'planetaryBulwarks',
]);

const TIERS = TREE_TIERS;
const COLUMNS = treeColumns();
const EDGES = treeEdges();

/** Eine Forschung je Ebene, um die (rassenabhängige) Dauer der Ebene anzuzeigen. */
const TIER_SAMPLE = Object.fromEntries(TIERS.map((tier) => [tier, RESEARCH_IDS.find((id) => RESEARCH[id].tier === tier)!])) as Record<
  ResearchTier,
  ResearchId
>;

type ViewMode = 'table' | 'tree';
const VIEW_MODES: readonly ViewMode[] = ['table', 'tree'];
/** Gewählte Ansicht der Forschung, je Browser gemerkt. */
export const RESEARCH_VIEW_KEY = 'quadrant-reign.research-view';

function loadViewMode(): ViewMode {
  try {
    return browserStorage()?.getItem(RESEARCH_VIEW_KEY) === 'tree' ? 'tree' : 'table';
  } catch {
    return 'table';
  }
}

function saveViewMode(mode: ViewMode): void {
  try {
    browserStorage()?.setItem(RESEARCH_VIEW_KEY, mode);
  } catch {
    // Speicher gesperrt: die Wahl gilt dann nur bis zum Neuladen
  }
}

function effectText(i18n: I18n, id: ResearchId, race: RaceId): string {
  const { m, fmtDecimal, fmtPct } = i18n;
  // Sonderprojekte nennen das Spezialschiff der eigenen Rasse mit seiner Fähigkeit (Phase 102)
  const special = id === 'specialProjects' ? raceSpecialShip(i18n, race) : null;
  if (special) return m.raceGuide.unlocksSpecialShip(special.name, special.ability);
  return m.research[id].effect(effectValue(i18n, id, RESEARCH[id].effectPerLevel));
}

function effectValue({ fmtDecimal, fmtPct, fmtPctExact }: I18n, id: ResearchId, v: number, exact = false): string {
  return ABSOLUTE_EFFECT.has(id) ? fmtDecimal(v) : exact ? fmtPctExact(v) : fmtPct(v);
}

/** Wirkung je Meisterstufe (Phase 145), sobald die Forschung auf Höchststufe steht; sonst null. */
function masterEffectText(i18n: I18n, id: ResearchId, e: Empire): string | null {
  const master = RESEARCH_MASTER[id];
  if (!master || e.research[id] < RESEARCH[id].maxLevel) return null;
  const t = i18n.m.researchView;
  const effect = i18n.m.research[id].effect(effectValue(i18n, id, master.effect, true));
  return master.maxTotal === undefined ? t.masterEffect(effect) : t.masterEffectCapped(effect, effectValue(i18n, id, master.maxTotal));
}

/** Stufe „7 / 10“, mit Meisterstufen „10 / 10 + M2“. */
function levelText({ m, fmt }: I18n, e: Empire, id: ResearchId): string {
  const max = RESEARCH[id].maxLevel;
  const master = getMasterLevel(e, id);
  return master > 0 ? m.researchView.levelMaster(fmt(max), fmt(max), fmt(master)) : m.researchView.levelOf(fmt(e.research[id]), fmt(max));
}

function ResearchTableHead() {
  const t = useI18n().m.researchView;
  return (
    <thead>
      <tr>
        <th>{t.technology}</th>
        <th>{t.effect}</th>
        <th className="num">{t.level}</th>
        <th>{t.cost}</th>
        <th>{t.requires}</th>
        <th />
      </tr>
    </thead>
  );
}

/** Belegte und mögliche Plätze einer Ebene (Phase 59); null bei Ebenen ohne Plätze. */
function SlotInfo({ game, tier }: { game: GameApi; tier: ResearchTier }) {
  const { m, fmt } = useI18n();
  const slots = getResearchSlots(tier);
  if (slots === null) return null;
  const used = getUsedResearchSlots(game.view.self, tier);
  return (
    <span className={used >= slots ? 'research-slots full' : 'research-slots'} data-tier={tier}>
      {m.researchView.slots(fmt(used), fmt(slots))}
    </span>
  );
}

/** Rückfrage vor dem Aufgeben: endgültig und ohne Erstattung. */
function AbandonConfirm({ game, id, onClose }: { game: GameApi; id: ResearchId; onClose: () => void }) {
  const { m, fmt } = useI18n();
  const t = m.researchView;
  const { playerId, self: e } = game.view;
  return (
    <ConfirmAction
      inline
      game={game}
      action={{ type: 'ABANDON_RESEARCH', empireId: playerId, research: id }}
      message={t.abandonConfirm(m.research[id].name, fmt(e.research[id]))}
      confirmLabel={t.abandonFinal}
      cancelLabel={t.cancel}
      onClose={onClose}
    />
  );
}

/** Kosten der nächsten Stufe mit Tooltip (0.90.0): Grundkosten der Ebene, Verteuerung je Stufe, Rasse, Nexium und Dauer. */
function ResearchCost({ empire, id }: { empire: Empire; id: ResearchId }) {
  const { m, fmt, fmtDecimal, fmtPct, fmtSignedPct } = useI18n();
  const t = m.researchView.costTip;
  const b = getResearchCostBreakdown(empire, id);
  const ticks = (v: number) => m.common.ticksShort(fmt(v));
  const nx = b.nexium;
  const cost = { credits: b.credits, titanium: 0, nexium: nx?.value ?? 0 };
  // Kosten mit Einheit für das Label; die Icons im Knopf sind für Vorlesehilfen stumm
  const costLabel = [
    (cost.credits > 0 || cost.nexium <= 0) && `${fmt(cost.credits)} ${m.common.creditsShort}`,
    cost.nexium > 0 && `${fmt(cost.nexium)} ${m.common.nexiumShort}`,
  ].filter((x): x is string => typeof x === 'string').join(' / ');
  const durationLine = t.duration(ticks(b.duration.base), ticks(b.duration.value), b.duration.race !== 0 ? t.race(fmtSignedPct(b.duration.race)) : '');
  // Meisterstufe (Phase 145): nur Nexium
  const masterLines = b.master && [
    t.master(fmt(b.master.level), fmt(nx?.value ?? 0), fmt(b.master.base), fmtDecimal(b.master.growth)),
    b.race !== 0 && t.race(fmtSignedPct(b.race)),
    durationLine,
  ];
  const lines = (masterLines || [
    t.base(fmt(b.tier), fmt(b.tierCost)),
    b.level > 0 && t.growth(fmt(b.level), fmtSignedPct(b.growth), fmtPct(b.growthPerLevel)),
    b.race !== 0 && t.race(fmtSignedPct(b.race)),
    t.credits(fmt(b.level + 1), fmt(b.credits)),
    nx && (nx.value > 0 ? t.nexium(fmt(nx.value), fmt(nx.fromLevel), fmt(nx.perLevel)) : t.nexiumLater(fmt(nx.fromLevel))),
    durationLine,
  ]).filter((x): x is string => typeof x === 'string');
  return (
    <ValueTip
      label={t.label(m.research[id].name, costLabel)}
      marked={b.race !== 0 || b.duration.race !== 0}
      tip={lines.map((line) => (
        <span key={line} className="line">{line}</span>
      ))}
    >
      <Cost cost={cost} available={empire.resources} textOnly />
    </ValueTip>
  );
}

function ResearchRow({ game, id }: { game: GameApi; id: ResearchId }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.researchView;
  const { playerId, self: e } = game.view;
  const def = RESEARCH[id];
  const missing = getMissingRequirements(e, id);
  const illustrations = useIllustrations();
  const [confirming, setConfirming] = useState(false);
  const canAbandon = getResearchSlots(def.tier) !== null && e.research[id] > 0;
  const className =
    e.activeResearch?.research === id ? 'highlight' : missing.length > 0 || !hasFreeResearchSlot(e, id) ? 'locked' : undefined;
  return (
    <tr className={className}>
      <td>
        {illustrations ? (
          <div className="art-cell">
            <ResearchArt research={id} />
            <span>{m.research[id].name}</span>
          </div>
        ) : (
          m.research[id].name
        )}
      </td>
      <td className="dim" data-label={t.effect}>
        {effectText(i18n, id, e.race)}
        {masterEffectText(i18n, id, e) && <span className="research-master-effect">{masterEffectText(i18n, id, e)}</span>}
      </td>
      <td className="num research-level" data-label={t.level}>{levelText(i18n, e, id)}</td>
      <td data-label={t.cost}>
        {isResearchMaxed(e, id) ? (
          <span className="dim">{t.maxed}</span>
        ) : (
          <ResearchCost empire={e} id={id} />
        )}
      </td>
      <td data-label={t.requires}>
        {def.requires.length === 0
          ? '–'
          : def.requires.map((r, i) => (
              <span key={r.research} className={missing.includes(r) ? 'bad' : 'dim'}>
                {i > 0 && ', '}
                {t.requirement(m.research[r.research].name, fmt(r.level))}
              </span>
            ))}
      </td>
      <td className="actions">
        {confirming ? (
          <AbandonConfirm game={game} id={id} onClose={() => setConfirming(false)} />
        ) : (
          <>
            <ActionButton game={game} action={{ type: 'START_RESEARCH', empireId: playerId, research: id }}>
              {t.start}
            </ActionButton>
            <ActionButton game={game} action={{ type: 'QUEUE_ADD', empireId: playerId, order: { kind: 'research', research: id } }}>
              {m.queue.add}
            </ActionButton>
            {canAbandon && (
              <button
                type="button"
                disabled={!game.check({ type: 'ABANDON_RESEARCH', empireId: playerId, research: id }).ok}
                onClick={() => setConfirming(true)}
              >
                {t.abandon}
              </button>
            )}
          </>
        )}
      </td>
    </tr>
  );
}

/**
 * Ebene, die der Umschalter auf dem Smartphone zuerst zeigt: die der laufenden Forschung,
 * sonst die höchste Ebene mit etwas Erforschbarem (Voraussetzungen erfüllt, nicht ausgebaut), sonst Ebene 1.
 */
function initialTier(e: Empire): ResearchTier {
  if (e.activeResearch) return RESEARCH[e.activeResearch.research].tier;
  const open = RESEARCH_IDS.filter((id) => !isResearchMaxed(e, id) && getMissingRequirements(e, id).length === 0);
  return [...TIERS].reverse().find((tier) => open.some((id) => RESEARCH[id].tier === tier)) ?? TIERS[0]!;
}

function ResearchTables({ game }: { game: GameApi }) {
  const { m, fmt } = useI18n();
  const t = m.researchView;
  const e = game.view.self;
  // Auf dem Smartphone nur eine Ebene zeigen (per CSS, `mobile-hidden`); am Desktop bleiben alle sichtbar
  const [shown, setShown] = useState<ResearchTier>(() => initialTier(e));
  return (
    <>
      <div className="filters mobile-switch" role="group" aria-label={t.tierLabel}>
        {TIERS.map((tier) => (
          <button key={tier} type="button" className={tier === shown ? 'active' : undefined} aria-pressed={tier === shown} onClick={() => setShown(tier)}>
            {t.tier(fmt(tier))}
          </button>
        ))}
      </div>
      {TIERS.map((tier) => (
        <Panel
          key={tier}
          className={tier === shown ? undefined : 'mobile-hidden'}
          help={tier === 1 ? 'research' : undefined}
          title={t.tier(fmt(tier))}
          aside={
            <span className="dim">
              <SlotInfo game={game} tier={tier} /> {t.tierInfo(fmt(getResearchDuration(e, TIER_SAMPLE[tier])))}
            </span>
          }
        >
          {getResearchSlots(tier) !== null && <p className="dim small">{t.slotsNote(fmt(getResearchSlots(tier)!))}</p>}
          {tier === MASTER_TIER && <p className="dim small research-master-note">{t.masterNote(masterExcluded(m))}</p>}
          <table className="data">
            <ResearchTableHead />
            <tbody>
              {RESEARCH_IDS.filter((id) => RESEARCH[id].tier === tier).map((id) => (
                <ResearchRow key={id} game={game} id={id} />
              ))}
            </tbody>
          </table>
        </Panel>
      ))}
    </>
  );
}

/** Ebene mit Meisterstufen (Phase 145) und die Forschungen dort ohne Meisterstufen */
const MASTER_TIER = RESEARCH[RESEARCH_IDS.find((id) => hasMasterLevels(id))!].tier;
function masterExcluded(m: I18n['m']): string {
  return RESEARCH_IDS.filter((id) => RESEARCH[id].tier === MASTER_TIER && !hasMasterLevels(id))
    .map((id) => m.research[id].name)
    .join(', ');
}

type NodeState = 'running' | 'maxed' | 'locked' | 'full' | 'open';

/**
 * Fehlende Voraussetzungen der gewählten Forschung samt denen ihrer Vorstufen (0.105.0): Knoten und Linien (from>to),
 * die im Baum hervorgehoben werden.
 */
function blockingRequirements(id: ResearchId, missing: ReadonlyMap<ResearchId, readonly { research: ResearchId }[]>) {
  const nodes = new Set<ResearchId>();
  const edges = new Set<string>();
  const visit = (to: ResearchId) => {
    for (const r of missing.get(to) ?? []) {
      edges.add(`${r.research}>${to}`);
      if (nodes.has(r.research)) continue;
      nodes.add(r.research);
      visit(r.research);
    }
  };
  visit(id);
  return { nodes, edges };
}

/** Baumansicht: Spalten je Ebene, Linien von der Voraussetzung zur Forschung; gestrichelt, solange sie nicht erfüllt ist. */
function ResearchTree({ game }: { game: GameApi }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.researchView;
  const e = game.view.self;
  const [selected, setSelected] = useState<ResearchId>(() => e.activeResearch?.research ?? COLUMNS[0]![0]!);
  const box = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<ResearchId, HTMLButtonElement>());
  const [paths, setPaths] = useState<Readonly<Record<string, string>>>({});

  // Linien an den gemessenen Knoten ausrichten (Spaltenbreite und Zeilenumbrüche hängen von Bildschirm und Sprache ab)
  const measure = useCallback(() => {
    const root = box.current;
    if (!root) return;
    const origin = root.getBoundingClientRect();
    const next: Record<string, string> = {};
    for (const edge of EDGES) {
      const from = nodes.current.get(edge.from);
      const to = nodes.current.get(edge.to);
      if (from && to) next[edge.key] = edgePath(from.getBoundingClientRect(), to.getBoundingClientRect(), origin);
    }
    setPaths((prev) => (EDGES.every((edge) => prev[edge.key] === next[edge.key]) ? prev : next));
  }, []);
  useLayoutEffect(measure);
  useEffect(() => {
    const root = box.current;
    if (!root || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [measure]);

  const illustrations = useIllustrations();
  const missing = new Map(RESEARCH_IDS.map((id) => [id, getMissingRequirements(e, id)]));
  const blocking = blockingRequirements(selected, missing);
  const stateOf = (id: ResearchId): NodeState =>
    e.activeResearch?.research === id
      ? 'running'
      : isResearchMaxed(e, id)
        ? 'maxed'
        : missing.get(id)!.length > 0
          ? 'locked'
          : !hasFreeResearchSlot(e, id)
            ? 'full'
            : 'open';

  return (
    <Panel help="research" title={t.treeTitle}>
      <div className="research-tree" ref={box} role="group" aria-label={t.treeTitle} style={{ gridTemplateColumns: `repeat(${TIERS.length}, minmax(0, 1fr))` }}>
        <svg className="research-tree-lines" aria-hidden="true" focusable="false">
          {EDGES.map((edge) => {
            const d = paths[edge.key];
            if (!d) return null;
            const met = !missing.get(edge.to)!.some((r) => r.research === edge.from);
            const cls = met ? 'research-edge met' : blocking.edges.has(`${edge.from}>${edge.to}`) ? 'research-edge missing' : 'research-edge';
            return <path key={edge.key} d={d} data-edge={edge.key} className={cls} />;
          })}
        </svg>
        {COLUMNS.map((ids, i) => (
          <div key={TIERS[i]} className="research-tree-col">
            <h3>{t.tier(fmt(TIERS[i]!))}</h3>
            <p className="research-tree-slots dim small">
              <SlotInfo game={game} tier={TIERS[i]!} />
            </p>
            <div className="research-tree-nodes">
              {ids.map((id) => {
                const state = stateOf(id);
                return (
                  <button
                    key={id}
                    type="button"
                    ref={(el) => {
                      if (el) nodes.current.set(id, el);
                      else nodes.current.delete(id);
                    }}
                    className={`research-node ${state === 'full' ? 'locked full' : state}${blocking.nodes.has(id) ? ' missing' : ''}${illustrations ? ' with-art' : ''}`}
                    data-research={id}
                    aria-pressed={selected === id}
                    title={[effectText(i18n, id, e.race), masterEffectText(i18n, id, e), t.state[state]].filter(Boolean).join('\n')}
                    onClick={() => setSelected(id)}
                  >
                    {illustrations && <ResearchArt research={id} />}
                    <span className="research-node-name">{m.research[id].name}</span>
                    <span className="research-node-meta">
                      <span className="research-node-level">{levelText(i18n, e, id)}</span>
                      <span className="research-node-cost">
                        {state === 'maxed' ? t.maxed : <Cost cost={{ credits: getResearchCost(e, id), titanium: 0, nexium: getResearchNexiumCost(e, id) }} available={e.resources} />}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="dim small">
        {t.treeHint} {t.treeMissingHint}
      </p>
      <table className="data research-selected">
        <ResearchTableHead />
        <tbody>
          <ResearchRow game={game} id={selected} />
        </tbody>
      </table>
    </Panel>
  );
}

export function Research({ game }: { game: GameApi }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.researchView;
  const e = game.view.self;
  const active = e.activeResearch;
  const [mode, setMode] = useState<ViewMode>(loadViewMode);
  const choose = (next: ViewMode) => {
    setMode(next);
    saveViewMode(next);
  };

  return (
    <div className="grid">
      <Panel
        title={m.app.tabs.research}
        collapseId="in-progress-research"
        summary={workSummary(i18n, active ? [active] : [])}
        aside={
          <span className="filters" role="group" aria-label={t.viewLabel}>
            {VIEW_MODES.map((id) => (
              <button key={id} type="button" className={id === mode ? 'active' : undefined} aria-pressed={id === mode} onClick={() => choose(id)}>
                {id === 'table' ? t.viewTable : t.viewTree}
              </button>
            ))}
          </span>
        }
      >
        <InProgress
          game={game}
          items={
            active
              ? [
                  {
                    key: active.research,
                    label: researchLevelText(i18n, active.research, e.research[active.research] + 1),
                    ticksLeft: active.ticksLeft,
                    totalTicks: getResearchDuration(e, active.research),
                    cancel: { order: { kind: 'research' as const, research: active.research }, index: 0 },
                  },
                ]
              : []
          }
          empty={t.idle}
        />
        <p className="dim small">{t.note}</p>
      </Panel>
      <QueuePanel game={game} kind="research" />
      {mode === 'tree' ? <ResearchTree game={game} /> : <ResearchTables game={game} />}
    </div>
  );
}
