import { useState } from 'react';
import {
  checkCanAttackInView,
  checkCanSpyInView,
  COMBAT_RANDOM_VARIANCE,
  FLEET_TRAVEL_TICKS,
  getAttackCooldownRemaining,
  getAvailableSpies,
  getFleetAttackPower,
  getViewEmpireIds,
  getSpyActionsPerTick,
  getSpyAttackPower,
  getSpySuccessChance,
  isNewbieProtected,
  RACES,
  SHIP_TYPE_IDS,
  SHIPS,
  SIZE_CORRIDOR_MAX,
  SIZE_CORRIDOR_MIN,
  type EmpireId,
  type ShipCounts,
  type ShipTypeId,
  type SpyMission,
} from '@quadrant-reign/game-core';
import { ActionButton, NumberInput, Panel } from '../components/ui';
import { estimateDefense, estimateSpyDefense, latestIntel } from '../game/intel';
import type { GameApi } from '../game/useGame';
import { fmt, fmtPct, MISSION_TEXT, reasonText, shipList } from '../game/text';

type Mode = 'spy' | 'attack';

export function Galaxy({ game }: { game: GameApi }) {
  const { view } = game;
  const { playerId, self: me } = view;
  const [selected, setSelected] = useState<{ target: EmpireId; mode: Mode } | null>(null);
  const others = getViewEmpireIds(view).filter((id) => id !== playerId);

  return (
    <div className="grid">
      <Panel title="Galaxie" aside={<span className="dim">Eigene Punkte: {fmt(view.empires[playerId]?.score ?? 0)}</span>}>
        <table className="data">
          <thead>
            <tr>
              <th>Imperium</th>
              <th>Rasse</th>
              <th className="num">Punkte</th>
              <th>Status</th>
              <th>Letzte Aufklärung</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {others.map((id) => {
              const t = view.empires[id]!;
              const attack = checkCanAttackInView(view, id);
              const cooldown = getAttackCooldownRemaining(view, me, id);
              const intel = latestIntel(view, id);
              const isSel = selected?.target === id;
              return (
                <tr key={id} className={isSel ? 'highlight' : undefined}>
                  <td>
                    {t.name}
                    {game.online && !t.isAI && <span className="tag">Spieler</span>}
                  </td>
                  <td>{RACES[t.race].name}</td>
                  <td className="num">{fmt(t.score)}</td>
                  <td className={attack.ok ? 'good' : 'dim'}>
                    {isNewbieProtected(view, t) ? `Anfängerschutz bis Tick ${t.protectedUntilTick}` : attack.ok ? 'angreifbar' : reasonText(attack)}
                    {cooldown > 0 && ` (${cooldown} T)`}
                  </td>
                  <td className="dim">{intel ? `Tick ${intel.tick}` : '–'}</td>
                  <td className="actions">
                    <button onClick={() => setSelected({ target: id, mode: 'spy' })}>Spionage</button>
                    <button onClick={() => setSelected({ target: id, mode: 'attack' })}>Angriff</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="dim small">
          Punkte bestimmen den Größenkorridor: Angriffe und Spionage sind nur gegen Imperien mit {fmtPct(SIZE_CORRIDOR_MIN)} bis {fmtPct(SIZE_CORRIDOR_MAX)} der eigenen Punkte erlaubt.
        </p>
      </Panel>

      {selected && selected.mode === 'spy' && <SpyPanel game={game} targetId={selected.target} onClose={() => setSelected(null)} />}
      {selected && selected.mode === 'attack' && (
        <AttackPanel game={game} targetId={selected.target} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

function SpyPanel({ game, targetId, onClose }: { game: GameApi; targetId: EmpireId; onClose: () => void }) {
  const { view } = game;
  const { playerId, self: me } = view;
  const target = view.empires[targetId]!;
  const available = getAvailableSpies(me);
  const [mission, setMission] = useState<SpyMission>('recon');
  const [spies, setSpies] = useState(Math.max(1, Math.min(available, 10)));
  const intel = latestIntel(view, targetId);
  const allowed = checkCanSpyInView(view, targetId);

  const chance = intel
    ? getSpySuccessChance(getSpyAttackPower(me, spies, mission), estimateSpyDefense(target, intel))
    : null;

  return (
    <Panel title={`Spionage: ${target.name}`} aside={<button onClick={onClose}>Schließen</button>}>
      {!allowed.ok && <p className="reason">{reasonText(allowed)}</p>}
      <div className="inline">
        <label>
          Mission{' '}
          <select value={mission} onChange={(e) => setMission(e.target.value as SpyMission)}>
            {(Object.keys(MISSION_TEXT) as SpyMission[]).map((m) => (
              <option key={m} value={m}>{MISSION_TEXT[m]}</option>
            ))}
          </select>
        </label>
        <label>
          Spione <NumberInput label="Anzahl Spione" value={spies} min={1} max={Math.max(1, available)} onChange={setSpies} />
          <span className="dim"> von {fmt(available)}</span>
        </label>
        <ActionButton game={game} showReason action={{ type: 'SPY', empireId: playerId, targetId, mission, spies }}>
          Mission starten
        </ActionButton>
      </div>
      <p className="dim small">
        Aktionen pro Tick: {me.spyActionsUsed} / {getSpyActionsPerTick(me)} ·{' '}
        {chance !== null
          ? `geschätzte Erfolgschance ${fmtPct(chance)} (laut Aufklärung von Tick ${intel!.tick})`
          : 'Erfolgschance unbekannt – zuerst aufklären.'}
      </p>
      {intel && (
        <div className="intel">
          <h3>Aufklärungsbericht (Tick {intel.tick})</h3>
          <p>
            {fmt(intel.intel.quadrants)} Quadranten · {fmt(intel.intel.resources.credits)} Credits ·{' '}
            {fmt(intel.intel.resources.titanium)} Titanium
          </p>
          <p>Schiffe: {shipList(intel.intel.ships)}</p>
        </div>
      )}
    </Panel>
  );
}

function AttackPanel({ game, targetId, onClose }: { game: GameApi; targetId: EmpireId; onClose: () => void }) {
  const { view } = game;
  const { playerId, self: me } = view;
  const target = view.empires[targetId]!;
  const combatTypes = SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === me.race && SHIPS[id].kind === 'combat');
  const [selection, setSelection] = useState<Partial<Record<ShipTypeId, number>>>({});
  const intel = latestIntel(view, targetId);

  const ships: ShipCounts = {};
  for (const id of combatTypes) {
    const n = Math.min(selection[id] ?? 0, me.ships[id] ?? 0);
    if (n > 0) ships[id] = n;
  }
  const power = getFleetAttackPower(me, ships);
  const defense = intel ? estimateDefense(target, intel) : null;

  return (
    <Panel title={`Angriff: ${target.name}`} aside={<button onClick={onClose}>Schließen</button>}>
      <table className="data">
        <thead>
          <tr>
            <th>Schiff</th>
            <th className="num">Angriff</th>
            <th className="num">Verfügbar</th>
            <th>Entsenden</th>
          </tr>
        </thead>
        <tbody>
          {combatTypes.map((id) => {
            const have = me.ships[id] ?? 0;
            return (
              <tr key={id}>
                <td>{SHIPS[id].name}</td>
                <td className="num">{SHIPS[id].attack}</td>
                <td className="num">{fmt(have)}</td>
                <td className="actions">
                  <NumberInput
                    label={`Anzahl ${SHIPS[id].name}`}
                    value={Math.min(selection[id] ?? 0, have)}
                    max={have}
                    onChange={(v) => setSelection((s) => ({ ...s, [id]: v }))}
                  />
                  <button onClick={() => setSelection((s) => ({ ...s, [id]: have }))} disabled={have === 0}>
                    Alle
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        Angriffskraft: <strong>{fmt(power)}</strong> · Verteidigung des Ziels:{' '}
        {defense !== null ? (
          <strong className={power > defense ? 'good' : 'bad'}>
            ≈ {fmt(defense)} <span className="dim">(Aufklärung Tick {intel!.tick})</span>
          </strong>
        ) : (
          <span className="dim">unbekannt – zuerst aufklären</span>
        )}
      </p>
      <p className="dim small">
        Flugzeit {FLEET_TRAVEL_TICKS} Ticks je Richtung. Beide Seiten schwanken im Kampf um bis zu ±{fmtPct(COMBAT_RANDOM_VARIANCE)}. Spionageschiffe kämpfen nicht.
      </p>
      <ActionButton
        game={game}
        showReason
        action={{ type: 'LAUNCH_ATTACK', empireId: playerId, targetId, ships }}
        onDone={() => setSelection({})}
      >
        Flotte entsenden
      </ActionButton>
    </Panel>
  );
}
