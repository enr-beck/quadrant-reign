import { useState } from 'react';
import {
  getShipBuildTicks,
  getShipStatsBreakdown,
  countShips,
  countSpecialShips,
  getSpecialShipLimit,
  getSpecialShipType,
  isSpecialShip,
  SPECIAL_SHIP_QUADRANTS_PER_SHIP,
  getDecayCount,
  getShipCapacity,
  getShipBroodRate,
  getShipExcess,
  getShipCost,
  getShipDismissRefund,
  getUsedCapacity,
  SHIP_DISMISS_REFUND_SHARE,
  SHIP_OVERCAPACITY_DECAY_RATE,
  RACES,
  SHIP_TYPE_IDS,
  SHIPS,
  type Empire,
  type PlayerAction,
  type Resources,
  type ShipKind,
  type ShipTypeId,
} from '@quadrant-reign/game-core';
import { Homeplanet } from '../components/Homeplanet';
import { FleetMovements } from '../components/FleetMovements';
import { InProgress, workSummary } from '../components/InProgress';
import { QueuePanel } from '../components/QueuePanel';
import { ActionButton, ConfirmAction, CountInput, Cost, InfoButton, Meter, Panel, ValueTip } from '../components/ui';
import { Icon } from '../components/Icon';
import { ShipArt } from '../components/ShipArt';
import { useIllustrations } from '../useSettings';
import type { GameApi } from '../game/useGame';
import { abilityText, reasonText } from '../game/text';
import type { I18n } from '../i18n/i18n';
import { useI18n } from '../i18n/I18nContext';

/** Werte, die je Schiffsart gezeigt werden: Kampfschiffe kämpfen, Spionageschiffe spionieren. */
const STAT_COLUMNS = {
  combat: ['attack', 'defense'],
  spy: ['spyAttack', 'spyDefense'],
} as const satisfies Record<ShipKind, readonly string[]>;

/** Abschnitte der Werft, zwischen denen der Umschalter auf dem Smartphone wechselt */
const SHIP_SECTIONS = ['combat', 'spy', 'special'] as const;
type ShipSection = (typeof SHIP_SECTIONS)[number];

