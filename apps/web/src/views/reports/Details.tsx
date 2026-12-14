import {
  areAllied,
  BUILDING_IDS,
  getForceRatio,
  getIntelLevel,
  getReportOpponent,
  RESEARCH_IDS,
  SIEGE_LOSS_FACTOR,
  type CombatBreakdown,
  type CombatReport,
  type EmpireId,
  type GameEvent,
  type PlayerView,
  type PowerBreakdown,
} from '@quadrant-reign/game-core';
import type { GameApi } from '../../game/useGame';
import { estimateDefense, estimateSpyDefense, isLowerBound } from '../../game/intel';
import { attackerLossesText, combatExtraRows, combatReportText, empireName, plainEmpireName, shipList, SHIP_KINDS } from '../../game/text';
import { useI18n } from '../../i18n/I18nContext';
import { AllianceTag } from '../../components/AllianceTag';
import { Emblem } from '../../components/Emblem';
import { ReconActions, ShareActions } from './ShareActions';

/** Zusammensetzung einer Kampfkraft: Schiffe (+ Grundverteidigung) · Boni (einzeln nur für die eigene Seite) · Zufall. */
function PowerParts({ power }: { power: PowerBreakdown }) {
  const { m, fmt, fmtDecimal, fmtSignedPct } = useI18n();
  const t = m.reports;
  const parts = [t.powerShips(fmt(power.ships))];
  if (power.base > 0) parts.push(t.powerBase(fmt(power.base)));
  let bonus = t.powerBonus(fmtSignedPct(power.bonus));
  if (power.parts) bonus += ` (${t.powerParts(fmtSignedPct(power.parts.research), fmtSignedPct(power.parts.scouts))}${power.parts.command ? t.powerCommand(fmtSignedPct(power.parts.command)) : ''})`;
  parts.push(bonus, t.powerLuck(fmtDecimal(power.luck)));
  return <span className="power-parts">{parts.join(' · ')}</span>;
}

/** Kräfteverhältnis: genau für den Verteidiger, als grobe Stufe für den Angreifer (Phase 65). */
function RatioRow({ report }: { report: CombatReport }) {
  const { m, fmtDecimal } = useI18n();
  const t = m.reports;
  const defense = report.defensePower;
  let value: string;
  if (defense === undefined) value = report.forceTier ? t.forceTier(t.forceTiers[report.forceTier]) : '–';
  else if (report.attackPower === defense) value = t.ratioEqual;
  else {
    const ratio = getForceRatio(report.attackPower, defense);
    value = t.ratioValue(Number.isFinite(ratio) ? fmtDecimal(ratio) : '∞', report.attackPower > defense);
  }
  return (
    <tr>
      <th>{t.ratio}</th>
      <td data-testid="combat-ratio">{value}</td>
    </tr>
  );
}

/** Aufschlüsselung der Kräfte, Kräfteverhältnis und eigene Verlustquote (Phase 49). */
function CombatBreakdownRows({ report, breakdown, role }: { report: CombatReport; breakdown: CombatBreakdown; role: 'attacker' | 'defender' }) {
  const { m, fmt, fmtPct } = useI18n();
  const t = m.reports;
  const own = role === 'attacker' ? breakdown.attack : breakdown.defense;
  return (
    <>
      <tr>
        <th>{t.attackPower}</th>
        <td>
          <strong>{fmt(report.attackPower)}</strong> = <PowerParts power={breakdown.attack} />
        </td>
      </tr>
      {report.defensePower !== undefined && breakdown.defense && (
        <tr>
          <th>{t.defensePower}</th>
          <td>
            <strong>{fmt(report.defensePower)}</strong> = <PowerParts power={breakdown.defense} />
          </td>
        </tr>
      )}
      <RatioRow report={report} />
      {own?.lossRate !== undefined && (
        <tr>
          <th>{t.ownLossRate}</th>
          <td>{t.ownLossRateValue(fmtPct(own.lossRate))}</td>
        </tr>
      )}
    </>
  );
}

/** Name eines Imperiums mit Wappen (Phase 67) und Allianz-Kürzel als Knopf (0.97.1); unbekannte IDs nur als Text */
function EmpireTag({ view, id }: { view: PlayerView; id: EmpireId }) {
  const empire = view.empires[id];
  return (
    <span className="empire-tag">
      {empire && <Emblem emblem={empire.emblem} size={24} />} {plainEmpireName(view, id)}
      <AllianceTag view={view} empireId={id} />
    </span>
  );
}

