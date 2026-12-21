import { useContext, useEffect, useRef, useState, type RefObject } from 'react';
import {
  isFormerAllyProtected,
  checkCanSpyInView,
  checkQuadrantCorridor,
  COMBAT_RANDOM_VARIANCE,
  getAttackCooldownRemaining,
  countSpies,
  getMinSpyLossRate,
  getSpyAgentTypes,
  getSpyShipType,
  getRevengeTicksLeft,
  getFleetAttackPower,
  getFleetTravelTicks,
  getQuadrantCorridor,
  getSiegeEndTick,
  getSiegeStatus,
  getConquestPreview,
  CONQUEST_MAX_SHARE_OF_OWN,
  MIN_EMPIRE_QUADRANTS,
  getAvailableSpyActions,
  getSpyActionCapacity,
  getSpyActionsPerTick,
  getSpyAttackPower,
  getReconLevel,
  getSpySuccessChance,
  getViewEmpireIds,
  isNewbieProtected,
  SHIP_TYPE_IDS,
  SHIPS,
  SPY_LOSS_RATE_ON_FAILURE,
  SPY_LOSS_RATE_ON_SUCCESS,
  SPY_TRAVEL_TICKS,
  SIEGE_LOSS_FACTOR,
  SIEGE_WINDOW_TICKS,
  SIZE_CORRIDOR_MAX,
  SIZE_CORRIDOR_MIN,
  SPY_MISSION_FACTORS,
  type Empire,
  type EmpireId,
  type PlayerView,
  type SiegeStatus,
  type ShipCounts,
  type ShipTypeId,
  type SpyMission,
} from '@quadrant-reign/game-core';
import { AdminTag } from '../components/AdminTag';
import { AllianceTag } from '../components/AllianceTag';
import { Emblem } from '../components/Emblem';
import { FleetMovements } from '../components/FleetMovements';
import { QuadrantCell, QuadrantHeader } from '../components/QuadrantCell';
import { RaceLabel } from '../components/RaceEmblem';
import { SiegeBadge, siegeNameClass } from '../components/SiegeBadge';
import { DormantTag } from '../components/DormantTag';
import { TickEta } from '../components/TickEta';
import { Icon } from '../components/Icon';
import { ActionButton, ConfirmAction, InfoButton, Num, NumberInput, Panel, ValueTip } from '../components/ui';
import { estimateDefense, estimateSpyDefense, isLowerBound, latestIntel, reconReports, type SourcedIntel } from '../game/intel';
import { SettingsContext } from '../useSettings';
import { routeHash } from '../route';
import { clearAttackDraft, clearSpyDraft, parseAttackSub, parseEmpireSub, parseSpySub, peekAttackDraft, peekSpyDraft } from '../game/attackDraft';
import type { Navigate } from '../tabs';
import type { GameApi } from '../game/useGame';
import { empireName, reasonText, shipList } from '../game/text';
import { useI18n } from '../i18n/I18nContext';

type Mode = 'spy' | 'attack';

const MISSIONS = Object.keys(SPY_MISSION_FACTORS) as SpyMission[];

