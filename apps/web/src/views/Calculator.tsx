import { useEffect, useState } from 'react';
import {
  emptyCombatProfile,
  getEmpireScore,
  getMinimumFleetForSureWin,
  getRaceShipStats,
  getRaceShipTypes,
  intelToProfile,
  parseIntel,
  RACE_IDS,
  SHIPS,
  simulateCombat,
  COMBAT_RANDOM_VARIANCE,
  type BuildingId,
  type CombatProfile,
  type EmpireId,
  type IntelSnapshot,
  type PlayerView,
  type RaceId,
  type ResearchId,
  type ShipCounts,
  type ShipTypeId,
  type SiegeStatus,
} from '@quadrant-reign/game-core';
import { Icon } from '../components/Icon';
import { NumberInput, Panel } from '../components/ui';
import { attackSub, setAttackDraft } from '../game/attackDraft';
import { reconReports } from '../game/intel';
import { parseReportText } from '../game/reportText';
import { shipList } from '../game/text';
import type { GameApi } from '../game/useGame';
import { findStashedReport } from '../game/reportStash';
import { useI18n } from '../i18n/I18nContext';
import type { Navigate } from '../tabs';

/** Kampfrelevante Forschung und Einrichtungen des Verteidigers (Auswahl der Eingabefelder). */
const DEFENDER_RESEARCH: readonly ResearchId[] = ['defenseBelt', 'reinforcedShields'];
const DEFENDER_BUILDINGS: readonly BuildingId[] = ['scoutStation', 'undergroundHangar'];
const SIEGE_LEVELS: readonly SiegeStatus[] = ['white', 'yellow', 'red'];

type Fleet = Partial<Record<ShipTypeId, number>>;
type Message = { tone: 'good' | 'warn'; lines: string[] };

interface CalcState {
  enemy: CombatProfile;
  siege: SiegeStatus;
  fleet: Fleet;
  /** Bericht, aus dem der Gegner stammt (für die Auswahlliste) */
  sourceEventId: number | null;
  /** Ziel-Imperium, falls bekannt (für die Übernahme ins Angriffsformular) */
  targetId: EmpireId | null;
  /** Spieler, zu dem der Stand gehört (anderes Imperium → neu beginnen) */
  playerId: EmpireId;
}

/** Stand über Reiterwechsel hinweg (nur im Speicher, nicht im Spielstand). */
let saved: CalcState | null = null;

/** Eigene Kampfschiffe, die angreifen können (Schiffe ohne Angriff tragen zum Sieg nichts bei). */
const attackTypes = (race: RaceId): ShipTypeId[] => getRaceShipTypes(race).filter((id) => SHIPS[id].kind === 'combat' && SHIPS[id].attack > 0);

const homeFleet = (view: PlayerView): Fleet => {
  const fleet: Fleet = {};
  for (const id of attackTypes(view.self.race)) fleet[id] = view.self.ships[id] ?? 0;
  return fleet;
};

function initialState(view: PlayerView): CalcState {
  if (saved && saved.playerId === view.playerId) return saved;
  const otherRace = RACE_IDS.find((r) => r !== view.self.race) ?? view.self.race;
  return { enemy: emptyCombatProfile(otherRace), siege: 'white', fleet: {}, sourceEventId: null, targetId: null, playerId: view.playerId };
}

