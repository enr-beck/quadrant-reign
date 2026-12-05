import { useState } from 'react';
import {
  BUILDING_IDS,
  BUILDINGS,
  DOCK_SHIP_CAPACITY,
  getAnnexCost,
  getBuildingCost,
  getBuildingPercent,
  getConstructionHallDiscount,
  getFreeQuadrants,
  getScoutStationBonus,
  MINE_TITANIUM_PER_TICK,
  SPACEPORT_CREDITS_PER_TICK,
  type BuildingId,
  type Empire,
} from '@star-attack/game-core';
import { ActionButton, Cost, NumberInput, Panel } from '../components/ui';
import type { GameApi } from '../game/useGame';
import { fmt, fmtPct, fmtSignedPct } from '../game/text';

/** Wirkungsbeschreibung je Einrichtung (Werte aus game-core, nur Darstellung). */
function effectText(id: BuildingId, e: Empire): string {
  switch (id) {
    case 'spaceport':
      return `+${fmt(SPACEPORT_CREDITS_PER_TICK)} Credits/Tick (vor Boni)`;
    case 'titaniumMine':
      return `+${fmt(MINE_TITANIUM_PER_TICK)} Titanium/Tick (vor Boni)`;
    case 'dock':
      return `+${fmt(DOCK_SHIP_CAPACITY)} Schiffskapazität`;
    case 'scoutStation':
      return `Angriff/Verteidigung: aktuell ${fmtSignedPct(getScoutStationBonus(e))}`;
    case 'constructionHall':
      return `Schiffskosten: aktuell ${fmtSignedPct(-getConstructionHallDiscount(e))}`;
  }
}

export function Quadrants({ game }: { game: GameApi }) {
  const { state, playerId } = game.session;
  const e = state.empires[playerId]!;
  const [counts, setCounts] = useState<Record<BuildingId, number>>(() =>
    Object.fromEntries(BUILDING_IDS.map((b) => [b, 1])) as Record<BuildingId, number>,
  );
  const [annexCount, setAnnexCount] = useState(1);

  const queued = (b: BuildingId) => e.buildQueue.filter((o) => o.building === b).reduce((s, o) => s + o.count, 0);

  return (
    <div className="grid">
      <Panel title="Einrichtungen" aside={<span className="dim">{fmt(getFreeQuadrants(e))} von {fmt(e.quadrants)} Quadranten frei</span>}>
        <table className="data">
          <thead>
            <tr>
              <th>Einrichtung</th>
              <th>Wirkung</th>
              <th className="num">Bestand</th>
              <th className="num">Im Bau</th>
              <th className="num">Anteil</th>
              <th>Kosten je Stück</th>
              <th className="num">Bauzeit</th>
              <th>Anzahl</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {BUILDING_IDS.map((b) => {
              const n = counts[b];
              const setN = (v: number) => setCounts((c) => ({ ...c, [b]: v }));
              return (
                <tr key={b}>
                  <td>{BUILDINGS[b].name}</td>
                  <td className="dim">{effectText(b, e)}</td>
                  <td className="num">{fmt(e.buildings[b])}</td>
                  <td className="num">{queued(b) > 0 ? fmt(queued(b)) : '–'}</td>
                  <td className="num">{fmtPct(getBuildingPercent(e, b) / 100)}</td>
                  <td><Cost cost={getBuildingCost(b, 1)} available={e.resources} /></td>
                  <td className="num">{BUILDINGS[b].buildTicks} T</td>
                  <td><NumberInput label={`Anzahl ${BUILDINGS[b].name}`} value={n} min={1} onChange={setN} /></td>
                  <td className="actions">
                    <ActionButton game={game} action={{ type: 'BUILD', empireId: playerId, building: b, count: n }}>
                      Bauen
                    </ActionButton>
                    <ActionButton game={game} action={{ type: 'DEMOLISH', empireId: playerId, building: b, count: n }}>
                      Abreißen
                    </ActionButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="dim small">Pro Quadrant ist eine Einrichtung möglich. Kosten werden beim Auftrag sofort abgezogen; Abriss erstattet nichts.</p>
      </Panel>

      <Panel title="Quadranten annektieren">
        <div className="inline">
          <NumberInput label="Anzahl Quadranten" value={annexCount} min={1} onChange={setAnnexCount} />
          <span>
            Kosten: <Cost cost={{ credits: getAnnexCost(e, annexCount), titanium: 0 }} available={e.resources} />
          </span>
          <ActionButton game={game} showReason action={{ type: 'ANNEX_QUADRANTS', empireId: playerId, count: annexCount }}>
            Annektieren
          </ActionButton>
        </div>
        <p className="dim small">Jeder weitere Quadrant wird etwas teurer.</p>
      </Panel>
    </div>
  );
}
