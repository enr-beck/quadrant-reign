import { useState } from 'react';
import {
  BUILDING_IDS,
  getAnnexBreakdown,
  getAnnexTicks,
  getBuildingCost,
  getBuildingTicks,
  getRefineryCapacity,
  getResourcesAfterProduction,
  getBunkerProtection,
  getConstructionHallDiscount,
  getHangarShelter,
  getNaniteFactoryDiscount,
  getNaniteFactoryTicks,
  getFreeQuadrants,
  getDockShipCapacity,
  getPioneerQuadrantsPerTick,
  getTicksToNextPioneerQuadrant,
  getScoutStationBonus,
  getIntelligenceCenterBonus,
  MINE_TITANIUM_PER_TICK,
  REFINERY_CREDITS_PER_TICK,
  REFINERY_NEXIUM_PER_TICK,
  REFINERY_TITANIUM_PER_TICK,
  SPACEPORT_CREDITS_PER_TICK,
  type BuildingId,
  type Empire,
} from '@quadrant-reign/game-core';
import { InProgress, workSummary } from '../components/InProgress';
import { QueuePanel } from '../components/QueuePanel';
import { TickEta } from '../components/TickEta';
import { IconText } from '../components/Icon';
import { BuildingArt } from '../components/BuildingArt';
import { BuildingShare } from '../components/BuildingShare';
import { ActionButton, CountInput, Cost, Panel, ValueTip } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';
import type { I18n } from '../i18n/i18n';
import { useIllustrations } from '../useSettings';

/** Wirkungsbeschreibung je Einrichtung (Werte aus game-core, nur Darstellung). */
function effectText({ m, fmt, fmtSignedPct }: I18n, id: BuildingId, e: Empire): string {
  const t = m.quadrants.effects;
  switch (id) {
    case 'spaceport':
      return t.spaceport(fmt(SPACEPORT_CREDITS_PER_TICK));
    case 'titaniumMine':
      return t.titaniumMine(fmt(MINE_TITANIUM_PER_TICK));
    case 'dock':
      return t.dock(fmt(getDockShipCapacity(e)));
    case 'scoutStation':
      return t.scoutStation(fmtSignedPct(getScoutStationBonus(e)));
    case 'constructionHall':
      return t.constructionHall(fmtSignedPct(-getConstructionHallDiscount(e)));
    case 'naniteFactory':
      return t.naniteFactory(fmtSignedPct(-getNaniteFactoryDiscount(e)), fmt(getNaniteFactoryTicks(e)));
    case 'resourceBunker': {
      const p = getBunkerProtection(e);
      return t.resourceBunker(fmt(p.credits), fmt(p.titanium), fmt(p.nexium));
    }
    case 'undergroundHangar':
      return t.undergroundHangar(fmt(getHangarShelter(e)));
    case 'intelligenceCenter':
      return t.intelligenceCenter(fmtSignedPct(getIntelligenceCenterBonus(e)));
    case 'refinery':
      return t.refinery(fmt(REFINERY_TITANIUM_PER_TICK), fmt(REFINERY_CREDITS_PER_TICK), fmt(REFINERY_NEXIUM_PER_TICK));
  }
}

/** Preis der Annexion mit Tooltip (0.90.0): Grundpreis, Aufschlag je Quadrant, Rabatte und Dauer aus game-core. */
function AnnexCost({ empire, count }: { empire: Empire; count: number }) {
  const { m, fmt, fmtSignedPct } = useI18n();
  const t = m.quadrants.annexTip;
  const b = getAnnexBreakdown(empire, count);
  const ticks = (v: number) => m.common.ticksShort(fmt(v));
  const signedTicks = (v: number) => `${v > 0 ? '+' : '−'}${ticks(Math.abs(v))}`;
  const bt = b.ticks;
  const tickParts = [
    bt.race !== 0 && t.race(signedTicks(bt.race)),
    bt.research !== 0 && `${m.research.settlementLogistics.name} ${signedTicks(bt.research)}`,
    bt.base + bt.race + bt.research < bt.min && t.min(ticks(bt.min)),
  ].filter((x): x is string => typeof x === 'string');
  const lines = [
    t.base(fmt(b.quadrants + 1), fmt(b.baseCost), fmt(b.perQuadrant), fmt(b.quadrants), fmt(b.base)),
    b.race !== 0 && t.race(fmtSignedPct(b.race)),
    b.research.level > 0 && t.research(m.research.colonialAdministration.name, fmt(b.research.level), fmtSignedPct(-b.research.discount)),
    t.next(fmt(b.next)),
    b.count > 1 && t.total(fmt(b.count), fmt(b.total), fmt(b.perQuadrant)),
    t.ticks(ticks(bt.base), ticks(bt.value), tickParts.join(', ')),
  ].filter((x): x is string => typeof x === 'string');
  const cost = { credits: b.total, titanium: 0, nexium: 0 };
  return (
    <ValueTip
      label={t.label(fmt(b.total))}
      marked={b.race !== 0 || b.research.level > 0 || tickParts.length > 0}
      tip={lines.map((line) => (
        <span key={line} className="line">{line}</span>
      ))}
    >
      <Cost cost={cost} available={empire.resources} textOnly />
    </ValueTip>
  );
}

