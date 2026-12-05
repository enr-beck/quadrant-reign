import { useState } from 'react';
import {
  getShipBuildTicks,
  getShipCapacity,
  getShipCost,
  getUsedCapacity,
  SHIP_TYPE_IDS,
  SHIPS,
  type ShipTypeId,
} from '@star-attack/game-core';
import { ActionButton, Cost, Meter, NumberInput, Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { fmt } from '../game/text';

export function Shipyard({ game }: { game: GameApi }) {
  const { state, playerId } = game.session;
  const e = state.empires[playerId]!;
  const ownShips = SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === e.race);
  const [counts, setCounts] = useState<Partial<Record<ShipTypeId, number>>>({});

  const used = getUsedCapacity(e);
  const capacity = getShipCapacity(e);
  const inFleets = (id: ShipTypeId) => e.fleets.reduce((s, f) => s + (f.ships[id] ?? 0), 0);
  const inQueue = (id: ShipTypeId) => e.shipQueue.filter((o) => o.shipType === id).reduce((s, o) => s + o.count, 0);

  return (
    <div className="grid">
      <Panel
        title="Werft"
        aside={
          <span className="capacity">
            Kapazität {fmt(used)} / {fmt(capacity)} <Meter value={used} max={capacity} label="Schiffskapazität" />
          </span>
        }
      >
        <table className="data">
          <thead>
            <tr>
              <th>Schiff</th>
              <th>Typ</th>
              <th className="num">Angr.</th>
              <th className="num">Vert.</th>
              <th className="num">Spio-A.</th>
              <th className="num">Spio-V.</th>
              <th>Kosten je Stück</th>
              <th className="num">Bauzeit</th>
              <th className="num">Heimat</th>
              <th className="num">Unterwegs</th>
              <th className="num">Im Bau</th>
              <th>Anzahl</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {ownShips.map((id) => {
              const def = SHIPS[id];
              const n = counts[id] ?? 1;
              return (
                <tr key={id}>
                  <td>{def.name}</td>
                  <td className="dim">{def.kind === 'combat' ? 'Kampf' : 'Spionage'}</td>
                  <td className="num">{def.attack || '–'}</td>
                  <td className="num">{def.defense || '–'}</td>
                  <td className="num">{def.spyAttack || '–'}</td>
                  <td className="num">{def.spyDefense || '–'}</td>
                  <td><Cost cost={getShipCost(e, id, 1)} available={e.resources} /></td>
                  <td className="num">{getShipBuildTicks(e, id)} T</td>
                  <td className="num">{fmt(e.ships[id] ?? 0)}</td>
                  <td className="num">{inFleets(id) ? fmt(inFleets(id)) : '–'}</td>
                  <td className="num">{inQueue(id) ? fmt(inQueue(id)) : '–'}</td>
                  <td>
                    <NumberInput label={`Anzahl ${def.name}`} value={n} min={1} onChange={(v) => setCounts((c) => ({ ...c, [id]: v }))} />
                  </td>
                  <td className="actions">
                    <ActionButton game={game} action={{ type: 'BUILD_SHIPS', empireId: playerId, shipType: id, count: n }}>
                      Bauen
                    </ActionButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="dim small">
          Kosten enthalten Rassen- und Konstruktionshallen-Rabatte. Schiffe in Flotten und im Bau belegen ebenfalls Kapazität.
        </p>
      </Panel>
    </div>
  );
}