export function Shipyard({ game }: { game: GameApi }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.shipyard;
  const { playerId, self: e } = game.view;
  const [counts, setCounts] = useState<Partial<Record<ShipTypeId, number>>>({});
  /** Schiffstyp, dessen Entlassung gerade bestätigt werden muss */
  const [dismissing, setDismissing] = useState<ShipTypeId | null>(null);
  /** Auf dem Smartphone sichtbare Schiffsart (0.90.1, per CSS `mobile-hidden`); am Desktop stehen alle untereinander */
  const [shownKind, setShownKind] = useState<ShipSection>('combat');
  const hiddenUnless = (kind: ShipSection) => (kind === shownKind ? undefined : 'mobile-hidden');

  const used = getUsedCapacity(e);
  const capacity = getShipCapacity(e);
  const excess = getShipExcess(e);
  const homeShips = countShips(e.ships);
  // Schiffsbrut (Phase 84): erwartete Schiffe je Tick, nur bei Rassen mit Bonus
  const brood = getShipBroodRate(e);
  const illustrations = useIllustrations();
  const inFleets = (id: ShipTypeId) => e.fleets.reduce((s, f) => s + (f.ships[id] ?? 0), 0);
  const inQueue = (id: ShipTypeId) => e.shipQueue.filter((o) => o.shipType === id).reduce((s, o) => s + o.count, 0);
  const building = e.shipQueue.map((o, i) => ({
    key: `${o.shipType}-${i}`,
    label: m.common.countOf(fmt(o.count), m.ships[o.shipType]),
    ticksLeft: o.ticksLeft,
    // Aufträge behalten ihre Bauzeit; baut der Typ inzwischen schneller, zählt der längere Wert
    totalTicks: Math.max(getShipBuildTicks(e, o.shipType), o.ticksLeft),
    cancel: { order: { kind: 'ship' as const, shipType: o.shipType, count: o.count }, index: i },
  }));
  const capacityInfo = (
    <span className="capacity">
      {t.capacity(fmt(used), fmt(capacity))} <Meter value={used} max={capacity} label={t.capacityLabel} />{' '}
      <InfoButton label={t.capacityInfoLabel}>{t.capacityInfo}</InfoButton>
    </span>
  );

  // Spezialschiff der Rasse (Phase 92): eigenes Panel, nicht in den Tabellen der normalen Schiffe
  const special = getSpecialShipType(e.race);
  const table = (kind: ShipKind, only?: ShipTypeId) => {
    const ships = only ? [only] : SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === e.race && SHIPS[id].kind === kind && !isSpecialShip(id));
    const stats = STAT_COLUMNS[kind];
    return (
      <table className="data">
        <thead>
          <tr>
            <th>{t.ship}</th>
            {stats.map((s) => (
              <th key={s} className="num"><Icon name={s} label={t[s]} title={t.breakdown.stats[s]} /></th>
            ))}
            <th>{t.costEach}</th>
            <th className="num"><Icon name="buildTime" label={t.buildTime} /></th>
            <th className="num">{t.home}</th>
            <th className="num">{t.away}</th>
            <th className="num">{t.queued}</th>
            {brood && <th className="num">{t.brood}</th>}
            <th>{t.count}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {ships.map((id) => {
            const n = counts[id] ?? 1;
            const dismiss = { type: 'DISMISS_SHIPS', empireId: playerId, shipType: id, count: n } as const;
            const dismissCheck = game.check(dismiss);
            const explain = shipExplanations(i18n, e, id);
            return (
              <tr key={id}>
                <td>
                  {illustrations ? (
                    <div className="art-cell">
                      <ShipArt ship={id} />
                      <span>{m.ships[id]}</span>
                    </div>
                  ) : (
                    m.ships[id]
                  )}
                </td>
                {stats.map((s) => {
                  const x = explain.stat(s);
                  return (
                    <td key={s} className="num" data-label={t[s]}>
                      <ValueTip label={t.breakdown.valueLabel(t.breakdown.stats[s], m.ships[id], x.value)} marked={x.marked} tip={<ExplanationTip line={x.line} formula={t.breakdown.formula} />}>
                        {x.value}
                      </ValueTip>
                    </td>
                  );
                })}
                <td data-label={t.costEach}>
                  <ValueTip label={t.breakdown.valueLabel(t.costEach, m.ships[id], explain.cost.value)} marked={explain.cost.marked} tip={<ExplanationTip line={explain.cost.line} />}>
                    <Cost cost={getShipCost(e, id, 1)} available={e.resources} textOnly />
                  </ValueTip>
                </td>
                <td className="num" data-label={t.buildTime}>
                  <ValueTip
                    label={t.breakdown.valueLabel(t.buildTime, m.ships[id], explain.buildTime.value)}
                    marked={explain.buildTime.marked}
                    tip={<ExplanationTip line={explain.buildTime.line} />}
                  >
                    {m.common.ticksShort(fmt(getShipBuildTicks(e, id)))}
                  </ValueTip>
                </td>
                <td className="num" data-label={t.home}>{fmt(e.ships[id] ?? 0)}</td>
                <td className="num" data-label={t.away}>{inFleets(id) ? fmt(inFleets(id)) : '–'}</td>
                <td className="num" data-label={t.queued}>{inQueue(id) ? fmt(inQueue(id)) : '–'}</td>
                {brood && (
                  <td className="num" data-label={t.brood}>
                    {brood.byType[id] ? t.broodPerTick(i18n.fmtDecimal(brood.byType[id])) : '–'}
                  </td>
                )}
                <td data-label={t.count}>
                  <CountInput
                    game={game}
                    action={{ type: 'BUILD_SHIPS', empireId: playerId, shipType: id, count: n }}
                    label={m.common.count(m.ships[id])}
                    value={n}
                    onChange={(v) => setCounts((c) => ({ ...c, [id]: v }))}
                  />
                </td>
                <td className="actions">
                  {dismissing === id ? (
                    <DismissConfirm game={game} action={dismiss} refund={getShipDismissRefund(e, id, n)} onClose={() => setDismissing(null)} />
                  ) : (
                    <>
                      <ActionButton game={game} action={{ type: 'BUILD_SHIPS', empireId: playerId, shipType: id, count: n }}>
                        {m.common.build}
                      </ActionButton>
                      <ActionButton game={game} action={{ type: 'QUEUE_ADD', empireId: playerId, order: { kind: 'ship', shipType: id, count: n } }}>
                        {m.queue.add}
                      </ActionButton>
                      <span className="action">
                        <button
                          type="button"
                          className="danger"
                          disabled={!dismissCheck.ok}
                          title={reasonText(i18n, dismissCheck) || undefined}
                          onClick={() => setDismissing(id)}
                        >
                          {t.dismiss}
                        </button>
                      </span>
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  };

  return (
    <div className="grid">
      {excess > 0 && (
        <p className="notice wide" role="alert" data-testid="over-capacity-warning">
          {t.overCapacity(fmt(excess), fmt(getDecayCount(excess, homeShips)), i18n.fmtPct(SHIP_OVERCAPACITY_DECAY_RATE))}
        </p>
      )}
      {/* Eigene Flotten unterwegs auch hier (Feedback #26, 0.78.1), seit 0.80.1 ganz oben */}
      <Panel title={m.overview.fleets} aside={<Homeplanet race={e.race} />}>
        <FleetMovements game={game} />
      </Panel>
      <Panel title={m.inProgress.shipsTitle} collapseId="in-progress-ship" summary={workSummary(i18n, building)}>
        <InProgress game={game} items={building} empty={m.inProgress.noShips} />
      </Panel>
      <QueuePanel game={game} kind="ship" />
      <div className="filters mobile-switch" role="group" aria-label={t.sectionLabel}>
        {SHIP_SECTIONS.filter((kind) => kind !== 'special' || special).map((kind) => (
          <button key={kind} type="button" className={kind === shownKind ? 'active' : undefined} aria-pressed={kind === shownKind} onClick={() => setShownKind(kind)}>
            {t.sections[kind]}
          </button>
        ))}
      </div>
      <Panel help="ships" title={t.combatTitle} aside={capacityInfo} className={hiddenUnless('combat')}>
        {table('combat')}
        {brood && (
          <p className="dim small" data-testid="ship-brood">
            {t.broodNote(i18n.fmtDecimal(brood.perTick), i18n.fmtPct(RACES[e.race].modifiers.shipBrood), fmt(e.quadrants))}
            {brood.free === 0 && <> {t.broodPaused}</>}
          </p>
        )}
        <p className="dim small">
          {t.dismissNote(i18n.fmtPct(SHIP_DISMISS_REFUND_SHARE))} <InfoButton label={t.statsInfoLabel}>{t.statsInfo}</InfoButton>
        </p>
      </Panel>
      <Panel help="espionage" title={t.spyTitle} aside={capacityInfo} className={hiddenUnless('spy')}>
        {table('spy')}
        <p className="dim small">{t.note}</p>
      </Panel>
      {/* Seit Phase 93 hat jede Rasse ihr Spezialschiff */}
      {special && (
        <Panel help="specialShips" title={t.specialTitle} aside={capacityInfo} className={hiddenUnless('special')}>
          <div data-testid="special-ship">
            {table(SHIPS[special].kind, special)}
            <p className="small">{abilityText(i18n, special)}</p>
            <p className="dim small" data-testid="special-ship-limit">
              {t.specialLimit(fmt(countSpecialShips(e)), fmt(getSpecialShipLimit(e)), fmt(SPECIAL_SHIP_QUADRANTS_PER_SHIP))}{' '}
              {t.specialCapacity(fmt(SHIPS[special].capacity))}
            </p>
            {e.research.specialProjects < 1 && <p className="dim small" data-testid="special-ship-locked">{t.specialLocked}</p>}
          </div>
        </Panel>
      )}
    </div>
  );
}

/** Rückfrage vor dem Entlassen: endgültig, mit der Teilerstattung (Phase 73). */
function DismissConfirm({
  game,
  action,
  refund,
  onClose,
}: {
  game: GameApi;
  action: Extract<PlayerAction, { type: 'DISMISS_SHIPS' }>;
  refund: Resources;
  onClose: () => void;
}) {
  const { m, fmt } = useI18n();
  const t = m.shipyard;
  return (
    <ConfirmAction
      inline
      game={game}
      action={action}
      message={t.dismissConfirm(fmt(action.count), m.ships[action.shipType], fmt(refund.credits), fmt(refund.titanium), refund.nexium > 0 ? fmt(refund.nexium) : undefined)}
      confirmLabel={t.dismissFinal}
      cancelLabel={t.cancel}
      onClose={onClose}
    />
  );
}

/** Erklärung eines Werts: Zeile „Grundwert → endgültiger Wert (Boni)“ und ob ein Bonus wirkt. */
interface ValueExplanation {
  line: string;
  marked: boolean;
}

type StatKey = (typeof STAT_COLUMNS)[ShipKind][number];

/** Effektive Werte eines Schiffs mit ihrer Herkunft, je Wert eine Zeile (Rechnung aus game-core, Phase 57; je Wert seit 0.60.4). */
function shipExplanations(i18n: I18n, empire: Empire, shipType: ShipTypeId) {
  const { m, fmt, fmtDecimal, fmtSignedPct } = i18n;
  const t = m.shipyard.breakdown;
  const b = getShipStatsBreakdown(empire, shipType);
  const join = (parts: (string | false)[]) => parts.filter(Boolean).join(', ');
  const ticks = (n: number) => m.common.ticksShort(fmt(n));
  const signedTicks = (n: number) => `${n > 0 ? '+' : '−'}${ticks(Math.abs(n))}`;
  const stat = (key: StatKey): ValueExplanation & { value: string } => {
    const s = b[key];
    const parts = join([s.base > 0 && s.research !== 0 && t.research(fmtSignedPct(s.research)), s.base > 0 && s.buildings !== 0 && (key === 'spyAttack' || key === 'spyDefense' ? t.intelCenters : t.scouts)(fmtSignedPct(s.buildings))]);
    return { line: t.line(t.stats[key], fmt(s.base), fmtDecimal(s.value), parts), marked: parts !== '', value: fmtDecimal(s.value) };
  };
  const money = (r: { credits: number; titanium: number; nexium: number }) =>
    [`${fmt(r.credits)} ${m.common.creditsShort}`, r.titanium > 0 && `${fmt(r.titanium)} ${m.common.titaniumShort}`, r.nexium > 0 && `${fmt(r.nexium)} ${m.common.nexiumShort}`]
      .filter(Boolean)
      .join(' / ');
  const costParts = join([b.cost.race !== 0 && t.race(fmtSignedPct(b.cost.race)), b.cost.buildings !== 0 && t.halls(fmtSignedPct(-b.cost.buildings))]);
  const bt = b.buildTicks;
  const clamped = bt.base + bt.race + bt.research < bt.min;
  const timeParts = join([bt.race !== 0 && t.race(signedTicks(bt.race)), bt.research !== 0 && t.research(signedTicks(bt.research)), clamped && t.min(ticks(bt.min))]);
  return {
    stat,
    cost: { line: t.line(t.cost, money(b.cost.base), money(b.cost.value), costParts), marked: costParts !== '', value: money(b.cost.value) },
    buildTime: { line: t.line(t.buildTime, ticks(bt.base), ticks(bt.value), timeParts), marked: timeParts !== '', value: ticks(bt.value) },
  };
}

/** Inhalt eines Tooltips: die Zeile des Werts, bei Kampf- und Spionagewerten die Formel dazu. */
function ExplanationTip({ line, formula }: { line: string; formula?: string }) {
  return (
    <>
      <span className="line">{line}</span>
      {formula && <span className="line dim">{formula}</span>}
    </>
  );
}