export function Galaxy({ game, navigate, sub }: { game: GameApi; navigate: Navigate; sub?: string }) {
  const i18n = useI18n();
  const { m, fmt, fmtPct } = i18n;
  const t = m.galaxy;
  const { view } = game;
  const { playerId, self: me } = view;
  const [selected, setSelected] = useState<{ target: EmpireId; mode: Mode } | null>(null);
  // Aufruf über die Adresse (#galaxy/attack-<Ziel>, z. B. aus dem Kampfrechner): Angriffsformular öffnen
  // ebenso #galaxy/spy-<Ziel> (Aufklärungsübersicht, Phase 66): Spionageformular öffnen
  const attackTarget = parseAttackSub(sub);
  const spyTarget = parseSpySub(sub);
  useEffect(() => {
    if (attackTarget !== null && view.empires[attackTarget] && attackTarget !== playerId) setSelected({ target: attackTarget, mode: 'attack' });
    else if (spyTarget !== null && view.empires[spyTarget] && spyTarget !== playerId) setSelected({ target: spyTarget, mode: 'spy' });
    // nur beim Wechsel des Unterziels
  }, [attackTarget, spyTarget]);
  // #galaxy/empire-<Ziel> (Ranglisten-Karte, Phase 106): Zeile des Imperiums hervorheben und anzeigen
  const focusTarget = parseEmpireSub(sub);
  const rowClass = (id: EmpireId) => (selected?.target === id || focusTarget === id ? 'highlight' : undefined);
  useEffect(() => {
    if (focusTarget === null) return;
    const row = document.querySelector<HTMLElement>(`tr[data-empire="${CSS.escape(focusTarget)}"]`);
    row?.scrollIntoView({ block: 'center' });
    row?.focus({ preventScroll: true });
  }, [focusTarget]);
  const close = () => {
    setSelected(null);
    if (sub !== undefined) navigate('galaxy');
  };

  // Größenkorridor nach Raumquadranten (Phase 81)
  const ownQuadrants = view.self.quadrants;
  const corridor = getQuadrantCorridor(ownQuadrants);
  // Seit Phase 47 ist der Korridor nach oben offen (SIZE_CORRIDOR_MAX = Infinity).
  const corridorOpen = !Number.isFinite(corridor.max);
  const byScore = (a: EmpireId, b: EmpireId) => view.empires[b]!.score - view.empires[a]!.score;
  const others = getViewEmpireIds(view).filter((id) => id !== playerId);
  // Erreichbar = Spionage erlaubt (Schutz und Punktebereich passen); ein Angriff kann zusätzlich in der Wartezeit sein.
  const targets = others.filter((id) => checkCanSpyInView(view, id).ok).sort(byScore);
  const blocked = others.filter((id) => !checkCanSpyInView(view, id).ok).sort(byScore);
  const ownProtected = isNewbieProtected(view, me);
  const ownSiege = getSiegeStatus(view, me);
  const ownSiegeEnd = getSiegeEndTick(view, me);

  /** Warum ein Imperium gerade nicht erreichbar ist – aus Sicht des Ziels, nicht des eigenen Schutzes. */
  const blockedReason = (id: EmpireId): string => {
    const e = view.empires[id]!;
    // Verbündete (Phase 91) zuerst: Das gilt unabhängig von Schutz und Korridor
    if (e.allianceId !== undefined && e.allianceId === view.empires[playerId]?.allianceId) return m.reasons.TARGET_ALLIED;
    // Kurz nach Austritt oder Rauswurf (Phase 124)
    if (isFormerAllyProtected(view.allianceExits ?? [], view.tick, playerId, id)) return m.reasons.TARGET_FORMER_ALLY;
    if (isNewbieProtected(view, e)) return t.protectedUntil(fmt(e.protectedUntilTick));
    // Ruhende Imperien (Phase 160)
    if (e.dormant) return m.reasons.TARGET_DORMANT;
    const corridorCheck = checkQuadrantCorridor(ownQuadrants, e.quadrants);
    if (!corridorCheck.ok) return reasonText(i18n, corridorCheck);
    return ownProtected ? t.afterOwnProtection : reasonText(i18n, checkCanSpyInView(view, id));
  };

  /**
   * Name mit Etiketten. Einschränkungen eines erreichbaren Ziels (Wartezeit, Racherecht) stehen seit 0.97.1 als Etikett
   * am Namen statt in einer eigenen Spalte „Status“; ohne Etikett ist das Ziel sofort angreifbar.
   */
  const nameCell = (id: EmpireId, restrictions = false) => {
    const e = view.empires[id]!;
    const cooldown = restrictions ? getAttackCooldownRemaining(view, me, id) : 0;
    const revenge = restrictions ? getRevengeTicksLeft(view, me, id) : 0;
    return (
      <td>
        <Emblem emblem={e.emblem} size={24} /> <span className={siegeNameClass(e.siege)}>{e.name}</span>
        {game.online && !e.isAI && <span className="tag">{t.player}</span>}
        <AllianceTag view={game.view} empireId={id} />
        <AdminTag game={game} empireId={id} />
        {/* Angriffs-Status seit 0.81.1 als Etikett am Namen, nur wenn eingeschränkt (gelb/rot) */}
        {e.siege !== 'white' && <> <SiegeBadge status={e.siege} labelled /></>}
        {e.dormant && <DormantTag />}
        {cooldown > 0 && (
          <span className="tag cooldown" title={m.reasons.ATTACK_COOLDOWN}>
            {t.cooldown(fmt(cooldown))}
          </span>
        )}
        {revenge > 0 && (
          <span className="tag revenge" title={t.revengeTitle}>
            {t.revenge(fmt(revenge))}
          </span>
        )}
      </td>
    );
  };

  return (
    <div className="grid">
      {/* Reihenfolge (0.76.1): Flottenbewegungen, gewähltes Ziel (Spionage/Angriff), erreichbare, dann nicht erreichbare Ziele */}
      <Panel title={m.overview.fleets}>
        <FleetMovements game={game} />
      </Panel>

      {selected && selected.mode === 'spy' && <SpyPanel game={game} targetId={selected.target} onClose={close} />}
      {selected && selected.mode === 'attack' && (
        <AttackPanel key={selected.target} game={game} targetId={selected.target} onClose={close} />
      )}

      <Panel help="protection"
        title={t.targetsTitle}
        aside={
          <span className="dim">
            {corridorOpen
              ? t.corridorRangeOpen(fmt(ownQuadrants), fmt(Math.ceil(corridor.min)))
              : t.corridorRange(fmt(ownQuadrants), fmt(Math.ceil(corridor.min)), fmt(Math.floor(corridor.max)))}
          </span>
        }
      >
        {targets.length === 0 ? (
          <>
            <p className="dim">{ownProtected ? t.ownProtected(fmt(me.protectedUntilTick)) : t.noTargets}</p>
            {ownProtected && <EndProtection game={game} />}
          </>
        ) : (
          <table className="data targets">
            <thead>
              <tr>
                <th>{t.empire}</th>
                <th>{t.race}</th>
                <QuadrantHeader />
                <th className="num">{t.score}</th>
                <th className="num">{t.conquest.column}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {targets.map((id) => {
                const e = view.empires[id]!;
                return (
                  <tr key={id} className={rowClass(id)} data-empire={id} tabIndex={focusTarget === id ? -1 : undefined}>
                    {nameCell(id, true)}
                    <td data-label={t.race}><RaceLabel race={e.race} /></td>
                    <QuadrantCell quadrants={e.quadrants} />
                    <td className="num" data-label={t.score}><Num value={e.score} /></td>
                    <td className="num" data-label={t.conquest.column}><ConquestTip attacker={me} target={e} /></td>
                    <td className="actions">
                      <button onClick={() => setSelected({ target: id, mode: 'spy' })}>{t.spy}</button>
                      <button onClick={() => setSelected({ target: id, mode: 'attack' })}>{t.attack}</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {targets.length > 0 && <p className="dim small">{t.statusNote}</p>}
        <p className="own-siege">
          {t.ownSiege} <SiegeBadge status={ownSiege} />
          {ownSiegeEnd !== null && <span className="dim"> {t.ownSiegeUntil(fmt(ownSiegeEnd), fmtPct(SIEGE_LOSS_FACTOR.white))}</span>}
        </p>
        <p className="dim small">
          {corridorOpen ? t.corridorNoteOpen(fmtPct(SIZE_CORRIDOR_MIN)) : t.corridorNote(fmtPct(SIZE_CORRIDOR_MIN), fmtPct(SIZE_CORRIDOR_MAX))}{' '}
          <InfoButton label={t.corridorInfoLabel}>{corridorOpen ? t.corridorInfoOpen : t.corridorInfo}</InfoButton>
        </p>
        <p className="dim small">
          {t.siegeNote(fmt(SIEGE_WINDOW_TICKS), fmtPct(SIEGE_LOSS_FACTOR.yellow), fmtPct(SIEGE_LOSS_FACTOR.red))}
        </p>
      </Panel>

      {blocked.length > 0 && (
        <Panel title={t.blockedTitle} aside={<span className="dim">{fmt(blocked.length)}</span>}>
          <table className="data blocked">
            <thead>
              <tr>
                <th>{t.empire}</th>
                <th>{t.race}</th>
                <QuadrantHeader />
                <th className="num">{t.score}</th>
                <th>{t.reason}</th>
              </tr>
            </thead>
            <tbody>
              {blocked.map((id) => {
                const e = view.empires[id]!;
                return (
                  <tr key={id} className={rowClass(id)} data-empire={id} tabIndex={focusTarget === id ? -1 : undefined}>
                    {nameCell(id)}
                    <td data-label={t.race}><RaceLabel race={e.race} /></td>
                    <QuadrantCell quadrants={e.quadrants} />
                    <td className="num" data-label={t.score}><Num value={e.score} /></td>
                    <td className="dim" data-label={t.reason}>{blockedReason(id)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}

/** Eigenen Anfängerschutz vorzeitig beenden – mit Rückfrage, weil es endgültig ist. */
function EndProtection({ game }: { game: GameApi }) {
  const t = useI18n().m.galaxy;
  const [confirming, setConfirming] = useState(false);
  const action = { type: 'END_PROTECTION', empireId: game.view.playerId } as const;
  if (!confirming) {
    return (
      <div className="row end-protection">
        <button type="button" className="danger" onClick={() => setConfirming(true)}>
          {t.endProtection}
        </button>
      </div>
    );
  }
  return (
    <ConfirmAction
      className="end-protection"
      game={game}
      action={action}
      message={t.endProtectionConfirm}
      confirmLabel={t.endProtectionFinal}
      cancelLabel={t.cancel}
      onClose={() => setConfirming(false)}
    />
  );
}

/**
 * Nach dem Klick auf „Spionage“ oder „Angriff“ zum Eingabefeld des Formulars springen: es steht seit 0.76.1 über der
 * Zieltabelle (nach den Flottenbewegungen). Den Fokus setzen nur Geräte mit Maus – auf dem Smartphone würde sonst die Tastatur das Formular verdecken.
 */
function useJumpTo(ref: RefObject<HTMLInputElement | null>, targetId: EmpireId) {
  useEffect(() => {
    const input = ref.current;
    if (!input) return;
    input.scrollIntoView({ block: 'center' });
    if (window.matchMedia('(pointer: fine)').matches) {
      input.focus({ preventScroll: true });
      input.select();
    }
  }, [ref, targetId]);
}

function SpyPanel({ game, targetId, onClose }: { game: GameApi; targetId: EmpireId; onClose: () => void }) {
  const i18n = useI18n();
  const { m, fmt, fmtPct, fmtDecimal } = i18n;
  const t = m.galaxy;
  const { view } = game;
  const { playerId, self: me } = view;
  const target = view.empires[targetId]!;
  const agentTypes = getSpyAgentTypes(me.race);
  // Phase 135: Entwurf aus dem Spionagerechner (Spione und Mission), sonst Aufklärung mit bis zu 10 des stärksten Schiffs
  const [mission, setMission] = useState<SpyMission>(() => peekSpyDraft(targetId)?.mission ?? 'recon');
  // Phase 124: Bericht mit der Allianz teilen; Vorgabe aus den Einstellungen
  const settingsCtx = useContext(SettingsContext);
  const [share, setShare] = useState(settingsCtx?.settings.shareSpyReports ?? true);
  const inAlliance = view.alliances.some((a) => a.members.includes(playerId));
  // Vorbelegt: bis zu 10 Schiffe des stärksten Spionageschiffs
  const [selection, setSelection] = useState<Partial<Record<ShipTypeId, number>>>(() => {
    const draft = peekSpyDraft(targetId);
    if (draft) return { ...draft.spies };
    const best = getSpyShipType(me.race);
    return { [best]: Math.min(me.ships[best] ?? 0, 10) };
  });
  useEffect(clearSpyDraft, []);
  const intel = latestIntel(view, targetId);
  const allowed = checkCanSpyInView(view, targetId);
  // Sprungziel: das Feld des ersten Schiffstyps, von dem es Schiffe gibt (sonst das erste)
  const firstType = agentTypes.find((id) => (me.ships[id] ?? 0) > 0) ?? agentTypes[0];
  const firstRef = useRef<HTMLInputElement>(null);
  useJumpTo(firstRef, targetId);

  const spies: ShipCounts = {};
  for (const id of agentTypes) {
    const n = Math.min(selection[id] ?? 0, me.ships[id] ?? 0);
    if (n > 0) spies[id] = n;
  }
  const count = countSpies(spies);
  const power = getSpyAttackPower(me, spies, mission);
  const spyDefense = intel ? estimateSpyDefense(target, intel) : null;
  const chance = spyDefense !== null ? getSpySuccessChance(power, spyDefense) : null;
  // Stufe des Berichts bei Erfolg (Phase 63), nur für Aufklärung; mit unvollständigem Bericht eine Schätzung nach oben
  const expectedLevel = spyDefense !== null && mission === 'recon' && count > 0 ? getReconLevel(power, spyDefense) : null;

  return (
    <Panel help="espionage" title={t.spyTitle(empireName(game.view, targetId))} aside={<button onClick={onClose}>{m.common.close}</button>}>
      {!allowed.ok && <p className="reason">{reasonText(i18n, allowed)}</p>}
      <div className="inline">
        <label>
          {t.mission}{' '}
          <select value={mission} onChange={(e) => setMission(e.target.value as SpyMission)}>
            {MISSIONS.map((id) => (
              <option key={id} value={id}>
                {m.missions[id]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <table className="data spy-ships">
        <thead>
          <tr>
            <th>{t.ship}</th>
            <th className="num"><Icon name="spyAttack" label={t.spyAttackValue} /></th>
            <th className="num">{t.available}</th>
            <th>{t.send}</th>
          </tr>
        </thead>
        <tbody>
          {agentTypes.map((id) => {
            const have = me.ships[id] ?? 0;
            return (
              <tr key={id}>
                <td>{m.ships[id]}</td>
                <td className="num" data-label={t.spyAttackValue}>{fmt(SHIPS[id].spyAttack)}</td>
                <td className="num" data-label={t.available}>{fmt(have)}</td>
                <td className="actions" data-label={t.send}>
                  <NumberInput
                    wide
                    inputRef={id === firstType ? firstRef : undefined}
                    label={m.common.count(m.ships[id])}
                    value={Math.min(selection[id] ?? 0, have)}
                    max={have}
                    onChange={(v) => setSelection((s) => ({ ...s, [id]: v }))}
                  />
                  <button onClick={() => setSelection((s) => ({ ...s, [id]: have }))} disabled={have === 0}>
                    {t.all}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        {t.spiesSelected(fmt(count))} · {t.spyPower} <strong>{fmt(power)}</strong>
      </p>
      {inAlliance && mission === 'recon' && (
        <p className="share-spy">
          {/* Häkchen als Schalter (wie „Rest als Angebot“ am Markt): groß genug zum Antippen */}
          <button type="button" className={share ? 'toggle active' : 'toggle'} aria-pressed={share} onClick={() => setShare(!share)}>
            <span aria-hidden="true">{share ? '☑' : '☐'}</span> {t.shareSpy}
          </button>{' '}
          <InfoButton label={t.shareSpyInfo}>{t.shareSpyHint}</InfoButton>
        </p>
      )}
      <ActionButton
        game={game}
        showReason
        action={{ type: 'SPY', empireId: playerId, targetId, mission, spies, ...(inAlliance && mission === 'recon' && share ? { share: true } : {}) }}
      >
        {t.startMission}
      </ActionButton>
      <p className="dim small">
        {t.spyTravel(fmt(SPY_TRAVEL_TICKS))}{' '}
        <InfoButton label={t.spyInfoLabel}>
          {t.spyInfo(
            fmt(SPY_TRAVEL_TICKS),
            fmtPct(SPY_LOSS_RATE_ON_SUCCESS),
            fmtPct(SPY_LOSS_RATE_ON_FAILURE),
            fmtPct(getMinSpyLossRate('theft', true)),
            fmtPct(getMinSpyLossRate('theft', false)),
          )}
        </InfoButton>
      </p>
      <p className="dim small">
        {t.spyActionsPool(fmt(getAvailableSpyActions(me)), fmt(getSpyActionCapacity(me)), fmtDecimal(getSpyActionsPerTick(me)))} ·{' '}
        {chance !== null ? t.chance(fmtPct(chance), fmt(intel!.tick)) : t.chanceUnknown}
        {expectedLevel && <> · {t.expectedLevel(m.reports.reconLevels[expectedLevel])}</>}
      </p>
      {intel && (
        <div className="intel">
          <h3>{t.reconReport(fmt(intel.tick))}</h3>
          {intel.sharedBy !== undefined && <IntelSource view={view} intel={intel} />}
          <p>{t.reconSummary(fmt(intel.intel.quadrants), fmt(intel.intel.resources.credits), fmt(intel.intel.resources.titanium), intel.intel.resources.nexium === undefined ? undefined : fmt(intel.intel.resources.nexium))}</p>
          <p>
            {t.shipsLabel} {intel.intel.ships ? shipList(i18n, intel.intel.ships) : <span className="dim">{m.reports.notRevealed}</span>}
          </p>
        </div>
      )}
    </Panel>
  );
}

function AttackPanel({ game, targetId, onClose }: { game: GameApi; targetId: EmpireId; onClose: () => void }) {
  const { m, fmt, fmtPct } = useI18n();
  const t = m.galaxy;
  const { view } = game;
  const { playerId, self: me } = view;
  const target = view.empires[targetId]!;
  const combatTypes = SHIP_TYPE_IDS.filter((id) => SHIPS[id].race === me.race && SHIPS[id].kind === 'combat');
  // Flotte aus dem Kampfrechner übernehmen, falls eine für dieses Ziel bereitliegt
  const [selection, setSelection] = useState<Partial<Record<ShipTypeId, number>>>(() => peekAttackDraft(targetId) ?? {});
  useEffect(clearAttackDraft, []);
  const intel = latestIntel(view, targetId);
  // Sprungziel: das Feld des ersten Schiffstyps, von dem es Schiffe gibt (sonst das erste)
  const firstType = combatTypes.find((id) => (me.ships[id] ?? 0) > 0) ?? combatTypes[0];
  const firstRef = useRef<HTMLInputElement>(null);
  useJumpTo(firstRef, targetId);

  const ships: ShipCounts = {};
  for (const id of combatTypes) {
    const n = Math.min(selection[id] ?? 0, me.ships[id] ?? 0);
    if (n > 0) ships[id] = n;
  }
  const power = getFleetAttackPower(me, ships);
  const travel = getFleetTravelTicks(me);
  const defense = intel ? estimateDefense(target, intel) : null;
  const report = intel ? reconReports(view).find((r) => r.targetId === targetId) : undefined;

  return (
    <Panel help="combat" title={t.attackTitle(empireName(game.view, targetId))} aside={<button onClick={onClose}>{m.common.close}</button>}>
      <table className="data">
        <thead>
          <tr>
            <th>{t.ship}</th>
            <th className="num"><Icon name="attack" label={t.attackValue} /></th>
            <th className="num">{t.available}</th>
            <th>{t.send}</th>
          </tr>
        </thead>
        <tbody>
          {combatTypes.map((id) => {
            const have = me.ships[id] ?? 0;
            return (
              <tr key={id}>
                <td>{m.ships[id]}</td>
                <td className="num" data-label={t.attackValue}>{fmt(SHIPS[id].attack)}</td>
                <td className="num" data-label={t.available}>{fmt(have)}</td>
                <td className="actions" data-label={t.send}>
                  <NumberInput
                    wide
                    inputRef={id === firstType ? firstRef : undefined}
                    label={m.common.count(m.ships[id])}
                    value={Math.min(selection[id] ?? 0, have)}
                    max={have}
                    onChange={(v) => setSelection((s) => ({ ...s, [id]: v }))}
                  />
                  <button onClick={() => setSelection((s) => ({ ...s, [id]: have }))} disabled={have === 0}>
                    {t.all}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        {t.attackPower} <strong>{fmt(power)}</strong> · {t.targetDefense}{' '}
        {defense !== null ? (
          <strong className={power <= defense ? 'bad' : isLowerBound(intel!) ? undefined : 'good'}>
            {isLowerBound(intel!) ? t.defenseAtLeast(fmt(defense)) : <>≈ {fmt(defense)}</>} <span className="dim">{t.reconTick(fmt(intel!.tick))}</span>
          </strong>
        ) : (
          <span className="dim">{t.defenseUnknown}</span>
        )}
        {intel?.sharedBy !== undefined && (
          <>
            {' '}
            <IntelSource view={view} intel={intel} />
          </>
        )}
      </p>
      <p>
        {t.conquest.formLabel} <ConquestTip attacker={me} target={target} />
      </p>
      {report && (
        <p>
          <a href={routeHash('calculator', String(report.eventId))}>{t.openCalculator}</a>
        </p>
      )}
      <p>
        {t.attackArrival} <TickEta game={game} ticks={travel} />
        <br />
        {t.attackReturn} <TickEta game={game} ticks={2 * travel} />
      </p>
      <p className="dim small">{t.attackNote(fmt(travel), fmtPct(COMBAT_RANDOM_VARIANCE))}</p>
      <ActionButton
        game={game}
        showReason
        action={{ type: 'LAUNCH_ATTACK', empireId: playerId, targetId, ships }}
        onDone={() => setSelection({})}
      >
        {t.launch}
      </ActionButton>
    </Panel>
  );
}

/** Quelle geteilter Aufklärung (Phase 124): „Quelle: Verbündeter X, Tick N“ */
function IntelSource({ view, intel }: { view: PlayerView; intel: SourcedIntel }) {
  const { m, fmt } = useI18n();
  const ally = intel.sharedBy !== undefined ? (view.empires[intel.sharedBy]?.name ?? intel.sharedBy) : '';
  return (
    <span className="dim small intel-source" data-testid="intel-source">
      {m.reports.intel.source(ally, fmt(intel.tick))}
    </span>
  );
}

/** Eroberung bei einem Sieg (0.90.0): „≈ n“ mit allen Faktoren im Tooltip; nur öffentliche Daten des Ziels. */
function ConquestTip({ attacker, target }: { attacker: Empire; target: Pick<Empire, 'quadrants' | 'name'> & { siege: SiegeStatus } }) {
  const { m, fmt, fmtPct, fmtSignedPct } = useI18n();
  const t = m.galaxy.conquest;
  const p = getConquestPreview(attacker, target);
  const lines = [
    t.rate(fmtPct(p.rate), fmt(p.defenderQuadrants)),
    p.race !== 0 && t.race(fmtSignedPct(p.race)),
    p.siegeFactor < 1 && t.siege(fmtPct(p.siegeFactor)),
    p.sizeFactor < 1 && t.size(fmtPct(p.sizeFactor)),
    p.limitedBy === 'cap' && t.cap(fmtPct(CONQUEST_MAX_SHARE_OF_OWN), fmt(p.cap)),
    p.limitedBy === 'minimum' && t.minimum(fmt(MIN_EMPIRE_QUADRANTS)),
  ].filter((line): line is string => typeof line === 'string');
  return (
    <ValueTip
      marked
      label={t.label(target.name, fmt(p.count))}
      tip={
        <>
          {lines.map((line) => (
            <span key={line} className="line">{line}</span>
          ))}
          <span className="line"><strong>{t.total(fmt(p.count))}</strong></span>
          {p.defenderLossFactor < 1 && <span className="line">{t.losses(fmtPct(p.defenderLossFactor))}</span>}
          <span className="line dim">{t.note}</span>
        </>
      }
    >
      {t.value(fmt(p.count))}
    </ValueTip>
  );
}