export function Calculator({ game, navigate, sub }: { game: GameApi; navigate: Navigate; sub?: string }) {
  const i18n = useI18n();
  const { m, fmt, fmtPct, fmtDecimal } = i18n;
  const t = m.calculator;
  const { view } = game;
  const me = view.self;
  const reports = reconReports(view);

  const [state, setState] = useState<CalcState>(() => initialState(view));
  const [pasted, setPasted] = useState('');
  const [message, setMessage] = useState<Message | null>(null);
  /** Hinweis nach „Mindestflotte“, wenn die Schiffe daheim nicht reichen */
  const [minimumShort, setMinimumShort] = useState(false);
  useEffect(() => {
    saved = state;
  }, [state]);

  const { enemy, siege, fleet } = state;
  const update = (patch: Partial<CalcState>) => {
    if (patch.fleet) setMinimumShort(false);
    setState((s) => ({ ...s, ...patch }));
  };
  const setEnemy = (patch: Partial<CombatProfile>) => setState((s) => ({ ...s, enemy: { ...s.enemy, ...patch }, sourceEventId: null }));

  /** Bekanntes fremdes Imperium (sonst undefined) */
  const knownTarget = (id: EmpireId | undefined) => (id !== undefined && id !== view.playerId ? view.empires[id] : undefined);

  const applySnapshot = (snapshot: IntelSnapshot, eventId: number | null, lines: string[]) => {
    const target = knownTarget(snapshot.targetId);
    setState((s) => ({ ...s, enemy: intelToProfile(snapshot), siege: target?.siege ?? 'white', sourceEventId: eventId, targetId: target?.id ?? null }));
    // Nicht aufgeklärte Schiffe oder Forschung (Phase 63) stehen auf 0
    setMessage({ tone: 'good', lines: snapshot.ships && snapshot.research ? lines : [...lines, t.loadedPartial] });
  };

  const loadReport = (eventId: number) => {
    // Ältere Berichte aus dem Archiv übergibt „Berichte“ (Phase 66)
    const report = reports.find((r) => r.eventId === eventId) ?? findStashedReport(eventId);
    if (!report) return;
    applySnapshot(report.snapshot, eventId, [t.loaded(view.empires[report.targetId]?.name ?? t.unknownEmpire, fmt(report.tick))]);
  };

  // Aufruf über die Adresse (#calculator/<Bericht>): diesen Bericht übernehmen
  useEffect(() => {
    if (sub !== undefined && /^\d+$/.test(sub)) loadReport(Number(sub));
    // nur beim Wechsel des Unterziels
  }, [sub]);

  const applyPaste = () => {
    const code = parseIntel(pasted);
    if (code.ok) {
      const name = code.intel.targetId !== undefined ? view.empires[code.intel.targetId]?.name : undefined;
      const lines = [name !== undefined && code.intel.tick !== undefined ? t.loaded(name, fmt(code.intel.tick)) : t.loadedCode];
      if (code.unknown.length > 0) lines.push(t.pasteUnknown(code.unknown.join(', ')));
      applySnapshot(code.intel, null, lines);
      return;
    }
    if (code.reason !== 'NOT_FOUND') {
      setMessage({ tone: 'warn', lines: [code.reason === 'UNSUPPORTED_VERSION' ? t.pasteUnsupported : t.pasteInvalid] });
      return;
    }
    const parsed = parseReportText(pasted, view);
    if (!parsed) {
      setMessage({ tone: 'warn', lines: [t.pasteNotFound] });
      return;
    }
    const base = emptyCombatProfile(parsed.race ?? enemy.race);
    const next: CombatProfile = {
      race: base.race,
      quadrants: parsed.quadrants ?? enemy.quadrants,
      ships: parsed.ships,
      buildings: { ...base.buildings, ...parsed.buildings },
      research: { ...base.research, ...parsed.research },
    };
    const parts = [
      parsed.race !== undefined ? t.pasteParts.race : null,
      parsed.quadrants !== undefined ? t.pasteParts.quadrants : null,
      Object.keys(parsed.ships).length > 0 ? t.pasteParts.ships : null,
      Object.keys(parsed.buildings).length > 0 ? t.pasteParts.buildings : null,
      Object.keys(parsed.research).length > 0 ? t.pasteParts.research : null,
    ].filter((p): p is string => p !== null);
    const target = knownTarget(parsed.targetId);
    setState((s) => ({ ...s, enemy: next, siege: target?.siege ?? s.siege, sourceEventId: null, targetId: target?.id ?? null }));
    setMessage({ tone: 'warn', lines: [t.pasteText(parts.join(', ')), ...(parsed.raceConflict ? [t.raceConflict] : [])] });
  };

  /** Schiffe, die zur Rasse passen (die anderer Rassen fallen weg) */
  const shipsOfRace = (race: RaceId): ShipCounts => {
    const ships: ShipCounts = {};
    for (const id of getRaceShipTypes(race)) if ((enemy.ships[id] ?? 0) > 0) ships[id] = enemy.ships[id]!;
    return ships;
  };
  const changeRace = (race: RaceId) => {
    const target = knownTarget(state.targetId ?? undefined);
    setState((s) => ({
      ...s,
      enemy: { ...s.enemy, race, ships: shipsOfRace(race) },
      sourceEventId: null,
      // Ein Ziel anderer Rasse passt nicht mehr zur Eingabe
      targetId: target && target.race === race ? target.id : null,
    }));
  };
  const chooseTarget = (id: string) => {
    const target = knownTarget(id === '' ? undefined : id);
    if (!target) {
      update({ targetId: null });
      return;
    }
    setState((s) => ({ ...s, targetId: target.id, siege: target.siege, enemy: { ...s.enemy, race: target.race, ships: shipsOfRace(target.race) } }));
  };
  const targetOptions = Object.values(view.empires)
    .filter((e) => e.id !== view.playerId)
    .sort((a, b) => a.name.localeCompare(b.name));
  const toAttack = () => {
    if (state.targetId === null) return;
    setAttackDraft(state.targetId, fleetShips);
    navigate('galaxy', attackSub(state.targetId));
  };

  const enemyShipTypes = getRaceShipTypes(enemy.race).filter((id) => SHIPS[id].kind === 'combat' || SHIPS[id].defense > 0);
  const ownTypes = attackTypes(me.race);
  const fleetShips: ShipCounts = {};
  for (const id of ownTypes) if ((fleet[id] ?? 0) > 0) fleetShips[id] = fleet[id]!;
  const hasFleet = Object.keys(fleetShips).length > 0;
  const overHome = ownTypes.some((id) => (fleet[id] ?? 0) > (me.ships[id] ?? 0));
  // Punkte für den Größenschutz: eigene aus der Galaxie, die des Gegners aus der Galaxie oder geschätzt aus den Eingaben
  const targetEmpire = state.targetId !== null ? view.empires[state.targetId] : undefined;
  const ownScore = view.empires[view.playerId]?.score ?? getEmpireScore(me);
  const enemyScore = targetEmpire?.score ?? getEmpireScore({ ...enemy, fleets: [] });
  const sim = simulateCombat(me, enemy, fleetShips, { siege, attackerScore: ownScore, defenderScore: enemyScore });
  const chooseMinimum = () => {
    const minimum = getMinimumFleetForSureWin(me, enemy, me.ships);
    update({ fleet: minimum.fleet });
    setMinimumShort(!minimum.sufficient);
  };

  const verdict = sim.winChance >= 1 ? 'sure' : sim.winChance >= 0.5 ? 'likely' : sim.winChance > 0 ? 'unlikely' : 'none';
  const verdictTone = verdict === 'sure' ? 'good' : verdict === 'none' ? 'bad' : 'warn';

  return (
    <div className="grid calculator">
      <Panel title={t.enemyTitle} wide>
        <div className="calc-source">
          <label>
            <span>{t.source}</span>
            <select
              value={state.sourceEventId ?? ''}
              disabled={reports.length === 0}
              onChange={(e) => e.target.value !== '' && loadReport(Number(e.target.value))}
            >
              <option value="">{reports.length === 0 ? t.noReports : t.sourcePick}</option>
              {reports.map((r) => (
                <option key={r.eventId} value={r.eventId}>
                  {t.sourceOption(fmt(r.tick), view.empires[r.targetId]?.name ?? t.unknownEmpire)}
                </option>
              ))}
            </select>
          </label>
          <label className="calc-paste">
            <span>{t.paste}</span>
            <textarea rows={3} value={pasted} placeholder={t.pastePlaceholder} onChange={(e) => setPasted(e.target.value)} />
          </label>
          <button type="button" onClick={applyPaste} disabled={pasted.trim() === ''}>
            {t.pasteApply}
          </button>
          {message && (
            <div className={message.tone === 'good' ? 'calc-message good' : 'calc-message notice'} role="status">
              {message.lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          )}
        </div>

        <div className="inline calc-fields">
          <label>
            {t.target}{' '}
            <select value={state.targetId ?? ''} onChange={(e) => chooseTarget(e.target.value)}>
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
            <select value={enemy.race} onChange={(e) => changeRace(e.target.value as RaceId)}>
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
          <label>
            {t.siege}{' '}
            <select value={siege} onChange={(e) => update({ siege: e.target.value as SiegeStatus })}>
              {SIEGE_LEVELS.map((s) => (
                <option key={s} value={s}>
                  {m.galaxy.siegeLevels[s]}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => setState((s) => ({ ...s, enemy: emptyCombatProfile(s.enemy.race), siege: 'white', sourceEventId: null, targetId: null }))}>
            {t.clearEnemy}
          </button>
        </div>

        <table className="data calc-enemy-ships">
          <thead>
            <tr>
              <th>{t.ship}</th>
              <th className="num"><Icon name="defense" label={t.defenseValue} /></th>
              <th>{t.count}</th>
            </tr>
          </thead>
          <tbody>
            {enemyShipTypes.map((id) => (
              <tr key={id}>
                <td>{m.ships[id]}</td>
                <td className="num" data-label={t.defenseValue}>{fmtDecimal(getRaceShipStats(id).defense)}</td>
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
        <div className="inline calc-fields">
          {DEFENDER_RESEARCH.map((id) => (
            <label key={id}>
              {t.level(m.research[id].name)}{' '}
              <NumberInput label={t.level(m.research[id].name)} value={enemy.research[id]} onChange={(v) => setEnemy({ research: { ...enemy.research, [id]: v } })} />
            </label>
          ))}
          {DEFENDER_BUILDINGS.map((id) => (
            <label key={id}>
              {m.buildings[id]}{' '}
              <NumberInput wide label={m.buildings[id]} value={enemy.buildings[id]} onChange={(v) => setEnemy({ buildings: { ...enemy.buildings, [id]: v } })} />
            </label>
          ))}
        </div>

        <h3>{t.defenseTitle}</h3>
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
              <td>{targetEmpire ? t.scoreFromGalaxy(fmt(enemyScore)) : t.scoreEstimated(fmt(enemyScore))}</td>
            </tr>
            <tr>
              <th>{t.sizeProtection}</th>
              <td>{sim.sizeFactor < 1 ? t.sizeValue(fmtPct(sim.sizeFactor), fmt(ownScore)) : t.sizeNone(fmt(ownScore))}</td>
            </tr>
          </tbody>
        </table>
      </Panel>

      <Panel title={t.fleetTitle} wide>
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
              const have = me.ships[id] ?? 0;
              const extra = sim.extraForSureWin[id];
              return (
                <tr key={id}>
                  <td>{m.ships[id]}</td>
                  <td className="num" data-label={t.attackValue}>{fmtDecimal(getRaceShipStats(id).attack)}</td>
                  <td className="num" data-label={t.home}>{fmt(have)}</td>
                  <td className="actions" data-label={t.send}>
                    <NumberInput wide label={m.common.count(m.ships[id])} value={fleet[id] ?? 0} onChange={(v) => update({ fleet: { ...fleet, [id]: v } })} />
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
                        onClick={() => update({ fleet: { ...fleet, [id]: (fleet[id] ?? 0) + extra } })}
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
          <button type="button" title={t.minimumFleetTitle} onClick={chooseMinimum}>
            {t.minimumFleet}
          </button>
          <button type="button" onClick={() => update({ fleet: homeFleet(view) })}>
            {t.allHome}
          </button>
          <button type="button" onClick={() => update({ fleet: {} })}>
            {t.clearFleet}
          </button>
        </div>
        <p className="dim small">
          {t.attackFactor}: {t.factor(fmtDecimal(sim.attackMultiplier))}
        </p>
        {minimumShort && <p className="notice small">{t.minimumShort}</p>}
        {overHome && <p className="notice small">{t.moreThanHome}</p>}
      </Panel>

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
                {sim.sizeFactor < 1 && (
                  <tr><th>{t.sizeProtection}</th><td>{t.sizeValue(fmtPct(sim.sizeFactor), fmt(ownScore))}</td></tr>
                )}
              </tbody>
            </table>
          </>
        )}
        <div className="inline calc-to-attack">
          <button type="button" className="primary" onClick={toAttack} disabled={state.targetId === null || !hasFleet}>
            {t.toAttack}
          </button>
          {state.targetId === null && <span className="dim small">{t.toAttackNoTarget}</span>}
          {state.targetId !== null && overHome && <span className="dim small">{t.toAttackCapped}</span>}
        </div>
        <p className="dim small">{t.note(fmtPct(COMBAT_RANDOM_VARIANCE))}</p>
      </Panel>
    </div>
  );
}
