import { getRaceShipStats, getSpiesNeeded, type CombatProfile, type Empire, type ShipTypeId, type SpyMission, type SpySimulation } from '@quadrant-reign/game-core';
import { Icon } from '../../components/Icon';
import { NumberInput, Num, Panel } from '../../components/ui';
import { useI18n } from '../../i18n/I18nContext';
import { SPY_MISSIONS, type Fleet } from './state';

/** Phase 135: eigene Spione, Mission und je Spionagetyp die nötige Anzahl. */
export function SpiesPanel({
  me,
  enemy,
  agentTypes,
  spies,
  mission,
  setSpies,
  setMission,
  onAllHome,
  className,
}: {
  me: Empire;
  enemy: CombatProfile;
  agentTypes: readonly ShipTypeId[];
  spies: Fleet;
  mission: SpyMission;
  setSpies: (spies: Fleet) => void;
  setMission: (mission: SpyMission) => void;
  onAllHome: () => void;
  className?: string;
}) {
  const { m, fmt, fmtDecimal } = useI18n();
  const t = m.calculator;
  const recon = mission === 'recon';
  return (
    <Panel help="espionage" title={t.spiesTitle} wide className={className}>
      <div className="inline calc-fields">
        <label>
          {t.mission}{' '}
          <select value={mission} onChange={(e) => setMission(e.target.value as SpyMission)}>
            {SPY_MISSIONS.map((id) => (
              <option key={id} value={id}>
                {m.missions[id]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {agentTypes.length === 0 ? (
        <p className="dim">{t.noSpyTypes}</p>
      ) : (
        <table className="data calc-spies">
          <thead>
            <tr>
              <th>{t.ship}</th>
              <th className="num"><Icon name="spyAttack" label={t.spyAttackValue} /></th>
              <th className="num">{t.home}</th>
              <th>{t.send}</th>
              {recon && <th className="num">{t.neededFull}</th>}
              <th className="num">{t.neededMax}</th>
            </tr>
          </thead>
          <tbody>
            {agentTypes.map((id) => {
              const needed = getSpiesNeeded(me, enemy, id, mission);
              const pick = (n: number) => (
                <button type="button" title={t.neededTitle(fmt(n), m.ships[id])} aria-label={t.neededTitle(fmt(n), m.ships[id])} onClick={() => setSpies({ [id]: n })}>
                  {fmt(n)}
                </button>
              );
              return (
                <tr key={id}>
                  <td>{m.ships[id]}</td>
                  <td className="num" data-label={t.spyAttackValue}>{fmtDecimal(getRaceShipStats(id).spyAttack)}</td>
                  <td className="num" data-label={t.home}>{fmt(me.ships[id] ?? 0)}</td>
                  <td className="actions" data-label={t.send}>
                    <NumberInput wide label={m.common.count(m.ships[id])} value={spies[id] ?? 0} onChange={(v) => setSpies({ ...spies, [id]: v })} />
                  </td>
                  {recon && <td className="actions" data-label={t.neededFull}>{pick(needed.full)}</td>}
                  <td className="actions" data-label={t.neededMax}>{pick(needed.maxChance)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="dim small">{t.neededNote}</p>
      <div className="inline">
        <button type="button" onClick={onAllHome}>
          {t.allSpiesHome}
        </button>
        <button type="button" onClick={() => setSpies({})}>
          {t.clearSpies}
        </button>
      </div>
    </Panel>
  );
}

/** Phase 135: Ergebnis des Spionagerechners. */
export function SpyResultPanel({
  sim,
  mission,
  unknown,
  resourcesKnown,
  overHome,
  hasTarget,
  onSpy,
}: {
  sim: SpySimulation;
  mission: SpyMission;
  unknown: boolean;
  resourcesKnown: boolean;
  overHome: boolean;
  hasTarget: boolean;
  /** Spione und Mission ins Spionageformular der Galaxie übernehmen */
  onSpy: () => void;
}) {
  const { m, fmt, fmtPct, fmtSignedPct, fmtDecimal } = useI18n();
  const t = m.calculator;
  const destroyed = sim.sabotage ? Object.entries(sim.sabotage) as [ShipTypeId, number][] : [];
  return (
    <Panel title={t.resultTitle} className="calc-result calc-spy-result">
      {sim.spies === 0 ? (
        <p className="dim">{t.noSpies}</p>
      ) : (
        <>
          <p className="calc-verdict">
            {t.spyChance}: <strong>{fmtPct(sim.successChance)}</strong>
          </p>
          {unknown && <p className="calc-unknown">{t.spyDefenseUnknown}</p>}
          {overHome && <p className="warn">{t.moreThanHome}</p>}
          <table className="kv calc-spy-values">
            <tbody>
              <tr><th>{t.spyAttackPower}</th><td>{fmt(sim.attackPower)}</td></tr>
              <tr><th>{t.spyDefensePower}</th><td>{fmt(sim.defensePower)}</td></tr>
              {sim.interceptChance > 0 && (
                <tr><th>{t.intercept}</th><td>{t.interceptValue(fmtPct(sim.interceptChance), fmtPct(sim.rawChance))}</td></tr>
              )}
              {sim.reconLevel && (
                <tr><th>{t.spyReconLevel}</th><td>{m.reports.reconLevels[sim.reconLevel]}</td></tr>
              )}
              <tr><th>{t.spyLossesSuccess}</th><td>{fmt(sim.lossesOnSuccess)}</td></tr>
              <tr><th>{t.spyLossesFailure}</th><td>{fmt(sim.lossesOnFailure)}</td></tr>
              <tr><th>{t.spyLossesExpected}</th><td>{fmtDecimal(sim.expectedLosses)}</td></tr>
              {mission === 'theft' && (
                <tr>
                  <th>{t.spyTheft}</th>
                  <td>
                    {sim.theft ? (
                      <>
                        <Num value={sim.theft.credits} /> {m.common.creditsShort} · <Num value={sim.theft.titanium} /> {m.common.titaniumShort} · <Num value={sim.theft.nexium} /> {m.common.nexiumShort}
                        {sim.theftBonus > 0 && <> {t.spyTheftBonus(fmtSignedPct(sim.theftBonus))}</>}
                      </>
                    ) : (
                      <span className="dim">{resourcesKnown ? '–' : t.plunderUnknown}</span>
                    )}
                  </td>
                </tr>
              )}
              {mission === 'sabotage' && (
                <tr>
                  <th>{t.spySabotage}</th>
                  <td>
                    {destroyed.length === 0 ? (
                      <span className="dim">{t.spySabotageNone}</span>
                    ) : (
                      destroyed.map(([id, n]) => m.common.countOf(fmt(n), m.ships[id])).join(', ')
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </>
      )}
      <div className="inline calc-to-attack">
        <button type="button" className="primary" onClick={onSpy} disabled={!hasTarget || sim.spies === 0}>
          {t.toSpy}
        </button>
        {!hasTarget && <span className="dim small">{t.toAttackNoTarget}</span>}
        {hasTarget && overHome && <span className="dim small">{t.toSpyCapped}</span>}
      </div>
      <p className="dim small">{t.spyNote}</p>
    </Panel>
  );
}