/** Raffinerien (Phase 89): Umwandlung des nächsten Ticks und Pausenschalter; erst sichtbar, wenn eine steht. */
function RefineryPanel({ game }: { game: GameApi }) {
  const { m, fmt, fmtPct } = useI18n();
  const t = m.quadrants.refineries;
  const e = game.view.self;
  const paused = e.refineriesPaused;
  const run = paused ? getRefineryCapacity(e) : getResourcesAfterProduction(e).refined;
  return (
    <Panel help="nexium" title={t.title}>
      <p data-testid="refinery-status">{paused ? t.paused : t.running(fmt(run.titanium), fmt(run.credits), fmt(run.nexium))}</p>
      {!paused && run.share < 1 && <p className="dim small">{t.partial(fmtPct(run.share))}</p>}
      <ActionButton game={game} action={{ type: 'SET_REFINERIES_PAUSED', empireId: game.view.playerId, paused: !paused }}>
        {paused ? t.resume : t.pause}
      </ActionButton>
      <p className="dim small">{t.note}</p>
    </Panel>
  );
}

/** Gruppen der Einrichtungen für den Umschalter auf dem Smartphone (0.90.1, nur Darstellung) */
const BUILDING_GROUPS = ['economy', 'fleet', 'espionage'] as const;
type BuildingGroup = (typeof BUILDING_GROUPS)[number];
const BUILDING_GROUP: Readonly<Record<BuildingId, BuildingGroup>> = {
  spaceport: 'economy',
  titaniumMine: 'economy',
  refinery: 'economy',
  naniteFactory: 'economy',
  resourceBunker: 'economy',
  dock: 'fleet',
  constructionHall: 'fleet',
  undergroundHangar: 'fleet',
  scoutStation: 'espionage',
  intelligenceCenter: 'espionage',
};

