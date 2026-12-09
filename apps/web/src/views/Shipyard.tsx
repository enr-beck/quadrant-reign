import { useState } from 'react';
import {
  getShipBuildTicks,
  getShipStatsBreakdown,
  getShipCapacity,
  getShipCost,
  getUsedCapacity,
  SHIP_TYPE_IDS,
  SHIPS,
  type Empire,
  type PlayerAction,
  type ShipKind,
  type ShipTypeId,
} from '@quadrant-reign/game-core';
import { InProgress } from '../components/InProgress';
import { QueuePanel } from '../components/QueuePanel';
import { ActionButton, CountInput, Cost, InfoButton, Meter, Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { reasonText } from '../game/text';
import { useI18n } from '../i18n/I18nContext';

/** Werte, die je Schiffsart gezeigt werden: Kampfschiffe kämpfen, Spionageschiffe spionieren. */
const STAT_COLUMNS = {
  combat: ['attack', 'defense'],
  spy: ['spyAttack', 'spyDefense'],
} as const satisfies Record<ShipKind, readonly string[]>;

export function Shipyard({ game }: { game: GameApi }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t = m.shipyard;
  const { playerId, self: e } = game.view;
  const [counts, setCounts] = useState<Partial<Record<ShipTypeId, number>>>({});
  /** Schiffstyp, dessen Entlassung gerade bestätigt werden muss */
  const [dismissing, setDismissing] = useState<ShipTypeId | null>(null);

  const used = getUsedCapacity(e);
  const capacity = getShipCapacity(e);
  const inFleets = (id: ShipTypeId) => e.fleets.reduce((s, f) => s + (f.ships[id] ?? 0), 0);
  const inQueue = (id: ShipTypeId) => e.shipQueue.filter((o) => o.shipType === id).reduce((s, o) => s + o.count, 0);
  const building = e.shipQueue.map((o, i) => ({
    key: `${o.shipType}-${i}`,
    label: m.common.countOf(fmt(o.count), m.ships[o.shipType]),
    ticksLeft: o.ticksLeft,
    // Aufträge behalten ihre Bauzeit; baut der Typ inzwischen schneller, zählt der längere Wert
    totalTicks: Math.max(getShipBuildTicks(e, o.shipType), o.ticksLeft),
  }));
  const capacityInfo = (
    <span className="capacity">
      {t.capacity(fmt(used), fmt(capacity))} <Meter value={used} max={capacity} label={t.capacityLabel} />
    </span>
  );

  const table = (kind: ShipKind) => {
    const ships = SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === e.race && SHIPS[id].kind === kind);
    const stats = STAT_COLUMNS[kind];
    return (
      <table className="data">
        <thead>
          <tr>
            <th>{t.ship}</th>
            {stats.map((s) => (
              <th key={s} className="num">{t[s]}</th>
            ))}
            <th>{t.costEach}</th>
            <th className="num">{t.buildTime}</th>
            <th className="num">{t.home}</th>
            {kind === 'combat' && <th className="num">{t.away}</th>}
            <th className="num">{t.queued}</th>
            <th>{t.count}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {ships.map((id) => {
            const def = SHIPS[id];
            const n = counts[id] ?? 1;
            const dismiss = { type: 'DISMISS_SHIPS', empireId: playerId, shipType: id, count: n } as const;
            const dismissCheck = game.check(dismiss);
            return (
              <tr key={id}>
                <td>
                  {m.ships[id]}{' '}
                  <InfoButton label={t.breakdown.label(m.ships[id])}>
                    <ShipBreakdown empire={e} shipType={id} />
                  </InfoButton>
                </td>
                {stats.map((s) => (
                  <td key={s} className="num" data-label={t[s]}>{fmt(def[s])}</td>
                ))}
                <td data-label={t.costEach}><Cost cost={getShipCost(e, id, 1)} available={e.resources} /></td>
                <td className="num" data-label={t.buildTime}>{m.common.ticksShort(fmt(getShipBuildTicks(e, id)))}</td>
                <td className="num" data-label={t.home}>{fmt(e.ships[id] ?? 0)}</td>
                {kind === 'combat' && (
                  <td className="num" data-label={t.away}>{inFleets(id) ? fmt(inFleets(id)) : '–'}</td>
                )}
                <td className="num" data-label={t.queued}>{inQueue(id) ? fmt(inQueue(id)) : '–'}</td>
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
                    <DismissConfirm game={game} action={dismiss} onClose={() => setDismissing(null)} />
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
      <Panel title={m.inProgress.shipsTitle}>
        <InProgress game={game} items={building} empty={m.inProgress.noShips} />
      </Panel>
      <QueuePanel game={game} kind="ship" />
      <Panel title={t.combatTitle} aside={capacityInfo}>
        {table('combat')}
        <p className="dim small">
          {t.dismissNote} <InfoButton label={t.statsInfoLabel}>{t.statsInfo}</InfoButton>
        </p>
      </Panel>
      <Panel title={t.spyTitle} aside={capacityInfo}>
        {table('spy')}
        <p className="dim small">{t.note}</p>
      </Panel>
    </div>
  );
}

/** Rückfrage vor dem Entlassen: endgültig und ohne Erstattung. */
function DismissConfirm({
  game,
  action,
  onClose,
}: {
  game: GameApi;
  action: Extract<PlayerAction, { type: 'DISMISS_SHIPS' }>;
  onClose: () => void;
}) {
  const { m, fmt } = useI18n();
  const t = m.shipyard;
  return (
    <span className="dismiss-confirm">
      <span className="notice-inline" role="alert">
        {t.dismissConfirm(fmt(action.count), m.ships[action.shipType])}
      </span>
      <ActionButton game={game} action={action} className="danger" onDone={onClose}>
        {t.dismissFinal}
      </ActionButton>
      <button type="button" onClick={onClose}>
        {t.cancel}
      </button>
    </span>
  );
}

/** Effektive Werte eines Schiffs mit ihrer Herkunft (Rechnung aus game-core, Phase 57). */
function ShipBreakdown({ empire, shipType }: { empire: Empire; shipType: ShipTypeId }) {
  const { m, fmt, fmtDecimal, fmtSignedPct } = useI18n();
  const t = m.shipyard.breakdown;
  const b = getShipStatsBreakdown(empire, shipType);
  const join = (parts: (string | false)[]) => parts.filter(Boolean).join(', ');
  const ticks = (n: number) => m.common.ticksShort(fmt(n));
  const signedTicks = (n: number) => `${n > 0 ? '+' : '−'}${ticks(Math.abs(n))}`;
  const statLines = STAT_COLUMNS[SHIPS[shipType].kind].map((key) => {
    const s = b[key];
    return t.line(
      t.stats[key],
      fmt(s.base),
      fmtDecimal(s.value),
      join([s.base > 0 && s.race !== 0 && t.race(fmtSignedPct(s.race)), s.base > 0 && s.research !== 0 && t.research(fmtSignedPct(s.research)), s.base > 0 && s.buildings !== 0 && t.scouts(fmtSignedPct(s.buildings))]),
    );
  });
  const money = (r: { credits: number; titanium: number }) =>
    r.titanium > 0 ? `${fmt(r.credits)} ${m.common.creditsShort} / ${fmt(r.titanium)} ${m.common.titaniumShort}` : `${fmt(r.credits)} ${m.common.creditsShort}`;
  const costLine = t.line(
    t.cost,
    money(b.cost.base),
    money(b.cost.value),
    join([b.cost.race !== 0 && t.race(fmtSignedPct(b.cost.race)), b.cost.buildings !== 0 && t.halls(fmtSignedPct(-b.cost.buildings))]),
  );
  const bt = b.buildTicks;
  const clamped = bt.base + bt.race + bt.research < bt.min;
  const timeLine = t.line(
    t.buildTime,
    ticks(bt.base),
    ticks(bt.value),
    join([bt.race !== 0 && t.race(signedTicks(bt.race)), bt.research !== 0 && t.research(signedTicks(bt.research)), clamped && t.min(ticks(bt.min))]),
  );
  return (
    <>
      {[...statLines, costLine, timeLine].map((line) => (
        <span key={line} className="line">{line}</span>
      ))}
      <span className="line dim">{t.formula}</span>
    </>
  );
}
