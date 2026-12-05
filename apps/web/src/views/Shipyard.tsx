import { useState } from 'react';
import {
  getShipBuildTicks,
  getShipCapacity,
  getShipCost,
  getUsedCapacity,
  SHIP_TYPE_IDS,
  SHIPS,
  type ShipTypeId,
} from '@quadrant-reign/game-core';
import { ActionButton, CountInput, Cost, Meter, Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { useI18n } from '../i18n/I18nContext';

export function Shipyard({ game }: { game: GameApi }) {
  const { m, fmt } = useI18n();
  const t = m.shipyard;
  const { playerId, self: e } = game.view;
  const ownShips = SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === e.race);
  const [counts, setCounts] = useState<Partial<Record<ShipTypeId, number>>>({});

  const used = getUsedCapacity(e);
  const capacity = getShipCapacity(e);
  const inFleets = (id: ShipTypeId) => e.fleets.reduce((s, f) => s + (f.ships[id] ?? 0), 0);
  const inQueue = (id: ShipTypeId) => e.shipQueue.filter((o) => o.shipType === id).reduce((s, o) => s + o.count, 0);
  const stat = (v: number) => (v ? fmt(v) : '–');

  return (
    <div className="grid">
      <Panel
        title={t.title}
        aside={
          <span className="capacity">
            {t.capacity(fmt(used), fmt(capacity))} <Meter value={used} max={capacity} label={t.capacityLabel} />
          </span>
        }
      >
        <table className="data">
          <thead>
            <tr>
              <th>{t.ship}</th>
              <th>{t.type}</th>
              <th className="num">{t.attack}</th>
              <th className="num">{t.defense}</th>
              <th className="num">{t.spyAttack}</th>
              <th className="num">{t.spyDefense}</th>
              <th>{t.costEach}</th>
              <th className="num">{t.buildTime}</th>
              <th className="num">{t.home}</th>
              <th className="num">{t.away}</th>
              <th className="num">{t.queued}</th>
              <th>{t.count}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {ownShips.map((id) => {
              const def = SHIPS[id];
              const n = counts[id] ?? 1;
              return (
                <tr key={id}>
                  <td>{m.ships[id]}</td>
                  <td className="dim" data-label={t.type}>{def.kind === 'combat' ? t.combat : t.spy}</td>
                  <td className="num" data-label={t.attack}>{stat(def.attack)}</td>
                  <td className="num" data-label={t.defense}>{stat(def.defense)}</td>
                  <td className="num" data-label={t.spyAttack}>{stat(def.spyAttack)}</td>
                  <td className="num" data-label={t.spyDefense}>{stat(def.spyDefense)}</td>
                  <td data-label={t.costEach}><Cost cost={getShipCost(e, id, 1)} available={e.resources} /></td>
                  <td className="num" data-label={t.buildTime}>{m.common.ticksShort(fmt(getShipBuildTicks(e, id)))}</td>
                  <td className="num" data-label={t.home}>{fmt(e.ships[id] ?? 0)}</td>
                  <td className="num" data-label={t.away}>{inFleets(id) ? fmt(inFleets(id)) : '–'}</td>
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
                    <ActionButton game={game} action={{ type: 'BUILD_SHIPS', empireId: playerId, shipType: id, count: n }}>
                      {m.common.build}
                    </ActionButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="dim small">{t.note}</p>
      </Panel>
    </div>
  );
}
