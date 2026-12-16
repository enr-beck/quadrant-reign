import { getRaceShipStats, hasMasterLevels, getRaceShipTypes, RACE_IDS, RESEARCH, SHIPS, type CombatProfile, type CombatSimulation, type EmpireId, type PlayerView, type RaceId, type SiegeStatus } from '@quadrant-reign/game-core';
import { Icon } from '../../components/Icon';
import { NumberInput } from '../../components/ui';
import { useI18n } from '../../i18n/I18nContext';
import { DEFENDER_BUILDINGS, DEFENDER_RESEARCH, SIEGE_LEVELS, SPY_DEFENDER_BUILDINGS, SPY_DEFENDER_RESEARCH, type CalcMode, type Unknown } from './state';

/**
 * Eingaben zum Gegner: Ziel, Rasse, Quadranten, Belagerung, Schiffe, Forschung und Einrichtungen. Phase 135: im Modus
 * „spy“ die Spionageschiffe sowie Forschung und Einrichtungen der Spionageabwehr (ohne Angriffs-Status).
 */
export function EnemyFields({
  mode = 'combat',
  view,
  enemy,
  siege,
  targetId,
  onChooseTarget,
  onChangeRace,
  onSiege,
  setEnemy,
  unknown,
  onClear,
}: {
  view: PlayerView;
  enemy: CombatProfile;
  siege: SiegeStatus;
  targetId: EmpireId | null;
  onChooseTarget: (id: string) => void;
  onChangeRace: (race: RaceId) => void;
  onSiege: (siege: SiegeStatus) => void;
  setEnemy: (patch: Partial<CombatProfile>) => void;
  unknown: Unknown;
  onClear: () => void;
  mode?: CalcMode;
}) {
  const spy = mode === 'spy';
  const { m, fmtDecimal } = useI18n();
  const t = m.calculator;
  const targetOptions = Object.values(view.empires)
    .filter((e) => e.id !== view.playerId)
    .sort((a, b) => a.name.localeCompare(b.name));
  const enemyShipTypes = getRaceShipTypes(enemy.race).filter((id) =>
    spy ? SHIPS[id].spyDefense > 0 : SHIPS[id].kind === 'combat' || SHIPS[id].defense > 0,
  );
  const research = spy ? SPY_DEFENDER_RESEARCH : DEFENDER_RESEARCH;
  const buildings = spy ? SPY_DEFENDER_BUILDINGS : DEFENDER_BUILDINGS;
  const valueLabel = spy ? t.spyDefenseValue : t.defenseValue;
  return (
    <>
      <div className="inline calc-fields">
        <label>
          {t.target}{' '}
          <select value={targetId ?? ''} onChange={(e) => onChooseTarget(e.target.value)}>
            <option value="">{t.targetNone}</option>
            {targetOptions.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.race}{' '}
          <select value={enemy.race} onChange={(e) => onChangeRace(e.target.value as RaceId)}>
            {RACE_IDS.map((r) => (
              <option key={r} value={r}>
                {m.races[r].name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.quadrants} <NumberInput wide label={t.quadrants} value={enemy.quadrants} onChange={(v) => setEnemy({ quadrants: v })} />
        </label>
        {!spy && (
          <label>
            {t.siege}{' '}
            <select value={siege} onChange={(e) => onSiege(e.target.value as SiegeStatus)}>
              {SIEGE_LEVELS.map((s) => (
                <option key={s} value={s}>
                  {m.galaxy.siegeLevels[s]}
                </option>
              ))}
            </select>
          </label>
        )}
        <button type="button" onClick={onClear}>
          {t.clearEnemy}
        </button>
      </div>

      {unknown.ships && <p className="calc-unknown calc-ships-unknown">{t.shipsUnknown}</p>}
      <table className="data calc-enemy-ships">
        <thead>
          <tr>
            <th>{t.ship}</th>
            <th className="num"><Icon name={spy ? 'spyDefense' : 'defense'} label={valueLabel} /></th>
            <th>{t.count}</th>
          </tr>
        </thead>
        <tbody>
          {enemyShipTypes.map((id) => (
            <tr key={id}>
              <td>{m.ships[id]}</td>
              <td className="num" data-label={valueLabel}>{fmtDecimal(spy ? getRaceShipStats(id).spyDefense : getRaceShipStats(id).defense)}</td>
              <td className="actions" data-label={t.count}>
                <NumberInput
                  wide
                  label={m.common.count(m.ships[id])}
                  value={enemy.ships[id] ?? 0}
                  onChange={(v) => setEnemy({ ships: { ...enemy.ships, [id]: v } })}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>{t.researchBuildings}</h3>
      {unknown.research && <p className="calc-unknown calc-research-unknown">{t.researchUnknown}</p>}
      <div className="inline calc-fields">
        {research.map((id) => (
          <label key={id}>
            {t.level(m.research[id].name)}{' '}
            <NumberInput label={t.level(m.research[id].name)} max={hasMasterLevels(id) ? undefined : RESEARCH[id].maxLevel} value={enemy.research[id]} onChange={(v) => setEnemy({ research: { ...enemy.research, [id]: v } })} />
          </label>
        ))}
        {buildings.map((id) => (
          <label key={id}>
            {m.buildings[id]}{' '}
            <NumberInput wide label={m.buildings[id]} value={enemy.buildings[id]} onChange={(v) => setEnemy({ buildings: { ...enemy.buildings, [id]: v } })} />
          </label>
        ))}
      </div>
    </>
  );
}

/** Geschätzte Verteidigung des Gegners und Größenschutz. */
export function DefenseSummary({
  sim,
  unknown,
  scoreFromGalaxy,
  enemyScore,
  ownQuadrants,
  enemyQuadrants,
  returning,
}: {
  sim: CombatSimulation;
  /** Phase 135: heimkehrende Flotten des Gegners bis zur eigenen Ankunft */
  returning: ReturningInfo;
  /** Schiffe oder Forschung im Bericht nicht aufgeklärt: die Werte sind eine Untergrenze */
  unknown: boolean;
  scoreFromGalaxy: boolean;
  enemyScore: number;
  ownQuadrants: number;
  enemyQuadrants: number;
}) {
  const { m, fmt, fmtPct, fmtDecimal } = useI18n();
  const t = m.calculator;
  return (
    <>
      <h3>{t.defenseTitle}</h3>
      {unknown && <p className="calc-unknown calc-defense-unknown">{t.defenseUnknown}</p>}
      <ReturningFleets info={returning} />
      <table className="kv calc-defense">
        <tbody>
          <tr>
            <th>{t.defensePower}</th>
            <td>
              <strong>{fmt(sim.defensePower)}</strong> <span className="dim">({t.range(fmt(sim.defenseMin), fmt(sim.defenseMax))})</span>
            </td>
          </tr>
          <tr><th>{t.fromShips}</th><td>{fmt(sim.defenseFromShips)}</td></tr>
          <tr><th>{t.fromQuadrants}</th><td>{fmt(sim.defenseFromQuadrants)}</td></tr>
          <tr><th>{t.defenseFactor}</th><td>{t.factor(fmtDecimal(sim.defenseMultiplier))}</td></tr>
          <tr>
            <th>{t.enemyScore}</th>
            <td>{scoreFromGalaxy ? t.scoreFromGalaxy(fmt(enemyScore)) : t.scoreEstimated(fmt(enemyScore))}</td>
          </tr>
          <tr>
            <th>{t.sizeProtection}</th>
            <td>{sim.sizeFactor < 1
                ? t.sizeValue(fmtPct(sim.sizeFactor), fmt(ownQuadrants), fmt(enemyQuadrants))
                : t.sizeNone(fmt(ownQuadrants), fmt(enemyQuadrants))}</td>
          </tr>
        </tbody>
      </table>
    </>
  );
}

/** Phase 135: was der Rechner über die Flotten des Gegners weiß. */
export type ReturningInfo =
  | { known: false }
  | {
      known: true;
      /** Flotten im Bericht insgesamt */
      total: number;
      fleets: number;
      ships: number;
      later: number;
      arrivalTick: number;
      /** Zusätzliche Verteidigung der heimkehrenden Flotten */
      extraDefense: number;
      /** Alter des Berichts in Ticks (null = unbekannt) */
      reportAge: number | null;
      on: boolean;
      onToggle: (on: boolean) => void;
    };

/** Flotten des Gegners unterwegs: unbekannt, keine, oder heimkehrend bis zur eigenen Ankunft (abschaltbar). */
function ReturningFleets({ info }: { info: ReturningInfo }) {
  const { m, fmt } = useI18n();
  const t = m.calculator;
  if (!info.known) return <p className="dim calc-returning">{t.fleetsUnknown}</p>;
  if (info.total === 0) return <p className="dim calc-returning">{t.fleetsNone}</p>;
  return (
    <div className="calc-returning">
      <button type="button" className={info.on ? 'toggle active' : 'toggle'} aria-pressed={info.on} onClick={() => info.onToggle(!info.on)}>
        <span aria-hidden="true">{info.on ? '☑' : '☐'}</span> {t.withReturning}
      </button>
      <p className={info.fleets > 0 && info.on ? 'warn' : 'dim'}>
        {info.fleets > 0
          ? t.returningFleets(fmt(info.fleets), fmt(info.ships), fmt(info.arrivalTick), fmt(info.extraDefense))
          : t.returningNone(fmt(info.arrivalTick))}
        {info.later > 0 && <> {t.returningLater(fmt(info.later))}</>}
        {info.reportAge !== null && info.reportAge > 0 && <> {t.reportAge(fmt(info.reportAge))}</>}
      </p>
    </div>
  );
}