export function Quadrants({ game }: { game: GameApi }) {
  const i18n = useI18n();
  const { m, fmt, fmtDecimal, fmtPct } = i18n;
  const t = m.quadrants;
  const { playerId, self: e } = game.view;
  const pioneerTicks = getTicksToNextPioneerQuadrant(e);
  const [counts, setCounts] = useState<Record<BuildingId, number>>(() =>
    Object.fromEntries(BUILDING_IDS.map((b) => [b, 1])) as Record<BuildingId, number>,
  );
  const [annexCount, setAnnexCount] = useState(1);
  /** Auf dem Smartphone sichtbare Gruppe (per CSS `mobile-hidden`); am Desktop stehen alle Einrichtungen in einer Tabelle */
  const [shownGroup, setShownGroup] = useState<BuildingGroup>('economy');
  const illustrations = useIllustrations();

  const queued = (b: BuildingId) => e.buildQueue.filter((o) => o.building === b).reduce((s, o) => s + o.count, 0);

  // Laufende Bauten und Quadrantenkäufe in einer gemeinsamen Liste
  const inProgress = [
    ...e.buildQueue.map((o, i) => ({
      key: `${o.building}-${i}`,
      label: m.common.countOf(fmt(o.count), m.buildings[o.building]),
      ticksLeft: o.ticksLeft,
      totalTicks: getBuildingTicks(e, o.building),
      cancel: { order: { kind: 'building' as const, building: o.building, count: o.count }, index: i },
    })),
    ...e.annexQueue.map((o, i) => ({
      key: `annex-${i}`,
      label: m.queue.annexEntry(fmt(o.count)),
      ticksLeft: o.ticksLeft,
      totalTicks: Math.max(getAnnexTicks(e), o.ticksLeft),
      cancel: { order: { kind: 'annex' as const, count: o.count }, index: i },
    })),
  ];

  return (
    <div className="grid">
      <Panel title={m.inProgress.buildingsTitle} collapseId="in-progress-building" summary={workSummary(i18n, inProgress)}>
        <InProgress game={game} items={inProgress} empty={m.inProgress.noQuadrantWork} />
      </Panel>
      {/* Warteschlangen direkt darunter, nur wenn etwas eingereiht ist */}
      <QueuePanel game={game} kind="building" hideEmpty />
      <QueuePanel game={game} kind="annex" hideEmpty />

      <Panel help="quadrants" title={t.annexTitle}>
        <div className="inline">
          <CountInput
            game={game}
            action={{ type: 'ANNEX_QUADRANTS', empireId: playerId, count: annexCount }}
            label={t.annexCount}
            value={annexCount}
            onChange={setAnnexCount}
          />
          <span>
            {t.cost} <AnnexCost empire={e} count={annexCount} />
          </span>
          <ActionButton game={game} showReason action={{ type: 'ANNEX_QUADRANTS', empireId: playerId, count: annexCount }}>
            {t.annex}
          </ActionButton>
          <ActionButton game={game} action={{ type: 'QUEUE_ADD', empireId: playerId, order: { kind: 'annex', count: annexCount } }}>
            {m.queue.add}
          </ActionButton>
        </div>
        <p>
          {t.annexArrival} <TickEta game={game} ticks={getAnnexTicks(e)} />
        </p>
        <p className="dim small">{t.annexNote(fmt(getAnnexTicks(e)))}</p>
        {pioneerTicks !== null && (
          <p className="small">{t.pioneers(fmtDecimal(getPioneerQuadrantsPerTick(e)), fmt(pioneerTicks))}</p>
        )}
      </Panel>

      <Panel help="buildings" title={t.title} aside={<span className="dim">{t.free(fmt(getFreeQuadrants(e)), fmt(e.quadrants))}</span>}>
        <div className="filters mobile-switch" role="group" aria-label={t.groupLabel}>
          {BUILDING_GROUPS.map((g) => (
            <button key={g} type="button" className={g === shownGroup ? 'active' : undefined} aria-pressed={g === shownGroup} onClick={() => setShownGroup(g)}>
              {t.groups[g]}
            </button>
          ))}
        </div>
        <table className="data">
          <thead>
            <tr>
              <th>{t.building}</th>
              <th>{t.effect}</th>
              <th className="num">{t.stock}</th>
              <th className="num">{t.queued}</th>
              <th className="num">{t.share}</th>
              <th>{t.costEach}</th>
              <th className="num">{t.buildTime}</th>
              <th>{t.count}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {BUILDING_IDS.map((b) => {
              const n = counts[b];
              const setN = (v: number) => setCounts((c) => ({ ...c, [b]: v }));
              return (
                <tr key={b} className={BUILDING_GROUP[b] === shownGroup ? undefined : 'mobile-hidden'}>
                  <td>
                    {illustrations ? (
                      <div className="art-cell">
                        <BuildingArt building={b} />
                        <IconText name={b}>{m.buildings[b]}</IconText>
                      </div>
                    ) : (
                      <IconText name={b}>{m.buildings[b]}</IconText>
                    )}
                  </td>
                  <td className="dim" data-label={t.effect}>{effectText(i18n, b, e)}</td>
                  <td className="num" data-label={t.stock}>{fmt(e.buildings[b])}</td>
                  <td className="num" data-label={t.queued}>{queued(b) > 0 ? fmt(queued(b)) : '–'}</td>
                  <td className="num" data-label={t.share}><BuildingShare empire={e} building={b} /></td>
                  <td data-label={t.costEach}><Cost cost={getBuildingCost(e, b, 1)} available={e.resources} /></td>
                  <td className="num" data-label={t.buildTime}>{m.common.ticksShort(fmt(getBuildingTicks(e, b)))}</td>
                  <td data-label={t.count}>
                    <CountInput
                      game={game}
                      action={{ type: 'BUILD', empireId: playerId, building: b, count: n }}
                      label={m.common.count(m.buildings[b])}
                      value={n}
                      onChange={setN}
                    />
                  </td>
                  <td className="actions">
                    <ActionButton game={game} action={{ type: 'BUILD', empireId: playerId, building: b, count: n }}>
                      {m.common.build}
                    </ActionButton>
                    <ActionButton game={game} action={{ type: 'QUEUE_ADD', empireId: playerId, order: { kind: 'building', building: b, count: n } }}>
                      {m.queue.add}
                    </ActionButton>
                    <ActionButton game={game} action={{ type: 'DEMOLISH', empireId: playerId, building: b, count: n }}>
                      {t.demolish}
                    </ActionButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="dim small">{t.note}</p>
      </Panel>
      {e.buildings.refinery > 0 && <RefineryPanel game={game} />}
    </div>
  );
}