export function Details({ view, event, archived = false, game }: { view: PlayerView; event: GameEvent; archived?: boolean; game?: GameApi }) {
  const i18n = useI18n();
  const { m, fmt, fmtPct } = i18n;
  const t = m.reports;
  if (event.type === 'COMBAT') {
    const r = event.report;
    return (
      <>
      <table className="kv">
        <tbody>
          <tr>
            <th>{t.attacker}</th>
            <td>{r.attackerId === null ? <span className="dim">{t.cloakedAttacker}</span> : <EmpireTag view={view} id={r.attackerId} />}</td>
          </tr>
          {r.cloaked && <tr><th>{t.cloaked}</th><td>{event.role === 'attacker' ? t.cloakedOwn : t.cloakedEnemy}</td></tr>}
          <tr><th>{t.defender}</th><td><EmpireTag view={view} id={r.defenderId} /></td></tr>
          {event.breakdown ? (
            <CombatBreakdownRows report={r} breakdown={event.breakdown} role={event.role} />
          ) : (
            r.defensePower !== undefined ? (
              <tr><th>{t.power}</th><td>{t.powerVs(fmt(r.attackPower), fmt(r.defensePower))}</td></tr>
            ) : (
              <>
                <tr><th>{t.attackPower}</th><td>{fmt(r.attackPower)}</td></tr>
                <RatioRow report={r} />
              </>
            )
          )}
          <tr><th>{t.attackerLosses}</th><td>{attackerLossesText(i18n, r)}</td></tr>
          {event.survivors && (
            <tr>
              <th>{t.fleetReturn}</th>
              <td>
                {event.returnTick !== undefined ? t.fleetReturnValue(shipList(i18n, event.survivors), fmt(event.returnTick)) : t.fleetNoReturn}
              </td>
            </tr>
          )}
          <tr><th>{t.defenderLosses}</th><td>{shipList(i18n, r.defenderLosses)}</td></tr>
          <tr><th>{t.conquered}</th><td>{fmt(r.quadrantsConquered)}</td></tr>
          {combatExtraRows(i18n, r).map((row) => (
            <tr key={row.key}>
              <th>{row.label}</th>
              <td>
                {row.key === 'defenderSiege' && r.defenderSiege !== undefined ? (
                  <>
                    <span className={`siege siege-${r.defenderSiege}`}>{m.galaxy.siegeLevels[r.defenderSiege]}</span>{' '}
                    {t.siegeValue(fmtPct(SIEGE_LOSS_FACTOR[r.defenderSiege]))}
                  </>
                ) : (
                  row.value
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {event.breakdown && <p className="dim small">{t.breakdownHint}</p>}
      {r.forceTier && r.defensePower === undefined && <p className="dim small">{t.forceTierHint}</p>}
      <ShareActions
        text={combatReportText(i18n, view, event)}
        title={t.shareCombatTitle(empireName(view, getReportOpponent(event) ?? r.defenderId))}
        copiedNote={t.copiedCombat}
      />
      </>
    );
  }
  if (event.type === 'SPY_REPORT') {
    const r = event.report;
    // Geschätzte Kräfte des Ziels aus diesem Bericht (dieselben Formeln wie Angriffsformular und Kampfrechner)
    const target = view.empires[r.targetId];
    const known = r.intel ? { tick: event.tick, intel: r.intel } : null;
    // Fehlen Schiffe oder Forschung (Berichtsstufe, Phase 63), ist die Schätzung nur eine Untergrenze
    const estimate = (n: number) => (known && isLowerBound(known) ? t.estimateAtLeast(fmt(n)) : t.estimateValue(fmt(n)));
    const researchList = (levels: Record<string, number>) => {
      const parts = RESEARCH_IDS.filter((id) => (levels[id] ?? 0) > 0).map((id) => t.researchValue(m.research[id].name, fmt(levels[id]!)));
      return parts.length > 0 ? parts.join(', ') : m.common.none;
    };
    return (
      <>
      <table className="kv">
        <tbody>
          <tr><th>{t.target}</th><td><EmpireTag view={view} id={r.targetId} /></td></tr>
          <tr><th>{t.spies}</th><td>{t.spiesSentLost(fmt(r.spiesSent), fmt(r.spiesLost))}</td></tr>
          {r.intercepted && <tr><th>{t.intercepted}</th><td data-testid="spy-intercepted">{t.interceptedValue}</td></tr>}
          {r.sent && <tr><th>{t.spiesSent}</th><td>{shipList(i18n, r.sent)}</td></tr>}
          {r.lost && r.spiesLost > 0 && <tr><th>{t.spiesLost}</th><td>{shipList(i18n, r.lost)}</td></tr>}
          {r.returnTick !== undefined && (
            <tr><th>{t.spiesReturn}</th><td>{t.spiesReturnValue(fmt(r.spiesSent - r.spiesLost), fmt(r.returnTick))}</td></tr>
          )}
          {r.sent && r.spiesLost === r.spiesSent && <tr><th>{t.spiesReturn}</th><td>{t.spiesNoReturn}</td></tr>}
          {r.stolen && <tr><th>{t.loot}</th><td>{t.resourcesValue(fmt(r.stolen.credits), fmt(r.stolen.titanium), r.stolen.nexium ? fmt(r.stolen.nexium) : undefined)}</td></tr>}
          {r.bunkerBypass ? <tr><th>{t.bunkerBypassRow}</th><td>{t.bunkerBypass(i18n.fmtPct(r.bunkerBypass))}</td></tr> : null}
          {r.destroyed && <tr><th>{t.destroyed}</th><td>{shipList(i18n, r.destroyed)}</td></tr>}
          {r.intel && (
            <>
              <tr><th>{t.reconLevel}</th><td>{t.reconLevels[getIntelLevel(r.intel)]}</td></tr>
              <tr><th>{t.resources}</th><td>{t.resourcesValue(fmt(r.intel.resources.credits), fmt(r.intel.resources.titanium), r.intel.resources.nexium === undefined ? undefined : fmt(r.intel.resources.nexium))}</td></tr>
              <tr><th>{t.quadrants}</th><td>{fmt(r.intel.quadrants)}</td></tr>
              {target && (
                <>
                  <tr><th>{t.estimatedDefense}</th><td>{estimate(estimateDefense(target, known!))}</td></tr>
                  <tr><th>{t.estimatedSpyDefense}</th><td>{estimate(estimateSpyDefense(target, known!))}</td></tr>
                </>
              )}
              <tr>
                <th>{t.buildings}</th>
                <td>{BUILDING_IDS.map((b) => m.common.countOf(fmt(r.intel!.buildings[b]), m.buildings[b])).join(', ')}</td>
              </tr>
              {r.intel.ships ? (
                SHIP_KINDS.map((kind) => (
                  <tr key={kind}><th>{m.common.shipKinds[kind]}</th><td>{shipList(i18n, r.intel!.ships!, kind)}</td></tr>
                ))
              ) : (
                <tr><th>{t.shipsRow}</th><td className="dim">{t.notRevealed}</td></tr>
              )}
              <tr>
                <th>{t.research}</th>
                {r.intel.research ? <td>{researchList(r.intel.research)}</td> : <td className="dim">{t.notRevealed}</td>}
              </tr>
              {r.intel.fleets && (
                <tr>
                  <th>{t.fleetsRow}</th>
                  <td data-testid="intel-fleets">
                    {r.intel.fleets.length === 0 ? (
                      t.noFleets
                    ) : (
                      <ul className="intel-fleets">
                        {r.intel.fleets.map((f, i) => {
                          const other = f.targetId === view.self.id ? t.fleetYou : empireName(view, f.targetId);
                          const threat = f.phase === 'outbound' && (f.targetId === view.self.id || areAllied(view, view.self.id, f.targetId));
                          return (
                            <li key={i} className={threat ? 'bad' : undefined}>
                              <strong>{f.mission ? t.fleetSpies(m.missions[f.mission]) : t.fleetAttack}</strong>{' '}
                              {f.phase === 'outbound' ? t.fleetOutbound(other, fmt(f.arrivalTick)) : t.fleetReturning(other, fmt(f.arrivalTick))}
                              {': '}
                              {shipList(i18n, f.ships)}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </td>
                </tr>
              )}
            </>
          )}
        </tbody>
      </table>
      {r.intel && <ReconActions view={view} event={event} archived={archived} game={game} />}
      </>
    );
  }
  if (event.type === 'SPY_INCIDENT') {
    return (
      <table className="kv">
        <tbody>
          {event.success && event.attackerId && (
            <tr><th>{t.tracedAttacker}</th><td><EmpireTag view={view} id={event.attackerId} /></td></tr>
          )}
          {event.intercepted && <tr><th>{t.intercepted}</th><td>{t.interceptedOwn}</td></tr>}
          {event.spiesSent !== undefined && event.spiesLost !== undefined && (
            <tr><th>{t.enemySpies}</th><td>{t.enemySpiesValue(fmt(event.spiesSent), fmt(event.spiesLost))}</td></tr>
          )}
          {event.sent && <tr><th>{t.enemySpiesSent}</th><td>{shipList(i18n, event.sent)}</td></tr>}
          {event.lost && (event.spiesLost ?? 0) > 0 && <tr><th>{t.enemySpiesKilled}</th><td>{shipList(i18n, event.lost)}</td></tr>}
          {event.stolen && <tr><th>{t.stolen}</th><td>{t.resourcesValue(fmt(event.stolen.credits), fmt(event.stolen.titanium), event.stolen.nexium ? fmt(event.stolen.nexium) : undefined)}</td></tr>}
          {event.destroyed && <tr><th>{t.destroyed}</th><td>{shipList(i18n, event.destroyed)}</td></tr>}
        </tbody>
      </table>
    );
  }
  return null;
}
