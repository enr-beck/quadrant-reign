import { BUILDING_IDS, COMBAT_RANDOM_VARIANCE, countShips, EMBER_BOMBER_MIN_SCORE_RATIO, type CombatSimulation } from '@quadrant-reign/game-core';
import { Panel } from '../../components/ui';
import { resourcesText, shipList } from '../../game/text';
import { useI18n } from '../../i18n/I18nContext';

/** Siegchance, erwarteter Ausgang und Übernahme ins Angriffsformular. */
export function ResultPanel({
  sim,
  hasFleet,
  ownQuadrants,
  enemyQuadrants,
  hasTarget,
  overHome,
  onAttack,
}: {
  sim: CombatSimulation;
  hasFleet: boolean;
  ownQuadrants: number;
  enemyQuadrants: number;
  hasTarget: boolean;
  overHome: boolean;
  onAttack: () => void;
}) {
  const i18n = useI18n();
  const { m, fmt, fmtPct } = i18n;
  const t = m.calculator;
  const verdict = sim.winChance >= 1 ? 'sure' : sim.winChance >= 0.5 ? 'likely' : sim.winChance > 0 ? 'unlikely' : 'none';
  const { aftermath } = sim;
  const won = sim.expected.attackerWon;
  const burned = BUILDING_IDS.filter((b) => (aftermath.buildingsBurned[b] ?? 0) > 0)
    .map((b) => m.common.countOf(fmt(aftermath.buildingsBurned[b]!), m.buildings[b]))
    .join(', ');
  const verdictTone = verdict === 'sure' ? 'good' : verdict === 'none' ? 'bad' : 'warn';
  return (
    <Panel title={t.resultTitle} wide>
      {!hasFleet ? (
        <p className="dim">{t.noFleet}</p>
      ) : (
        <>
          <p className="calc-verdict">
            <strong className={verdictTone}>{t.verdicts[verdict]}</strong> · {t.winChance} <strong className={verdictTone}>{fmtPct(sim.winChance)}</strong>
          </p>
          <table className="kv calc-result">
            <tbody>
              <tr>
                <th>{t.attackPower}</th>
                <td>
                  <strong>{fmt(sim.attackPower)}</strong> <span className="dim">({t.range(fmt(sim.attackMin), fmt(sim.attackMax))})</span>
                </td>
              </tr>
              <tr>
                <th>{t.defensePower}</th>
                <td>
                  <strong>{fmt(sim.defensePower)}</strong> <span className="dim">({t.range(fmt(sim.defenseMin), fmt(sim.defenseMax))})</span>
                </td>
              </tr>
            </tbody>
          </table>
          <h3>{t.expected(sim.expected.attackerWon ? t.outcomeWon : t.outcomeLost)}</h3>
          <table className="kv calc-expected">
            <tbody>
              <tr><th>{t.ownLosses}</th><td>{shipList(i18n, sim.expected.attackerResult.losses)}</td></tr>
              <tr>
                <th>{t.enemyLosses}</th>
                <td>
                  {shipList(i18n, sim.expected.defenderResult.losses)}
                  {sim.expected.defenderResult.sheltered > 0 && <span className="dim"> · {t.sheltered(fmt(sim.expected.defenderResult.sheltered))}</span>}
                </td>
              </tr>
              <tr><th>{t.conquered}</th><td>{fmt(sim.expected.quadrantsConquered)}</td></tr>
              {sim.expected.attackerSalvaged > 0 && (
                <tr><th>{t.salvaged}</th><td>{t.salvagedValue(fmt(sim.expected.attackerSalvaged))}</td></tr>
              )}
              {countShips(aftermath.recovered) > 0 && (
                <tr className="calc-recovered">
                  <th>{won ? t.recoveredOwn : t.recoveredEnemy}</th>
                  <td>{shipList(i18n, aftermath.recovered)}</td>
                </tr>
              )}
              {countShips(aftermath.assimilated) > 0 && (
                <tr className="calc-assimilated">
                  <th>{won ? t.assimilatedOwn : t.assimilatedEnemy}</th>
                  <td>{shipList(i18n, aftermath.assimilated)}</td>
                </tr>
              )}
              {(aftermath.plundered || aftermath.plunderUnknown) && (
                <tr className="calc-plundered">
                  <th>{t.plundered}</th>
                  <td>{aftermath.plundered ? resourcesText(i18n, aftermath.plundered) : <span className="dim">{t.plunderUnknown}</span>}</td>
                </tr>
              )}
              {(aftermath.scorch > 0 || aftermath.scorchBlocked) && (
                <tr className="calc-scorched">
                  <th>{t.scorched}</th>
                  <td>
                    {aftermath.scorchBlocked ? (
                      <span className="dim">{t.scorchBlocked(fmtPct(EMBER_BOMBER_MIN_SCORE_RATIO))}</span>
                    ) : burned !== '' ? (
                      burned
                    ) : (
                      t.scorchCount(fmt(aftermath.scorch))
                    )}
                  </td>
                </tr>
              )}
              {sim.sizeFactor < 1 && (
                <tr><th>{t.sizeProtection}</th><td>{t.sizeValue(fmtPct(sim.sizeFactor), fmt(ownQuadrants), fmt(enemyQuadrants))}</td></tr>
              )}
            </tbody>
          </table>
        </>
      )}
      <div className="inline calc-to-attack">
        <button type="button" className="primary" onClick={onAttack} disabled={!hasTarget || !hasFleet}>
          {t.toAttack}
        </button>
        {!hasTarget && <span className="dim small">{t.toAttackNoTarget}</span>}
        {hasTarget && overHome && <span className="dim small">{t.toAttackCapped}</span>}
      </div>
      <p className="dim small">{t.note(fmtPct(COMBAT_RANDOM_VARIANCE))}</p>
    </Panel>
  );
}
