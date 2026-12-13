import { getRaceShipStats, type CombatSimulation, type ShipCounts, type ShipTypeId } from '@quadrant-reign/game-core';
import { Icon } from '../../components/Icon';
import { NumberInput, Panel } from '../../components/ui';
import { useI18n } from '../../i18n/I18nContext';
import type { Fleet } from './state';

/** Eigene Angriffsflotte mit Zuschlag für den sicheren Sieg je Schiffstyp. */
export function FleetPanel({
  ownTypes,
  home,
  fleet,
  sim,
  minimumShort,
  overHome,
  setFleet,
  onMinimum,
  onAllHome,
  className,
}: {
  ownTypes: readonly ShipTypeId[];
  home: ShipCounts;
  fleet: Fleet;
  sim: CombatSimulation;
  minimumShort: boolean;
  overHome: boolean;
  setFleet: (fleet: Fleet) => void;
  onMinimum: () => void;
  onAllHome: () => void;
  /** z. B. `mobile-hidden`, wenn auf dem Smartphone die Gegner-Eingabe gewählt ist */
  className?: string;
}) {
  const { m, fmt, fmtDecimal } = useI18n();
  const t = m.calculator;
  return (
    <Panel help="combat" title={t.fleetTitle} wide className={className}>
      <table className="data calc-fleet">
        <thead>
          <tr>
            <th>{t.ship}</th>
            <th className="num"><Icon name="attack" label={t.attackValue} /></th>
            <th className="num">{t.home}</th>
            <th>{t.send}</th>
            <th>{t.sureWin}</th>
          </tr>
        </thead>
        <tbody>
          {ownTypes.map((id) => {
            const have = home[id] ?? 0;
            const extra = sim.extraForSureWin[id];
            return (
              <tr key={id}>
                <td>{m.ships[id]}</td>
                <td className="num" data-label={t.attackValue}>{fmtDecimal(getRaceShipStats(id).attack)}</td>
                <td className="num" data-label={t.home}>{fmt(have)}</td>
                <td className="actions" data-label={t.send}>
                  <NumberInput wide label={m.common.count(m.ships[id])} value={fleet[id] ?? 0} onChange={(v) => setFleet({ ...fleet, [id]: v })} />
                </td>
                <td className="actions" data-label={t.sureWin}>
                  {extra === undefined ? (
                    <span className="dim">–</span>
                  ) : extra === 0 ? (
                    <span className="good">{t.sureWinDone}</span>
                  ) : (
                    <button
                      type="button"
                      title={t.sureWinTitle(fmt(extra), m.ships[id])}
                      aria-label={t.sureWinTitle(fmt(extra), m.ships[id])}
                      onClick={() => setFleet({ ...fleet, [id]: (fleet[id] ?? 0) + extra })}
                    >
                      {t.sureWinAdd(fmt(extra))}
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="inline">
        <button type="button" title={t.minimumFleetTitle} onClick={onMinimum}>
          {t.minimumFleet}
        </button>
        <button type="button" onClick={onAllHome}>
          {t.allHome}
        </button>
        <button type="button" onClick={() => setFleet({})}>
          {t.clearFleet}
        </button>
      </div>
      <p className="dim small">
        {t.attackFactor}: {t.factor(fmtDecimal(sim.attackMultiplier))}
      </p>
      {minimumShort && <p className="notice small">{t.minimumShort}</p>}
      {overHome && <p className="notice small">{t.moreThanHome}</p>}
    </Panel>
  );
}
